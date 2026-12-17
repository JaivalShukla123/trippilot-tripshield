// Recommends destinations when the traveller hasn't picked one ("somewhere warm in Feb, 4 days, 1.5L").
// Everything here is code: the fit score, the reason and the rough total. The model never sets these.
import { buildItinerary } from "./planner.js";
import { CITIES, DESTINATIONS, DEST_INFO, ORIGINS } from "./data.js";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fmtINR = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

// Rough total for one destination. Unknown origin = median across our departure cities.
function roughTotal(prefs, dest) {
  const base = { adults: 2, children: 0, nights: 4, ...prefs, destination: dest };
  base.startDate ||= nextDateIn(new Date().getUTCMonth() + 2);
  const origins = prefs.origin ? [prefs.origin] : ORIGINS;
  const priced = origins.map((o) => {
    const p = { ...base, origin: o };
    const cheapest = buildItinerary({ ...p, budget: 0 }, {}, { alternative: false });
    const fitted = prefs.budget ? buildItinerary({ ...p, budget: prefs.budget }, {}, { alternative: false }) : cheapest;
    return { cheapest: cheapest.total, fitted: fitted.total };
  }).filter((x) => x.cheapest).sort((a, b) => a.cheapest - b.cheapest);
  if (!priced.length) return null;
  const mid = priced[Math.floor(priced.length / 2)];
  return { from: mid.cheapest, fitted: mid.fitted };
}

function nextDateIn(month1) {
  const now = new Date();
  const m = ((month1 - 1) % 12 + 12) % 12;
  let y = now.getUTCFullYear();
  if (Date.UTC(y, m, 12) < now.getTime()) y += 1;
  return `${y}-${String(m + 1).padStart(2, "0")}-12`;
}

export function recommend(prefs = {}, { wantsWarm = false } = {}) {
  const month = prefs.startDate ? +prefs.startDate.slice(5, 7) : null;
  const nights = prefs.nights || 4;
  const interests = [...(prefs.interests || [])];
  if (prefs.children) interests.push("family", "kids");
  const scored = DESTINATIONS.map((code) => {
    const info = DEST_INFO[code];
    const est = roughTotal(prefs, code);
    if (!est) return null;
    const warmThen = month ? info.warm.includes(month) : true;
    const fits = !prefs.budget || est.from <= prefs.budget;
    const matched = interests.filter((t) => info.tags.includes(t));
    let score = 0;
    if (month) score += warmThen ? (wantsWarm ? 3 : 1) : (wantsWarm ? -4 : -1);
    score += fits ? 3 : -3;
    score += nights >= info.minNights ? 1 : -2;
    score += matched.length;
    // Cheaper trips leave more room in the budget; a small nudge, never the main driver.
    if (prefs.budget && fits) score += Math.min(1, (prefs.budget - est.from) / prefs.budget);
    const bits = [];
    if (month) bits.push(warmThen ? `Warm and pleasant in ${MONTH_NAMES[month - 1]}` : `${MONTH_NAMES[month - 1]} is the wet or off season`);
    bits.push(info.blurb);
    if (nights < info.minNights) bits.push(`better with ${info.minNights}+ nights`);
    bits.push(info.visa === "no visa" ? "no visa needed" : `${info.visa} for Indians`);
    const total = prefs.budget && fits ? est.fitted : est.from;
    return { code, name: CITIES[code].name, score, fits, reason: bits.join(", ") + ".", total, from: est.from,
      totalLabel: prefs.budget && fits && est.fitted > est.from ? `from about ${fmtINR(est.from)}, about ${fmtINR(total)} with more activities` : `from about ${fmtINR(est.from)}` };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
  // Keep the best 3, but drop poor fits as long as at least 2 good ones remain.
  const good = scored.filter((d) => d.score > 0);
  const picks = (good.length >= 2 ? good : scored).slice(0, 3);
  const party = prefs.adults ? `${prefs.adults} adult${prefs.adults > 1 ? "s" : ""}${prefs.children ? ` and ${prefs.children} child${prefs.children > 1 ? "ren" : ""}` : ""}` : "2 adults";
  const assumptions = [
    `${prefs.nights || 4} nights`,
    `for ${party}`,
    prefs.origin ? `from ${CITIES[prefs.origin].name}` : "using the middle fare across our departure cities",
  ].join(", ");
  return { options: picks, assumptions };
}

export function recommendText(rec, budget) {
  const lines = rec.options.map((o, i) => `${i + 1}. ${o.name}: ${o.reason} ${o.totalLabel[0].toUpperCase() + o.totalLabel.slice(1)}${budget && !o.fits ? `, over your ${fmtINR(budget)} budget` : ""}.`);
  return `Here are the best fits (${rec.assumptions}):\n${lines.join("\n")}\nPick one and I'll build the full plan with live prices.`;
}
