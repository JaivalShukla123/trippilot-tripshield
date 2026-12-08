// Three sample bookings for the Trip Shield dashboard, built with the real planner and shield
// so every price, fix and status comes from code. Dates are a few days out so they look live.
import { buildItinerary } from "./planner.js";
import { book } from "./trips.js";
import { planEvent, applyPlan } from "./shield.js";

const addDays = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export async function demoTrips() {
  const mk = (prefs, traveller) => {
    const it = buildItinerary(prefs);
    if (it.error) throw new Error(`demo plan failed: ${prefs.destination}`);
    return { ...book(it, traveller), demo: true };
  };

  // 1. Dubai family: a delay alert has just come in and is waiting for the agent.
  const dubai = mk({ origin: "BOM", destination: "DXB", startDate: addDays(2), nights: 5, adults: 2, children: 2, budget: 300000, interests: ["food", "adventure"] }, "Mehta family");
  const alert = planEvent(dubai, { kind: "delay", delayMins: 220 });
  dubai.shield = { status: "at_risk", event: alert.headline, at: new Date().toISOString(), pending: alert.event, impacts: alert.impacts.length, minCost: alert.minCost };
  dubai.log.push({ at: new Date().toISOString(), text: `Trip Shield alert: ${alert.headline}. ${alert.impacts.length} bookings at risk; minimum-cost fix plan ready for approval.` });

  // 2. Singapore family: the outbound flight was cancelled and the agent already approved the fix.
  const sg = mk({ origin: "BOM", destination: "SIN", startDate: addDays(5), nights: 4, adults: 2, children: 2, budget: 350000, interests: ["kids"] }, "Iyer family");
  const cancel = planEvent(sg, { kind: "cancel" });
  const fixed = await applyPlan(sg, cancel.event, {}, { useModel: false });

  // 3. Goa couple: nothing wrong, Trip Shield is just watching.
  const goa = mk({ origin: "PNQ", destination: "GOI", startDate: addDays(9), nights: 3, adults: 2, children: 0, budget: 70000, interests: ["food", "couple"] }, "Sharma couple");

  return [dubai, { ...fixed.trip, demo: true }, goa];
}
