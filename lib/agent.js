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

const shortDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const party = (it) => `${it.adults} adult${it.adults > 1 ? "s" : ""}${it.children ? ` and ${it.children} child${it.children > 1 ? "ren" : ""}` : ""}`;

// The plan as short points: flight, hotel with its star rating, transfers, each day, total. Every number comes from the itinerary.
function planPoints(it) {
  const fl = it.items.find((i) => i.type === "flight");
  const ho = it.items.find((i) => i.type === "hotel");
  const h = HOTELS.find((x) => x.id === ho.refId);
  const tr = it.items.find((i) => i.type === "transfer");
  const ret = fl.detail.match(/Return (\S+ \S+) on day \d+ at (\d\d:\d\d)/);
  const flightNo = fl.title.split(" → ")[0].split(" ").slice(0, -1).join(" ");
  const lines = [
    `• Flight: ${flightNo}, ${fl.detail.split(".")[0].replace("Departs", "departs")}`,
    `• Hotel: ${h.name}, ${h.area} (${h.stars}★), ${it.nights} night${it.nights > 1 ? "s" : ""}${it.rooms > 1 ? `, ${it.rooms} rooms` : ""}`,
    `• Transfers: ${tr ? tr.title.split(",")[0] : "airport transfers"}, to the hotel and back`,
  ];
  for (let d = 0; d <= it.nights; d++) {
    const tours = it.items.filter((i) => i.type === "tour" && i.day === d).map((i) => `${i.time} ${i.title}`);
    const dt = new Date(it.startDate + "T00:00:00Z"); dt.setUTCDate(dt.getUTCDate() + d);
    const date = isNaN(dt) ? null : dt.toISOString().slice(0, 10);
    const what = tours.length ? tours.join("; ")
      : d === 0 ? "arrive and check in"
      : d === it.nights ? `fly home${ret ? ` on ${ret[1]} at ${ret[2]}` : ""}`
      : "free day";
    lines.push(`• Day ${d + 1}${date ? ` (${shortDate(date)})` : ""}: ${what}${d === it.nights && tours.length && ret ? `, then fly home on ${ret[1]} at ${ret[2]}` : ""}`);
  }
  lines.push(it.overBudget
    ? `• Total: ${fmtINR(it.total)} for everyone, ${fmtINR(it.total - it.budget)} over your budget (the cheapest version)`
    : `• Total: ${fmtINR(it.total)} for everyone, ${fmtINR(it.budget - it.total)} under your budget`);
  return lines.join("\n");
}

// The other option in a few points, said as differences from the one shown.
function otherPoints(cur, other) {
  const diff = other.total - cur.total;
  const lines = [`Option ${other.key} · ${other.label} · ${fmtINR(other.total)} (${diff < 0 ? `${fmtINR(-diff)} less` : `${fmtINR(diff)} more`})`];
  lines.push(`• Hotel: ${other.hotel} instead of ${cur.hotel}`);
  lines.push(`• Flight: ${other.flightId === cur.flightId ? "same flight" : `${other.flight}, ${other.flightTimes.replace("Departs", "departs")}`}`);
  const same = other.tours.length === cur.tours.length && other.tours.every((t) => cur.tours.includes(t));
  lines.push(`• Activities: ${same ? "the same" : `${other.tours.length} instead of ${cur.tours.length}`}`);
  return lines.join("\n");
}

function templateSummary(it) {
  const head = `Here's your ${it.nights}-night ${it.destination} plan for ${party(it)}, flying from ${it.origin}:`;
  const tail = it.overBudget ? "Want me to cut an activity or shorten the stay?" : 'Prices were checked just now. Tell me what to change, or say "book it" when you\'re happy.';
  if (!it.choices?.length) return `${head}\n\n${planPoints(it)}\n\n${tail}`;
  const curKey = it.chosen || "A";
  const cur = it.choices.find((c) => c.key === curKey);
  const other = it.choices.find((c) => c.key !== curKey);
  return `${head.replace("Here's your", "Here are two ways to do your").replace(" plan for", " trip for")}\n\nOption ${cur.key} · ${cur.label} · ${fmtINR(cur.total)} (shown in the itinerary)\n${planPoints(it)}\n\n${otherPoints(cur, other)}\n\nSay "Option ${other.key}" to see it, "book option ${cur.key}" or "book option ${other.key}" to book one, or tell me what to change. Prices were checked just now.`;
}

// Switch to one of the two plan options. Returns null if the message doesn't pick one.
function pickChoice(pick, itinerary, prefs, hotelId) {
  if (!itinerary?.choices?.length) return null;
  const byPrice = [...itinerary.choices].sort((a, b) => a.total - b.total);
  // "the cheaper one", "the nicer one", or naming an option's hotel ("book the Ginger one") all pick an option.
  const ch = pick === "cheaper" ? byPrice[0] : pick === "pricier" ? byPrice[byPrice.length - 1]
    : pick ? itinerary.choices.find((c) => c.key === pick || c.label === pick)
    : hotelId ? itinerary.choices.find((c) => c.hotelId === hotelId) : null;
  if (!ch) return null;
  if (ch.key === (itinerary.chosen || "A")) return { ch, it: itinerary, prefs };
  const overrides = { ...(prefs.overrides || {}), hotelId: ch.hotelId, flightId: ch.flightId };
  const it = buildItinerary(prefs, overrides, { alternative: false });
  if (it.error) return null;
  it.choices = itinerary.choices; it.chosen = ch.key;
  it.budget = prefs.budget; it.overBudget = it.total > prefs.budget;
  return { ch, it, prefs: { ...prefs, overrides } };
}

export async function runAgent({ message, prefs = {}, itinerary = null, history = [], model = MODEL, strict = false }) {
  let parsed = { prefs: {}, change: {}, intent: "plan", answer: "" };
  let usedModel = false;
  const rule = parseText(message, new Date(), prefs);
  const ruleChange = parseChange(message, { destination: rule.destination || prefs.destination, tourIds: itinerary ? itinerary.items.filter((i) => i.type === "tour").map((i) => i.refId) : [] });

  // "Option B", "book the saver": the two options were built by code, so switching needs no model.
  const picked = pickChoice(ruleChange.pick, itinerary, prefs, ruleChange.hotelId);
  if (picked) {
    const { ch, it, prefs: p2 } = picked;
    if (ruleChange.book) return { reply: `Going with Option ${ch.key} (${ch.label}, ${fmtINR(it.total)}). Re-checking prices and availability with every supplier before I book…`, prefs: p2, itinerary: it, action: "recheck", usedModel: false };
    return { reply: `Switched to Option ${ch.key} · ${ch.label}.\n\n` + templateSummary(it), prefs: p2, itinerary: it, usedModel: false };
  }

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
    const said = (k) => (rule.interests || []).includes(k) || (k !== "budget" && low.includes(k)) || (k === "family" && /family|kids?|child/.test(low));
    mp.interests = mp.interests.filter(said);
    if (!mp.interests.length) delete mp.interests;
  }
  if (mp.origin === null) delete mp.origin;
  // "Somewhere warm" asks for ideas. The model may guess a place and quote those words for it, so drop the guess.
  if ((rule.inspire || rule.wantsWarm) && !evidence.destination) delete mp.destination;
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
  // New interests add to the ones already given.
  if (rule.interests !== undefined) merged.interests = [...new Set([...(merged.interests || []), ...rule.interests])];
  // "Anywhere is fine" answers the departure question only when that is what we asked.
  if (rule.anyCity && prefs._asked === "origin" && !ORIGINS.includes(merged.origin)) merged.origin = "BOM";
  if (rule.wantsWarm) merged.wantsWarm = true;
  // Never keep a city the inventory doesn't have; that is what made the chat get stuck.
  let note = "";
  // The same sane limits apply to numbers the rules read ("0 nights", "40 nights", "25 people").
  const LIMITS = { nights: [1, 30, "trips of 1 to 30 nights"], adults: [1, 9, "up to 9 adults"], children: [0, 8, "up to 8 children"] };
  for (const [k, [lo, hi, say]] of Object.entries(LIMITS)) {
    if (merged[k] !== undefined && !intIn(merged[k], lo, hi)) {
      note += `I can plan ${say} here${k === "nights" ? "" : " (bigger groups need a group booking)"}. `;
      merged[k] = prefs[k] !== undefined && intIn(prefs[k], lo, hi) ? prefs[k] : undefined;
      if (merged[k] === undefined) delete merged[k];
    }
  }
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
  // "Lower the budget to 2 lakh" names the new budget, so plan to that instead of trimming 15%.
  if (rule.budget !== undefined && merged.budget !== prefs.budget) delete change.cheaper;
  let intent = parsed.intent;
  if (!usedModel) intent = ruleChange.book ? "book" : itinerary && Object.keys(ruleChange).length ? "modify" : /\?$/.test(message.trim()) && itinerary ? "question" : "plan";
  if (change.book || ruleChange.book) intent = "book";
  // If the message also changes the trip ("book me 5 nights from Mumbai"), rebuild first and ask to book after.
  const changed = itinerary && ["origin", "nights", "adults", "children", "budget", "startDate"].some((k) => merged[k] !== undefined && merged[k] !== prefs[k]);
  if (intent === "book" && changed) intent = "modify";

  if (intent === "book" && itinerary) {
    return { reply: `Re-checking prices and availability with every supplier before I book…`, prefs: merged, itinerary, action: "recheck", usedModel };
  }

  // "Not yet" or "don't book": keep the plan exactly as it is, including any re-checked prices.
  const edits = Object.values(change).some((v) => (Array.isArray(v) ? v.length : v));
  const same = itinerary && !edits && !changed && !rule.unsupportedDestination && (merged.destination ?? prefs.destination) === prefs.destination;
  if (same && /\b(not yet|hold on|wait|don'?t (book|confirm)|do not (book|confirm))\b/i.test(message)) {
    return { reply: "No problem, nothing is booked. Tell me what to change: the dates, hotel, flight, activities or budget.", prefs: merged, itinerary, usedModel };
  }

  if (intent === "question" && itinerary && parsed.answer) {
    return { reply: parsed.answer, prefs: merged, itinerary, usedModel };
  }

  // Nothing in the message changes the trip, so don't print the whole plan again.
  if (same && !note && !missingFields(merged).length && JSON.stringify(rule.interests || []) === "[]") {
    return { reply: parsed.answer || (/\b(thanks?|thank you|great|perfect|nice|ok(ay)?|cool)\b/i.test(message) ? 'Happy to help. Say "book it" when you\'re ready, or tell me what to change.'
      : 'I didn\'t catch a change there. You can say "make it cheaper", "show me other hotels", "skip" or "add" an activity, give me new dates or a new budget, or say "book it".'), prefs: merged, itinerary, usedModel };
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
  // The latest word on a tour wins, so "add the safari" works after "skip the safari" and the other way round.
  const without = (list, gone) => (list || []).filter((id) => !(gone || []).includes(id));
  if (change.addTours) { overrides.addTours = [...new Set([...change.addTours, ...(prev.addTours || [])])]; overrides.excludeTours = without(prev.excludeTours, change.addTours); }
  if (change.excludeTours) { overrides.excludeTours = [...new Set([...(overrides.excludeTours || []), ...change.excludeTours])]; overrides.addTours = without(overrides.addTours, change.excludeTours); }
  // A new budget frees the hotel and flight that "make it cheaper" had settled on.
  if (prev.pinned && merged.budget !== prefs.budget) { delete overrides.hotelId; delete overrides.flightId; delete overrides.pinned; }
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
  if (change.cheaper && itinerary) {
    if (it.total >= itinerary.total) note += "This is already the cheapest version I can build for these dates. ";
    // Keep the cheaper hotel and flight for later edits; otherwise the next change would bring the old ones back.
    overrides.hotelId = it.items.find((i) => i.type === "hotel").refId;
    overrides.flightId = it.items.find((i) => i.type === "flight").refId;
    overrides.pinned = true;
  }
  // Say plainly that a new budget was taken, even when the best plan stays the same.
  if (itinerary && prefs.budget && merged.budget !== prefs.budget && !change.cheaper) {
    const sig = (x) => x.items.map((i) => `${i.refId}@${i.day}`).join();
    note += `Budget updated to ${fmtINR(merged.budget)}. ` + (sig(it) === sig(itinerary) && merged.budget > prefs.budget
      ? "This plan is still the best match for your trip, so nothing else needed to change. Ask for a specific hotel, flight or tour if you'd like to upgrade. " : "");
  }

  // The plan is written as points by code, so every time, price and star rating is exact.
  const reply = templateSummary(it);
  return { reply: note + reply, prefs: merged, itinerary: it, usedModel, model: usedModel ? model : "rules" };
}
