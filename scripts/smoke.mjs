// Runs the main journey without a browser: plan, book, delay, repair.
import { runAgent } from "../lib/agent.js";
import { book } from "../lib/trips.js";
import { planRepairs, applyPlan } from "../lib/shield.js";
let s = {};
for (const m of ["5 nights in Dubai in Feb, family of 4", "from Mumbai, budget 3 lakh, we love food and adventure"]) {
  s = await runAgent({ message: m, prefs: s.prefs, itinerary: s.itinerary });
  console.log("Agent:", s.reply);
}
const trip = book(s.itinerary);
const plan = planRepairs(trip, 220);
console.log(`Delay hits ${plan.impacts.length} bookings. Minimum extra cost ₹${plan.minCost}, worst case ₹${plan.worstCost}.`);
const r = await applyPlan(trip, plan);
r.steps.forEach((x) => console.log(" -", x.item, "→", x.action, `(${x.channel})`));
