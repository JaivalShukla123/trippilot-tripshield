// Rule-based understanding. Used as the backup when the model is unavailable,
// and to double-check numbers the model extracts.
import { HOTELS, TOURS, FLIGHTS } from "./data.js";

const CITY_WORDS = { mumbai: "BOM", bombay: "BOM", "new delhi": "DEL", delhi: "DEL", bengaluru: "BLR", bangalore: "BLR", ahmedabad: "AMD", amdavad: "AMD", hyderabad: "HYD", chennai: "MAA", madras: "MAA", kolkata: "CCU", calcutta: "CCU", pune: "PNQ", kochi: "COK", cochin: "COK", jaipur: "JAI", lucknow: "LKO" };
export const DEST_WORDS = { dubai: "DXB", singapore: "SIN", bali: "DPS", denpasar: "DPS", ubud: "DPS", goa: "GOI", panjim: "GOI" };
const CITY_RE = Object.keys(CITY_WORDS).join("|");
// Cities people may ask to visit that the demo has no inventory for.
const OTHER_DEST = ["thailand", "bangkok", "phuket", "maldives", "london", "paris", "europe", "kashmir", "manali", "kerala", "abu dhabi only", "sri lanka", "vietnam", "japan", "switzerland", "turkey", "istanbul", "baku", "almaty", "new york", "usa"];
export const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
export const toNum = (s) => (/^\d+$/.test(s) ? +s : NUM_WORDS[s]);
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const INTERESTS = { adventure: ["adventure", "safari", "desert", "thrill"], food: ["food", "dinner", "eat", "cuisine"], beach: ["beach", "sea"], shopping: ["shopping", "mall", "souk"], kids: ["kids", "child", "children", "waterpark"], culture: ["culture", "mosque", "museum", "history"], luxury: ["luxury", "premium", "5 star", "five star"], budget: ["budget (?:hotel|trip|stay|friendly|travel|option)", "(?:on a|tight|low|shoestring)(?: tight)? budget", "cheap", "affordable"], iconic: ["burj", "iconic", "sightseeing"], couple: ["honeymoon", "couple", "romantic"] };

export function parseText(text, today = new Date(), party = {}) {
  // "two adults", "six nights", "family of four": number words before a unit read the same as digits.
  const t = (" " + text.toLowerCase() + " ")
    .replace(new RegExp(`\\b(${Object.keys(NUM_WORDS).join("|")})(?=\\s+(?:adults?|kids?|child|children|nights?|days?|weeks?)\\b)`, "g"), (w) => NUM_WORDS[w])
    .replace(new RegExp(`\\b(family of) (${Object.keys(NUM_WORDS).join("|")})\\b`), (_, a, w) => `${a} ${NUM_WORDS[w]}`);
  const out = {};
  const fromM = t.match(new RegExp("(?:from|in|based in|live in|leaving)\\s+(" + CITY_RE + ")"));
  if (fromM) out.origin = CITY_WORDS[fromM[1]];
  for (const [w, code] of Object.entries(DEST_WORDS)) {
    if (new RegExp("\\b" + w + "\\b").test(t) && !new RegExp("\\bfrom\\s+" + w).test(t)) { out.destination = code; break; }
  }
  if (!out.origin) {
    const any = Object.entries(CITY_WORDS).find(([w]) => new RegExp("\\b" + w + "\\b").test(t) && !new RegExp("\\bto\\s+" + w).test(t));
    if (any) out.origin = any[1];
  }
  const toIndia = t.match(new RegExp("\\b(?:to|visit|in)\\s+(" + CITY_RE + ")\\b"));
  const other = OTHER_DEST.find((w) => new RegExp("\\b(?:to|visit|in|about|for)\\s+" + w + "\\b").test(t));
  if (!out.destination && (other || (toIndia && CITY_WORDS[toIndia[1]] !== out.origin))) out.unsupportedDestination = other || toIndia[1];
  if (/\b(whichever|anything|any city|anywhere|you choose|you decide|your choice|doesn'?t matter|dont care|don't care)\b/.test(t)) out.anyCity = true;
  const nights = t.match(/(\d+)\s*(nights?|n\b)/);
  const days = t.match(/(\d+)\s*(days?|d\b)/);
  // "a week in Bali", "2 weeks"; "in a week" and "next week" are about when, not how long.
  const weeks = t.match(/(?<!\bin )(?<!\bafter )\b(an?|\d) weeks?\b(?! (?:from now|later|of))/);
  if (nights) out.nights = +nights[1];
  else if (days) out.nights = Math.max(1, +days[1] - 1);
  else if (weeks) out.nights = 7 * (+weeks[1] || 1);
  const fam = t.match(/family of (\d+)/);
  const adults = t.match(/(\d+)\s*adults?/);
  const kids = t.match(/(\d+)\s*(kids?|children|child)/);
  if (adults) out.adults = +adults[1];
  if (kids) out.children = +kids[1];
  // "4 people", "three of us", "two travellers": the whole party; children come off the count.
  const ppl = !adults && t.match(new RegExp(`\\b(\\d+|${Object.keys(NUM_WORDS).join("|")})\\s*(people|persons?|pax|of us|travell?ers|guests|adults?)\\b`));
  if (ppl) { const n = toNum(ppl[1]); out.adults = Math.max(1, n - (kids ? +kids[1] : 0)); }
  // "for 2", "for two": the party size, when it isn't nights, days or money.
  const forN = !adults && !ppl && !fam && t.match(new RegExp(`\\bfor (\\d{1,2}|${Object.keys(NUM_WORDS).join("|")})\\b(?!\\s*(?:nights?|days?|n\\b|d\\b|weeks?|months?|k\\b|l\\b|lakhs?|lacs?|lacks?|cr\\b|crores?|rs|rupees|inr|%|[.,]?\\d))`));
  if (forN) { const n = toNum(forN[1]); out.adults = Math.max(1, n - (kids ? +kids[1] : 0)); }
  if (!adults && !ppl && /\bboth\b/.test(t) && /\b(adults?|of us|grown|people)\b/.test(t)) out.adults = 2;
  if ((adults || ppl || out.adults) && !kids && /\b(no|zero|without) (kids|children)\b|\bboth adults\b|\ball adults\b/.test(t)) out.children = 0;
  if (fam && !adults) { const n = +fam[1]; out.adults = Math.min(2, n); out.children = Math.max(0, n - 2); }
  if (/\b(couple|wife|husband|spouse|partner|two of us|honeymoon)\b/.test(t) && !adults && !fam) { out.adults = 2; out.children = out.children || 0; }
  // "an infant", "a baby", "two toddlers": children too.
  const babies = t.match(/\b(a|an|one|two|\d) (infants?|bab(?:y|ies)|toddlers?)\b/);
  if (babies && !kids) out.children = (out.children || 0) + (/^(a|an)$/.test(babies[1]) ? 1 : toNum(babies[1]));
  const wordKids = t.match(/\b(one|two|three|four) (kids|children)/);
  if (wordKids && !kids) out.children = { one: 1, two: 2, three: 3, four: 4 }[wordKids[1]];
  if (/\b(solo|just me|alone)\b/.test(t)) { out.adults = 1; out.children = 0; }
  const crore = t.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(cr|crs|crore|crores)\b/);
  const lakh = t.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(l|lk|lakh|lakhs|lac|lacs|lack|lacks|lakhs)\b/);
  const k = t.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*k\b/);
  const plain = t.match(/(?:₹|rs\.?|inr|budget(?: of| is)?)\s*([\d,]{5,})/);
  if (crore) out.budget = Math.round(+crore[1] * 10000000);
  else if (lakh) out.budget = Math.round(+lakh[1] * 100000);
  else if (k) out.budget = Math.round(+k[1] * 1000);
  else if (plain) out.budget = +plain[1].replace(/,/g, "");
  // "60k per person" is per head; the budget is the total for everyone.
  if (out.budget && /\b(per|a|each) (person|head|adult|pax)\b|\beach\b|\bpp\b/.test(t)) {
    const heads = (out.adults || party.adults || 0) + (out.children ?? party.children ?? 0);
    if (heads > 1) out.budget *= heads;
  }
  // "Dec 2 adults" is a month and a party size, not the 2nd of December.
  const NOT_DAY = "(?!\\s*(?:adults?|people|persons?|pax|kids?|child|children|nights?|days?|of us|travell?ers|guests|k\\b|l\\b|lakhs?|lacs?|cr\\b|crores?))";
  const dm = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/) || t.match(new RegExp("\\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b" + NOT_DAY));
  // A bare month name also counts ("Singapore, May, 3L", "10 lakh feb"); lower-case "may" is too often the verb.
  const MONTH_WORD = "(jan|january|feb|february|mar|march|apr|april|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)";
  const mOnly = t.match(/\b(in|this|next|during)\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/) || t.match(/\b()(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(mein|me|mai|month)\b/)
    || t.match(new RegExp("\\b()" + MONTH_WORD + "\\b")) || (/\bMay\b/.test(text) && !/\bMay (I|we|you)\b/.test(text) ? [null, "", "may"] : null);
  let month, day;
  if (dm) { if (isNaN(+dm[1])) { month = MONTHS.indexOf(dm[1].slice(0, 3)); day = +dm[2]; } else { day = +dm[1]; month = MONTHS.indexOf(dm[2].slice(0, 3)); } }
  else if (mOnly) { month = MONTHS.indexOf(mOnly[2].slice(0, 3)); day = 12; }
  const day0 = Date.parse(today.toISOString().slice(0, 10));
  const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
  // "31 feb" is not a date; leave it out so the agent asks again.
  const real = (y, m, d) => new Date(Date.UTC(y, m, d)).getUTCMonth() === m && d >= 1;
  if (month !== undefined && month >= 0 && real(2028, month, day)) {
    const said = +(t.match(/\b(20[2-9]\d)\b(?!-)/)?.[1] || 0);
    let y = said || today.getUTCFullYear();
    if (Date.UTC(y, month, day) < day0) y = today.getUTCFullYear() + (Date.UTC(today.getUTCFullYear(), month, day) < day0 ? 1 : 0);
    if (!real(y, month, day)) day -= 1; // 29 Feb outside a leap year
    out.startDate = `${y}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    // "This month" with the 12th already gone means later this month, not next year.
    if (!dm && month === today.getUTCMonth() && y > today.getUTCFullYear()) out.startDate = new Date(today.getTime() + 7 * 864e5).toISOString().slice(0, 10);
  }
  const iso = t.match(/(20\d\d-\d\d-\d\d)/);
  if (iso && Date.parse(iso[1]) >= day0) out.startDate = iso[1];
  // Indian numeric dates are day first: 12/02/2027.
  const dmy = t.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d\d)\b/);
  if (dmy && real(+dmy[3], +dmy[2] - 1, +dmy[1]) && Date.UTC(+dmy[3], +dmy[2] - 1, +dmy[1]) >= day0) out.startDate = isoDay(Date.UTC(+dmy[3], +dmy[2] - 1, +dmy[1]));
  if (!out.startDate && /\bday after tomorrow\b/.test(t)) out.startDate = isoDay(day0 + 2 * 864e5);
  else if (!out.startDate && /\btomorrow\b/.test(t)) out.startDate = isoDay(day0 + 864e5);
  else if (!out.startDate && /\bnext week\b/.test(t)) out.startDate = isoDay(day0 + 7 * 864e5);
  if (/\b(warm|sunny|sunshine|hot|tropical|escape the cold)\b/.test(t)) out.wantsWarm = true;
  if (/\b(somewhere|anywhere|suggest|recommend|ideas?|where should|not sure where|which destination|surprise me)\b/.test(t)) out.inspire = true;
  const interests = Object.entries(INTERESTS).filter(([k2, ws]) => ws.some((w) => new RegExp(`\\b${w}${w.length < 5 ? "s?\\b" : ""}`).test(t)) && !(k2 === "kids" && (out.children === 0 || /\b(no|without|zero) (kids|child)/.test(t)))).map(([k2]) => k2);
  if (interests.length) out.interests = interests;
  return out;
}

// Words too common to identify a tour or hotel on their own.
const STOP = new Set(["with", "and", "the", "day", "trip", "tour", "pass", "dinner", "hotel", "resort", "from", "visit", "evening", "night", "walk", "island", "temple", "airport", "singapore", "dubai", "bali", "goa", "spa", "deck", "ride", "class", "beach", "marina", "village", "collection", "regency", "heights", "styles", "exotica", "park"]);
const keyWords = (name) => name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && !STOP.has(w));
const mentions = (t, name) => keyWords(name).some((w) => new RegExp("\\b" + w).test(t));

// Edits to an existing plan. `ctx` gives the destination and the tours already in the plan,
// so "skip the safari" or "add the cooking class" work for every destination.
export function parseChange(text, ctx = {}) {
  const t = text.toLowerCase();
  const ch = {};
  const dest = ctx.destination;
  const showHotels = /\b(other|another|different|alternative|more|compare|cheaper|better|change( the)?|switch( the)?)\s+(hotels?|stays?|places to stay)\b|\bhotel (options|choices)\b|\bcompare hotels\b/.test(t);
  const showFlights = /\b(other|another|different|alternative|more|compare|cheaper|earlier|later|change( the)?|switch( the)?)\s+(flights?|airlines?)\b|\bflight (options|choices)\b/.test(t);
  if (showHotels || showFlights) { ch.showOptions = showHotels ? "hotel" : "flight"; return ch; }
  if (/\b(cheaper|lower|reduce|too expensive|save (?:money|some|more|me))\b/.test(t)) ch.cheaper = true;
  const tours = TOURS.filter((x) => !dest || x.city === dest);
  const inPlan = ctx.tourIds || [];
  if (/\b(no|skip|remove|drop|without|cancel|don'?t want)\b/.test(t)) {
    const ex = tours.filter((x) => mentions(t, x.name) && (!inPlan.length || inPlan.includes(x.id))).map((x) => x.id);
    if (ex.length) ch.excludeTours = ex;
  } else if (/\b(add|include|also|want|plus|book)\b/.test(t)) {
    const add = tours.filter((x) => mentions(t, x.name) && !inPlan.includes(x.id)).map((x) => x.id);
    if (add.length) ch.addTours = add;
  }
  const tourNamed = ch.addTours || ch.excludeTours;
  if (!/other hotels|another hotel|different hotel|hotel options/.test(t) && (!tourNamed || /\b(hotel|stay at|switch|move to)\b/.test(t))) {
    const h = HOTELS.find((x) => (!dest || x.city === dest) && mentions(t, x.name));
    if (h) ch.hotelId = h.id;
  }
  const airlines = [...new Set(FLIGHTS.filter((f) => !dest || f.to === dest).map((f) => f.airline))];
  const a = airlines.find((x) => t.includes(x.toLowerCase()));
  if (a) ch.airline = a;
  if (/\b(book|confirm|go ahead|lock it)\b/.test(t) && !ch.addTours && !/\b(don'?t|do not|not|never|before (?:you|i|we)) (?:\w+ )?(book|confirm|lock)|\bnot yet\b/.test(t)) ch.book = true;
  // Picking one of the two plan options: "option B", "plan 2", "the saver", "the second one", "go with the upgrade".
  const opt = t.match(/\b(?:option|plan)\s*(a|b|1|2|one|two)\b(?!\s+(?:\w+\s+)?(?:trip|days?|weeks?|weekend|nights?|holiday|vacation|getaway|honeymoon|tour)\b)/);
  if (opt) ch.pick = /^(a|1|one)$/.test(opt[1]) ? "A" : "B";
  else if (/\b(second|other) (one|option|plan)\b/.test(t)) ch.pick = "B";
  else if (/\bfirst (one|option|plan)\b/.test(t)) ch.pick = "A";
  else if (/\b(cheaper|cheapest|less expensive|lower[- ]priced|budget) (one|option|plan)\b/.test(t)) ch.pick = "cheaper";
  else if (/\b(pricier|costlier|more expensive|nicer|better|fancier|luxury|premium) (one|option|plan)\b/.test(t)) ch.pick = "pricier";
  else if (/\b(the )?(saver|upgrade|best match)( option| plan| one)?\b/.test(t) && !/\bupgrade (the|my|to)\b/.test(t)) ch.pick = /saver/.test(t) ? "Saver" : /upgrade/.test(t) ? "Upgrade" : "Best match";
  if (ch.pick) { delete ch.cheaper; delete ch.hotelId; }
  return ch;
}
