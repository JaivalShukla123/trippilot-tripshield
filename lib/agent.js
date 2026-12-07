import { buildItinerary, missingFields } from "./planner.js";
import { parseText, parseChange } from "./parse.js";
import { chat, llmAvailable, MODEL } from "./llm.js";
import { FLIGHTS, TOURS, HOTELS } from "./data.js";

const QUESTIONS = {
  origin: "Which city will you fly from? I have sample flights from Mumbai, Delhi and Bengaluru.",
  destination: "Where would you like to go? The demo inventory covers Dubai.",
  startDate: "When do you want to leave? A date or just the month works.",
  nights: "How many nights should the trip be?",
  adults: "How many people are travelling, and are any of them children?",
  budget: "What's the total budget for everyone, in rupees?",
};

const SYSTEM = `You are TripPilot, a TBO travel agent copilot. You read the traveller's latest message and the current trip preferences.
Return ONLY a JSON object with these keys:
"prefs": object with any of origin (BOM, DEL or BLR), destination (DXB), startDate (YYYY-MM-DD), nights (int), adults (int), children (int), budget (int INR total), interests (array of: family, adventure, food, beach, shopping, kids, culture, luxury, budget, iconic, couple). Only include what the traveller stated or clearly implied. The traveller counts as one of the adults (\"me, my wife and two kids\" = 2 adults, 2 children).
"change": object for edits to an existing plan, with any of cheaper (bool), excludeTours (array of tour ids), addTours (array of tour ids), hotelId, airline.
"intent": one of "plan", "modify", "book", "question", "chat".
"answer": if intent is "question", a short answer using only the trip data given; otherwise "".
Tours: ${TOURS.map((t) => `${t.id}=${t.name}`).join("; ")}. Hotels: ${HOTELS.map((h) => `${h.id}=${h.name}`).join("; ")}.`;

function fmtINR(n) { return "₹" + Math.round(n).toLocaleString("en-IN"); }

function templateSummary(it) {
  const tours = it.items.filter((i) => i.type === "tour").map((i) => i.title.split(",")[0].split(" with")[0]);
  const hotel = it.items.find((i) => i.type === "hotel").title.split(",")[0];
  const flight = it.items.find((i) => i.type === "flight").title.split(" ").slice(0, 3).join(" ");
  const line = it.overBudget
    ? `The cheapest version still comes to ${fmtINR(it.total)}, which is ${fmtINR(it.total - it.budget)} over your budget. Want me to cut an activity or shorten the stay?`
    : `It comes to ${fmtINR(it.total)}, leaving ${fmtINR(it.budget - it.total)} of your budget.`;
  return `Here's a ${it.nights}-night ${it.destination} plan: ${flight}, ${it.nights} nights at ${hotel}, and ${tours.join(", ")}. ${line} Prices were checked just now. Tell me what to change, or say "book it" when you're happy.`;
}

export async function runAgent({ message, prefs = {}, itinerary = null, history = [] }) {
  let parsed = { prefs: {}, change: {}, intent: "plan", answer: "" };
  let usedModel = false;
  const rule = parseText(message);
  const ruleChange = parseChange(message);

  if (llmAvailable()) {
    try {
      const ctx = { prefs, itinerary: itinerary ? itinerary.items.map((i) => ({ day: i.day + 1, time: i.time, type: i.type, title: i.title, detail: i.detail, cost: i.cost })) : null, today: new Date().toISOString().slice(0, 10) };
      parsed = await chat([
        { role: "system", content: SYSTEM },
        ...history.slice(-6).map((h) => ({ role: h.role, content: h.content })),
        { role: "user", content: `Context: ${JSON.stringify(ctx)}\nTraveller: ${message}` },
      ], { json: true });
      parsed.prefs ||= {}; parsed.change ||= {};
      usedModel = true;
    } catch (e) {
      parsed = { prefs: {}, change: {}, intent: "plan", answer: "" };
    }
  }

  // Rules fill gaps and override numbers the model may have misread.
  const merged = { ...prefs, ...parsed.prefs };
  for (const k of ["budget", "nights", "adults", "children", "startDate"]) if (rule[k] !== undefined) merged[k] = rule[k];
  for (const k of ["origin", "destination", "interests"]) if (merged[k] === undefined && rule[k] !== undefined) merged[k] = rule[k];
  if (merged.origin && !merged.destination) merged.destination = "DXB";
  if (merged.adults !== undefined && merged.children === undefined) merged.children = 0;
  const change = { ...ruleChange, ...parsed.change };
  let intent = parsed.intent;
  if (!usedModel) intent = ruleChange.book ? "book" : itinerary && Object.keys(ruleChange).length ? "modify" : /\?$/.test(message.trim()) && itinerary ? "question" : "plan";
  if (change.book || ruleChange.book) intent = "book";

  if (intent === "book" && itinerary) {
    return { reply: `Before I book, please confirm: ${itinerary.items.length} items for ${itinerary.adults + itinerary.children} travellers, total ${fmtINR(itinerary.total)}. Nothing is booked until you press Confirm.`, prefs: merged, itinerary, action: "confirm_booking", usedModel };
  }

  if (intent === "question" && itinerary && parsed.answer) {
    return { reply: parsed.answer, prefs: merged, itinerary, usedModel };
  }

  const miss = missingFields(merged);
  if (miss.length) {
    let q = QUESTIONS[miss[0]];
    if (usedModel) {
      try {
        q = await chat([{ role: "system", content: "You are a warm, brief travel agent. Ask ONE short follow-up question to get the missing detail. No preamble, under 30 words." },
          { role: "user", content: `Known: ${JSON.stringify(merged)}. Missing: ${miss.join(", ")}. Traveller said: ${message}` }], { maxTokens: 80, temperature: 0.5 });
      } catch {}
    }
    return { reply: q, prefs: merged, itinerary: null, missing: miss, usedModel };
  }

  // Edits stick across later turns.
  const prev = merged.overrides || {};
  const overrides = { ...prev };
  if (change.excludeTours) overrides.excludeTours = [...new Set([...(prev.excludeTours || []), ...change.excludeTours])];
  if (change.addTours) overrides.addTours = [...new Set([...(prev.addTours || []), ...change.addTours])].filter((id) => !(overrides.excludeTours || []).includes(id));
  if (change.hotelId) overrides.hotelId = change.hotelId;
  merged.overrides = overrides;
  if (change.airline) {
    const f = FLIGHTS.find((x) => x.from === merged.origin && x.airline === change.airline);
    if (f) overrides.flightId = f.id;
  }
  if (change.cheaper) { delete overrides.hotelId; delete overrides.flightId; }
  let p = merged;
  if (change.cheaper && itinerary) p = { ...merged, budget: Math.round(itinerary.total * 0.85) };
  const it = buildItinerary(p, overrides);
  if (it.error) return { reply: it.message || "I couldn't build that trip from the sample inventory.", prefs: merged, itinerary, usedModel };
  it.budget = merged.budget;
  it.overBudget = it.total > merged.budget;

  let reply = templateSummary(it);
  if (usedModel) {
    try {
      reply = await chat([{ role: "system", content: "You are a friendly travel agent. Summarise this itinerary for the traveller in 3-4 sentences: flight, hotel, highlights by day, total vs budget. Use ₹ with Indian digit grouping. Use ONLY the numbers given. Nothing is booked yet, so never say it is booked, confirmed or all set. End by asking what to change or whether to book." },
        { role: "user", content: JSON.stringify({ total: it.total, budget: it.budget, overBudget: it.overBudget, items: it.items.map((i) => ({ day: i.day + 1, time: i.time, title: i.title, cost: i.cost })) }) }], { maxTokens: 250, temperature: 0.4 });
    } catch {}
  }
  return { reply, prefs: merged, itinerary: it, usedModel, model: usedModel ? MODEL : "rules" };
}
