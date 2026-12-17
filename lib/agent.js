import { buildItinerary, missingFields } from "./planner.js";
import { parseText, parseChange, NUM_WORDS, toNum } from "./parse.js";
import { chat, llmAvailable, MODEL } from "./llm.js";
import { recommend, recommendText } from "./inspire.js";
import { DEST_WORDS } from "./parse.js";
import { FLIGHTS, TOURS, HOTELS, CITIES, ORIGINS, DESTINATIONS } from "./data.js";

const DEST_NAMES = DESTINATIONS.map((c) => CITIES[c].name);
const DEST_LIST = DEST_NAMES.slice(0, -1).join(", ") + " and " + DEST_NAMES[DEST_NAMES.length - 1];

const QUESTIONS = {
  origin: `Which city will you fly from? I have flights from ${ORIGINS.map((c) => CITIES[c].name).join(", ")}.`,
  destination: `Where would you like to go? I can plan ${DEST_LIST}.`,
  startDate: "When do you want to leave? A date or just the month works.",
  nights: "How many nights should the trip be?",
  adults: "How many people are travelling, and are any of them children?",
  budget: "What's the total budget for everyone, in rupees?",
};

const SYSTEM = `You are TripPilot, a TBO travel agent copilot. Read the whole conversation, then the traveller's latest message. Context gives today's date, the trip preferences known so far, and lastQuestion, the question the agent just asked.
Think like an experienced human travel agent before you answer:
- A short reply usually answers lastQuestion. After "How many people are travelling?": "for 2", "2", "two", "both of us", "me and my wife" = 2 adults; "both adults" or "no kids" also means 0 children. After "How many nights?": "a week" = 7, "about five" = 5, "6 days" = 5 nights.
- Indian money: 1 lakh = 100000 (also written lac, lack, lacs, lakhs, L), 1 crore = 10000000 (cr), 50k = 50000. The budget is the total for the whole party.
- The traveller counts as one of the adults ("me, my wife and two kids" = 2 adults, 2 children). Babies, infants and toddlers are children ("2 adults and an infant" = 2 adults, 1 child). Parents, in-laws, siblings and friends are adults.
- Typos and casual Indian English are normal; read the intent ("bugdet 2 lac", "going goa", "frm delhi").
- A correction replaces the old value ("actually 3 of us" sets adults to 3).
Return ONLY a JSON object with these keys:
"prefs": object with ONLY what the latest message states or clearly implies (earlier facts are already in Context.prefs). Keys: origin (one of ${ORIGINS.join(", ")}; the city the traveller flies FROM), destination (one of ${DESTINATIONS.map((c) => `${c}=${CITIES[c].name}`).join(", ")}; if they want somewhere else, leave destination out), startDate (YYYY-MM-DD, on or after today; a month alone means the 12th of its next occurrence), nights (int), adults (int), children (int), budget (int INR total), interests (array of: family, adventure, food, beach, shopping, kids, culture, luxury, budget, iconic, couple).
"evidence": for every key you set in prefs, the exact words copied from the latest message that support it, e.g. {"adults": "for 2", "budget": "10lack"}. Never set a pref you cannot quote.
"change": object for edits to an existing plan, with any of cheaper (bool), excludeTours (array of tour ids), addTours (array of tour ids), hotelId, airline.
"intent": one of "plan", "modify", "book", "question", "chat".
"answer": if intent is "question", a short answer using only the trip data given; otherwise "".
Only use tour and hotel ids for the trip's destination. Tours: ${TOURS.map((t) => `${t.id}=${t.name} (${t.city})`).join("; ")}. Hotels: ${HOTELS.map((h) => `${h.id}=${h.name} (${h.city})`).join("; ")}.`;

function fmtINR(n) { return "₹" + Math.round(n).toLocaleString("en-IN"); }

function templateSummary(it) {
  const tours = it.items.filter((i) => i.type === "tour").map((i) => i.title.split(",")[0].split(" with")[0]);
  const hotel = it.items.find((i) => i.type === "hotel").title.split(",")[0];
  const fi = it.items.find((i) => i.type === "flight");
  const flight = fi.title.split(" → ")[0].split(" ").slice(0, -1).join(" ");
  const line = it.overBudget
    ? `The cheapest version still comes to ${fmtINR(it.total)}, which is ${fmtINR(it.total - it.budget)} over your budget. Want me to cut an activity or shorten the stay?`
    : `It comes to ${fmtINR(it.total)}, leaving ${fmtINR(it.budget - it.total)} of your budget.`;
  return `Here's a ${it.nights}-night ${it.destination} plan: ${flight}, ${it.nights} nights at ${hotel}, and ${tours.join(", ")}. ${line} Prices were checked just now. Tell me what to change, or say "book it" when you're happy.`;
}

export async function runAgent({ message, prefs = {}, itinerary = null, history = [], model = MODEL, strict = false }) {
  let parsed = { prefs: {}, change: {}, intent: "plan", answer: "" };
  let usedModel = false;
  const rule = parseText(message);
  const ruleChange = parseChange(message, { destination: rule.destination || prefs.destination, tourIds: itinerary ? itinerary.items.filter((i) => i.type === "tour").map((i) => i.refId) : [] });

  // "Show me other hotels" opens the same comparison list as the itinerary panel. No model needed.
  if (ruleChange.showOptions && itinerary) {
    const what = ruleChange.showOptions === "hotel" ? "hotels" : "flights";
    return { reply: `Here are the other ${what} for this trip, with the change to your total and each cancellation policy. Pick one to swap it in; nothing is booked until you confirm.`, prefs, itinerary, action: "show_options", kind: ruleChange.showOptions, usedModel: false };
  }

  if (llmAvailable()) {
    try {
      const lastQuestion = [...history].reverse().find((h) => h.role === "assistant")?.content?.slice(-300) || null;
      const { _asked, overrides, ...known } = prefs;
      const ctx = { today: new Date().toISOString().slice(0, 10), prefs: known, lastQuestion, itinerary: itinerary ? itinerary.items.map((i) => ({ day: i.day + 1, time: i.time, type: i.type, title: i.title, detail: i.detail, cost: i.cost })) : null };
      parsed = await chat([
        { role: "system", content: SYSTEM },
        ...history.slice(-6).map((h) => ({ role: h.role, content: String(h.content || "").slice(0, 1200) })),
        { role: "user", content: `Context: ${JSON.stringify(ctx)}\nTraveller: ${message}` },
      ], { json: true, model, fallback: !strict });
      parsed.prefs ||= {}; parsed.change ||= {};
      if (!parsed.evidence || typeof parsed.evidence !== "object") parsed.evidence = {};
      usedModel = true;
    } catch (e) {
      parsed = { prefs: {}, change: {}, intent: "plan", answer: "" };
    }
  }

  // Rules fill gaps and override numbers the model may have misread.
  // Keep only model-extracted facts the traveller actually mentioned, so the model can't invent a budget, date or party size.
  const low = message.toLowerCase();
  const NUMW = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|a week|weekend)\b/;
  const evidence = {
    nights: NUMW.test(low) && /night|day|week|stay/.test(low),
    adults: /\d+\s*(of us|people|adults?|pax|persons?|travell?ers|guests)|adult|people|person|pax|family|wife|husband|spouse|partner|kids?|child|couple|solo|alone|friends|us\b|me\b|honeymoon|parents/.test(low),
    budget: /₹|rs\.?|inr|lakh|lac|crore|\d\s*(l|k|cr)\b|budget|\d{4,}/.test(low),
    startDate: /jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{1,2}(st|nd|rd|th)?\b|tomorrow|next (week|month)|weekend|christmas|diwali|new year|holi|eid|summer|winter/.test(low),
  };
  evidence.children = evidence.adults;
  // The model may only set a destination the traveller actually named.
  evidence.destination = Object.keys(DEST_WORDS).some((w) => low.includes(w));
  const mp = { ...parsed.prefs };
  // Interests too: keep a model-picked interest only if the rules found it or the word itself was said.
  if (Array.isArray(mp.interests)) {
    const said = (k) => (rule.interests || []).includes(k) || low.includes(k) || (k === "family" && /family|kids?|child/.test(low));
    mp.interests = mp.interests.filter(said);
    if (!mp.interests.length) delete mp.interests;
  }
  if (mp.origin === null) delete mp.origin;
  // The model may also keep a fact it can quote word for word from this message ("for 2" answering "how many people?").
  const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}₹.]+/gu, " ").trim();
  const msgN = ` ${norm(message)} `;
  const quoted = (k) => { const q = norm(parsed.evidence?.[k] ?? ""); return q.length > 0 && msgN.includes(` ${q} `) && /[\p{L}\p{N}]/u.test(q); };
  for (const k of Object.keys(evidence)) if (mp[k] !== undefined && !evidence[k] && !quoted(k)) delete mp[k];
  // Sane limits, whatever the model says.
  const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (mp.adults !== undefined && !intIn(mp.adults, 1, 9)) delete mp.adults;
  if (mp.children !== undefined && !intIn(mp.children, 0, 8)) delete mp.children;
  if (mp.nights !== undefined && !intIn(mp.nights, 1, 30)) delete mp.nights;
  if (mp.budget !== undefined && !intIn(mp.budget, 10000, 100000000)) delete mp.budget;
  if (mp.startDate !== undefined) {
    const d = Date.parse(mp.startDate), today = Date.parse(new Date().toISOString().slice(0, 10));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(mp.startDate) || isNaN(d)) delete mp.startDate;
    else if (d < today) {
      // A date that has just passed means the next one: later this month, or the same date next year.
      const t = new Date(today), md = new Date(d);
      mp.startDate = md.getUTCMonth() === t.getUTCMonth() && md.getUTCFullYear() === t.getUTCFullYear()
        ? new Date(today + 7 * 864e5).toISOString().slice(0, 10)
        : `${md.getUTCFullYear() + 1}${mp.startDate.slice(4)}`;
      if (Date.parse(mp.startDate) < today) delete mp.startDate;
    }
    if (mp.startDate && Date.parse(mp.startDate) > today + 550 * 864e5) delete mp.startDate;
  }
  if (mp.origin !== undefined && !ORIGINS.includes(mp.origin) && !evidence.origin && !quoted("origin")) delete mp.origin;
  const merged = { ...prefs, ...mp };
  // The rules fill gaps. A value the model read and can quote from this message wins over them ("60k per person" is ₹1,20,000 for two).
  for (const k of ["budget", "nights", "adults", "children", "startDate"]) if (rule[k] !== undefined && !(mp[k] !== undefined && quoted(k))) merged[k] = rule[k];
  // A bare answer like "3" or "2 lakh" fills the question we just asked.
  const bare = message.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(l|lk|lakh|lakhs|lac|lacs|lack|lacks|k|cr|crore|crores)?$/);
  if (bare && prefs._asked) {
    const n = +bare[1];
    if (prefs._asked === "nights") merged.nights = Math.round(n);
    if (prefs._asked === "adults") { merged.adults = Math.round(n); merged.children ??= 0; }
    if (prefs._asked === "budget") merged.budget = bare[2] ? Math.round(n * (bare[2] === "k" ? 1000 : /^cr/.test(bare[2]) ? 10000000 : 100000)) : n < 100 ? Math.round(n * 100000) : n;
  }
  // A short reply with one number answers the question we just asked: "for 2", "two", "around 5".
  const short = message.trim().toLowerCase();
  if (!bare && ["nights", "adults"].includes(prefs._asked) && rule[prefs._asked] === undefined && mp[prefs._asked] === undefined && short.split(/\s+/).length <= 6) {
    const nums = short.match(new RegExp(`\\b(\\d+|${Object.keys(NUM_WORDS).join("|")})\\b`, "g")) || [];
    if (nums.length === 1) {
      const n = toNum(nums[0]);
      if (prefs._asked === "nights" && n >= 1 && n <= 30) merged.nights = n;
      if (prefs._asked === "adults" && n >= 1 && n <= 9) { merged.adults = n; if (rule.children === undefined) merged.children ??= 0; }
    }
  }
  // A city named in the latest message always wins over what was stored before.
  for (const k of ["origin", "destination"]) if (rule[k] !== undefined) merged[k] = rule[k];
  if (merged.interests === undefined && rule.interests !== undefined) merged.interests = rule.interests;
  // "Anywhere is fine" answers the departure question only when that is what we asked.
  if (rule.anyCity && prefs._asked === "origin" && !ORIGINS.includes(merged.origin)) merged.origin = "BOM";
  if (rule.wantsWarm) merged.wantsWarm = true;
  // Never keep a city the inventory doesn't have; that is what made the chat get stuck.
  let note = "";
  if (merged.origin && !ORIGINS.includes(merged.origin)) {
    note = `I don't have flights from ${merged.origin} yet. `;
    delete merged.origin;
  }
  if (merged.destination && !DESTINATIONS.includes(merged.destination)) {
    note = `I don't have trips to ${CITIES[merged.destination]?.name || merged.destination} yet. `;
    delete merged.destination;
  }
  if (rule.unsupportedDestination && !rule.destination) {
    note = `I don't have trips to ${rule.unsupportedDestination.replace(/\b\w/g, (c) => c.toUpperCase())} yet. `;
    if (!prefs.destination || merged.destination === prefs.destination) delete merged.destination;
  }
  // A new destination means the old hotel, flight and tour picks no longer apply.
  if (prefs.destination && merged.destination && merged.destination !== prefs.destination) merged.overrides = {};
  if (merged.adults !== undefined && merged.children === undefined) merged.children = 0;
  const change = { ...ruleChange, ...parsed.change };
  let intent = parsed.intent;
  if (!usedModel) intent = ruleChange.book ? "book" : itinerary && Object.keys(ruleChange).length ? "modify" : /\?$/.test(message.trim()) && itinerary ? "question" : "plan";
  if (change.book || ruleChange.book) intent = "book";
  // If the message also changes the trip ("book me 5 nights from Mumbai"), rebuild first and ask to book after.
  const changed = itinerary && ["origin", "nights", "adults", "children", "budget", "startDate"].some((k) => merged[k] !== undefined && merged[k] !== prefs[k]);
  if (intent === "book" && changed) intent = "modify";

  if (intent === "book" && itinerary) {
    return { reply: `Re-checking prices and availability with every supplier before I book…`, prefs: merged, itinerary, action: "recheck", usedModel };
  }

  if (intent === "question" && itinerary && parsed.answer) {
    return { reply: parsed.answer, prefs: merged, itinerary, usedModel };
  }

  const miss = missingFields(merged);
  // No destination yet but some idea of when, how long or how much: recommend the best fits.
  const hasHints = rule.inspire || merged.wantsWarm || ["startDate", "budget", "nights", "interests"].some((k) => merged[k] !== undefined);
  if (miss.includes("destination") && hasHints) {
    const rec = recommend(merged, { wantsWarm: !!merged.wantsWarm });
    merged._asked = "destination";
    return { reply: note + recommendText(rec, merged.budget), prefs: merged, itinerary: null, missing: miss, usedModel,
      action: "pick_destination", options: rec.options.map(({ code, name, reason, totalLabel, fits }) => ({ code, name, reason, totalLabel, fits })) };
  }
  if (miss.length) {
    let q = QUESTIONS[miss[0]];
    if (usedModel) {
      try {
        q = await chat([{ role: "system", content: `You are a warm, brief travel agent. Ask ONE short follow-up question to get the missing detail. If the city they fly from is missing, list the cities we cover: ${ORIGINS.map((c) => CITIES[c].name).join(", ")}. Destinations we cover: ${DEST_LIST}. The budget is the total for the whole trip, never per person. No preamble, under 40 words.` },
          { role: "user", content: `Known: ${JSON.stringify(merged)}. Missing: ${miss.join(", ")}. Traveller said: ${message}` }], { maxTokens: 80, temperature: 0.5, model, fallback: !strict });
      } catch {}
    }
    merged._asked = miss[0];
    return { reply: note + q, prefs: merged, itinerary: null, missing: miss, usedModel };
  }

  // Edits stick across later turns.
  const prev = merged.overrides || {};
  const overrides = { ...prev };
  if (change.excludeTours) overrides.excludeTours = [...new Set([...(prev.excludeTours || []), ...change.excludeTours])];
  if (change.addTours) overrides.addTours = [...new Set([...(prev.addTours || []), ...change.addTours])].filter((id) => !(overrides.excludeTours || []).includes(id));
  if (change.hotelId) overrides.hotelId = change.hotelId;
  merged.overrides = overrides;
  if (change.airline) {
    const f = FLIGHTS.find((x) => x.from === merged.origin && x.to === merged.destination && x.airline === change.airline);
    if (f) overrides.flightId = f.id;
  }
  if (change.cheaper) { delete overrides.hotelId; delete overrides.flightId; }
  let p = merged;
  if (change.cheaper && itinerary) p = { ...merged, budget: Math.round(itinerary.total * 0.85) };
  const it = buildItinerary(p, overrides);
  if (it.error) { delete merged.origin; return { reply: `${it.message || "I couldn't build that trip."} ${QUESTIONS.origin}`, prefs: merged, itinerary, usedModel }; }
  it.budget = merged.budget;
  it.overBudget = it.total > merged.budget;
  // Say plainly that a new budget was taken, even when the best plan stays the same.
  if (itinerary && prefs.budget && merged.budget !== prefs.budget && !change.cheaper) {
    const sig = (x) => x.items.map((i) => `${i.refId}@${i.day}`).join();
    note += `Budget updated to ${fmtINR(merged.budget)}. ` + (sig(it) === sig(itinerary) && merged.budget > prefs.budget
      ? "This plan is still the best match for your trip, so nothing else needed to change. Ask for a specific hotel, flight or tour if you'd like to upgrade. " : "");
  }

  let reply = templateSummary(it);
  if (usedModel) {
    try {
      reply = await chat([{ role: "system", content: "You are a friendly travel agent. Summarise this itinerary for the traveller in 3-4 sentences: flight, hotel, highlights by day, total vs budget. Use ₹ with Indian digit grouping. Use ONLY the numbers given. Nothing is booked yet, so never say it is booked, confirmed or all set. End by asking what to change or whether to book." },
        { role: "user", content: JSON.stringify({ total: it.total, budget: it.budget, overBudget: it.overBudget, items: it.items.map((i) => ({ day: i.day + 1, time: i.time, title: i.title, cost: i.cost })) }) }], { maxTokens: 250, temperature: 0.4, model, fallback: !strict });
    } catch {}
  }
  return { reply: note + reply, prefs: merged, itinerary: it, usedModel, model: usedModel ? model : "rules" };
}
