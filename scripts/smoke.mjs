// Runs the main journeys without a browser. Exits non-zero if any check fails.
import { runAgent } from "../lib/agent.js";
import { book } from "../lib/trips.js";
import { planRepairs, applyPlan } from "../lib/shield.js";

let failed = 0;
const check = (ok, label) => { console.log(`${ok ? "PASS" : "FAIL"} ${label}`); if (!ok) failed++; };
async function converse(messages) {
  let s = {};
  for (const m of messages) {
    s = await runAgent({ message: m, prefs: s.prefs, itinerary: s.itinerary, history: [] });
    console.log("  Agent:", s.reply);
  }
  return s;
}

// 1. Dubai: plan, book, delay, repair (the original demo).
console.log("\n# Dubai plan, book and Trip Shield");
const s = await converse(["5 nights in Dubai in Feb, family of 4", "from Mumbai, budget 3 lakh, we love food and adventure"]);
check(s.itinerary?.destinationCode === "DXB" && s.itinerary.total <= 300000, "Dubai plan fits ₹3L");
const trip = book(s.itinerary);
const plan = planRepairs(trip, 220);
console.log(`  Delay hits ${plan.impacts.length} bookings. Minimum extra cost ₹${plan.minCost}, worst case ₹${plan.worstCost}.`);
check(plan.impacts.length > 0 && plan.minCost <= plan.worstCost, "Delay plan picks the minimum cost");
check(plan.impacts.length === 3 && plan.minCost === 1020 && plan.worstCost === 10070, "Delay demo numbers unchanged (3 bookings, ₹1,020 vs ₹10,070)");
const r = await applyPlan(trip, plan.event);
r.steps.forEach((x) => console.log("   -", x.item, "→", x.action, `(${x.channel})`));
check(r.trip.shield?.status === "fixed" && r.total === plan.minCost, "Approved fixes cost the minimum and mark the trip fixed");

// Trip Shield: flight cancelled. Rebook on the next flight on the same route, re-plan the day.
console.log("\n# Trip Shield: flight cancelled");
const { planCancellation, planTourCancel } = await import("../lib/shield.js");
const cp = planCancellation(trip);
const fImp = cp.impacts[0];
fImp.options.forEach((o) => console.log(`   option: ${o.label} · seat ₹${o.seatCost} + ground ₹${o.groundCost}`));
console.log(`  Chosen: ${fImp.chosen}. Ground impacts: ${cp.impacts.slice(1).map((i) => i.title + " → " + i.options.find((o) => o.id === i.chosen).label).join("; ") || "none"}. Minimum ₹${cp.minCost}, worst ₹${cp.worstCost}.`);
check(fImp.options.length >= 2 && fImp.options.every((o) => /EK|6E|AI/.test(o.label)), "Same-route rebooking options listed");
check(fImp.options[0].cost === Math.min(...fImp.options.map((o) => o.cost)) && cp.minCost === fImp.options[0].cost, "Cheapest whole plan (seat + knock-on fixes) is picked");
const cr = await applyPlan(trip, cp.event);
const newFl = cr.trip.items.find((i) => i.type === "flight");
check(newFl.status === "Rebooked" && newFl.refId !== trip.items.find((i) => i.type === "flight").refId && cr.trip.items.some((i) => i.type === "transfer" && i.status === "Changed"), "Flight rebooked and pickup retimed");
// Choosing tomorrow's protected rebooking replans across midnight.
const tomorrow = fImp.options.find((o) => o.dayShift === 1);
if (tomorrow) {
  const cp2 = planCancellation(trip, { flightChoice: tomorrow.id });
  const cr2 = await applyPlan(trip, cp2.event);
  const fl2 = cr2.trip.items.find((i) => i.type === "flight");
  const pick2 = cr2.trip.items.find((i) => i.type === "transfer" && i.status !== "Cancelled" && i.day <= 1);
  check(fl2.day === 1 && pick2.day === 1 && cp2.impacts.some((i) => i.type === "hotel"), "Next-day rebooking moves the pickup to day 2 and tells the hotel");
}

// Trip Shield: tour cancelled by the supplier. Offer a similar tour or a refund.
console.log("\n# Trip Shield: tour cancelled by supplier");
const tourItem = trip.items.find((i) => i.type === "tour" && i.day > 0);
const tp = planTourCancel(trip, { tourConf: tourItem.confirmation });
tp.impacts[0].options.forEach((o) => console.log(`   option: ${o.label} · ₹${o.cost} · ${o.detail}`));
check(tp.impacts[0].options.some((o) => o.id === "refund") && tp.impacts[0].options.some((o) => o.id.startsWith("swap:")), "Similar tour and full refund offered");
check(tp.impacts[0].chosen === tp.impacts[0].options.slice().sort((a, b) => a.cost - b.cost)[0].id && tp.minCost === 0, "Minimum-cost option is preselected");
const tr = await applyPlan(trip, tp.event);
check(tr.trip.items.find((i) => i.confirmation === tourItem.confirmation).status === "Cancelled" && tr.steps.length === 1 && /cancelled by the operator|cancel/i.test(tr.travellerMsg), "Cancelled tour handled and traveller told");

// 2. New destinations, each priced from inventory for that city only.
for (const [msg, code] of [
  ["Singapore with the kids, 4 nights from Chennai in May, 2 adults 2 kids, ₹3.5L", "SIN"],
  ["Honeymoon in Bali, 5 nights from Delhi in June, ₹3 lakh, love food", "DPS"],
  ["Goa long weekend from Pune, 3 nights in Dec, 2 adults, ₹60k", "GOI"],
  ["Bali from Jaipur, 4 nights in July, 2 adults, ₹2.5L", "DPS"],
]) {
  console.log(`\n# ${code}: ${msg}`);
  const x = await converse([msg]);
  const it = x.itinerary;
  check(it?.destinationCode === code, `${code} itinerary built`);
  if (it) {
    const sum = it.items.reduce((a, i) => a + i.cost, 0);
    check(sum === it.total, `${code} total equals the sum of item prices`);
    check(it.items.some((i) => i.type === "hotel") && it.items.some((i) => i.type === "tour"), `${code} has a hotel and tours`);
  }
}

// 3. Edits work for any destination.
console.log("\n# Edit a Goa plan");
const g = await converse(["Goa from Mumbai, 4 nights in Jan, 2 adults, ₹1 lakh", "skip the river cruise"]);
check(!g.itinerary.items.some((i) => i.refId === "TO-MCR"), "Skipped tour is gone");
check(g.itinerary.items.some((i) => i.type === "tour"), "Other tours stay");

// 4. Inspiration: no destination, so recommend 2-3 with reasons and rough totals, then let them pick.
console.log("\n# Inspiration");
const ins = await converse(["somewhere warm in Feb for 4 days, 1.5L"]);
check(ins.action === "pick_destination" && ins.options?.length >= 2 && ins.options.length <= 3, "Recommends 2-3 destinations");
check(!ins.options?.some((o) => o.code === "DPS"), "Bali (wet season in Feb) is not recommended");
check(ins.options?.every((o) => /₹[\d,]+/.test(o.totalLabel) && o.reason.length > 20), "Each has a reason and a rough total");
let pick = await runAgent({ message: `Let's do ${ins.options[0].name}`, prefs: ins.prefs, itinerary: null });
console.log("  Agent:", pick.reply);
pick = await runAgent({ message: "from Mumbai, 2 adults", prefs: pick.prefs, itinerary: null });
console.log("  Agent:", pick.reply);
check(pick.itinerary?.destinationCode === ins.options[0].code && pick.itinerary.nights === 3 && pick.itinerary.budget === 150000, "Picked destination is planned with the earlier dates and budget");

// 5. Compare and swap hotels and flights.
console.log("\n# Compare options");
const { alternatives, swapChoice } = await import("../lib/planner.js");
const base = s.itinerary;
const hotels = alternatives(base, "hotel", 300000);
check(hotels.length === 5 && hotels.filter((h) => h.current).length === 1 && hotels.every((h) => h.policy), "5 Dubai hotels with one current and a policy each");
const cheaper = hotels.find((h) => !h.current && h.diff < 0) || hotels.find((h) => !h.current);
const swapped = swapChoice(base, "hotel", cheaper.id, 300000);
check(swapped.total === base.total + cheaper.diff, `Swap to ${cheaper.name} changes the total by exactly ${cheaper.diff}`);
check(swapped.items.filter((i) => i.type === "tour").map((i) => i.refId).join() === base.items.filter((i) => i.type === "tour").map((i) => i.refId).join(), "Tours stay the same after a hotel swap");
const flights = alternatives(base, "flight", 300000);
check(flights.length === 3 && flights.every((f) => /Refundable|Non-refundable/.test(f.policy)), "3 Mumbai-Dubai flights with fare rules");
const cmd = await runAgent({ message: "show me other hotels", prefs: s.prefs, itinerary: base });
check(cmd.action === "show_options" && cmd.kind === "hotel" && cmd.itinerary === base, "Chat 'show me other hotels' opens the list without changing the plan");

// 6. Re-check prices before booking.
console.log("\n# Price and availability re-check");
const { recheckPrices } = await import("../lib/recheck.js");
const bookMsg = await runAgent({ message: "Book it", prefs: s.prefs, itinerary: base });
check(bookMsg.action === "recheck" && !/booked\b(?! until)/i.test(bookMsg.reply.replace("before I book", "")), "'Book it' starts a re-check and doesn't claim a booking");
const same = recheckPrices(base, { force: "none" });
check(!same.changed && same.newTotal === base.total, "No change: same total");
const up = recheckPrices(base, { force: "price" });
console.log("  " + up.summary.replace(/\n/g, "\n  "));
check(up.changed && up.newTotal === up.itinerary.items.reduce((a, i) => a + i.cost, 0) && up.newTotal !== base.total, "Price change is flagged and the new total adds up");
const so = recheckPrices(base, { force: "soldout" });
console.log("  " + so.summary.replace(/\n/g, "\n  "));
check(so.changed && so.changes[0].soldOut && so.itinerary.items.filter((i) => i.type === "tour").length >= base.items.filter((i) => i.type === "tour").length - 1, "Sold-out tour is flagged and replaced or removed");
let hits = 0; for (let k = 0; k < 2000; k++) if (recheckPrices(base).changed) hits++;
check(hits > 300 && hits < 500, `Random change rate about 1 in 5 (${hits}/2000)`);
const booked = book(up.itinerary);
check(booked.total === up.newTotal && booked.items.every((i) => i.was === undefined), "Booking uses the accepted re-checked prices");

// 7. Modifications in My trips: quote first, change only after confirmation.
console.log("\n# Modifications");
const { answerRules } = await import("../lib/trips.js");
const { applyChange } = await import("../lib/modify.js");
const t0 = book(s.itinerary);
const live = (t) => t.items.filter((i) => i.status !== "Cancelled");
const ask1 = answerRules(t0, "change hotel dates");
check(ask1.choices?.length === 3 && !ask1.action, "'Change hotel dates' asks how, with choices");
const q1 = answerRules(t0, "Check out of the hotel a day earlier");
console.log("  " + q1.answer.replace(/\n/g, "\n  "));
check(q1.action?.type === "modify" && q1.action.delta < 0 && /Rules:/.test(q1.answer) && /confirm/.test(q1.answer), "Checkout earlier is quoted with a refund and the hotel rule");
const r1 = applyChange(t0, q1.action.kind, q1.action.params);
check(r1.trip.total === t0.total + q1.action.delta && live(r1.trip).find((i) => i.type === "hotel").nights === 4 && r1.trip.log.length === 2, "Hotel shortened, total and log updated");
const q2 = answerRules(t0, "Add a tour on day 3");
console.log("  " + q2.answer.replace(/\n/g, "\n  "));
check(q2.action?.kind === "add_tour" && q2.action.params.day === 2 && q2.action.delta > 0, "Tour on day 3 quoted with its price");
const r2 = applyChange(t0, "add_tour", q2.action.params);
const dayTours = (t, d) => live(t).filter((i) => i.type === "tour" && i.day === d);
check(r2.trip.items.length === t0.items.length + 1 && dayTours(r2.trip, 2).some((i) => i.refId === q2.action.params.tourId) && r2.trip.total === t0.total + q2.action.delta, "Tour added on day 3");
const q3 = answerRules(t0, "Move my flight a day later");
console.log("  " + q3.answer.replace(/\n/g, "\n  "));
check(q3.action?.kind === "flight_later" && q3.action.params.leg === "outbound" && /change fee/.test(q3.answer) && /Fare difference/.test(q3.answer), "Outbound move quoted with change fee and fare difference");
const r3 = applyChange(t0, "flight_later", q3.action.params);
const arrive = (t) => live(t).find((i) => i.type === "flight").detail.match(/lands (\d\d:\d\d)/)[1];
const clash = live(r3.trip).filter((i) => i.type === "tour").some((i) => (i.day === 0 && i.time < arrive(r3.trip)) || i.day < 0 || i.day > r3.trip.nights);
check(r3.trip.startDate > t0.startDate && r3.trip.nights === 4 && !clash && r3.trip.total === t0.total + q3.action.delta, "Outbound moved, trip one night shorter, no tour before landing");
const q4 = answerRules(t0, "Move my return flight a day later");
const r4 = applyChange(t0, "flight_later", q4.action.params);
check(q4.action.delta > 0 && r4.trip.nights === 6 && live(r4.trip).find((i) => i.type === "hotel").nights === 6 && live(r4.trip).filter((i) => i.type === "transfer").pop().day === 6, "Return moved: extra hotel night and later airport transfer");
const tampered = applyChange(t0, "add_tour", { tourId: "TO-USS", day: 2 });
check(!!tampered.error, "A tour from another destination is refused");

// 8. Vouchers: one page per booking, with the right reference, price and policy.
console.log("\n# Vouchers");
const { buildVoucher } = await import("../lib/voucher.js");
for (const item of t0.items.filter((i, k, a) => a.findIndex((x) => x.type === i.type) === k)) {
  const doc = await buildVoucher(t0, item);
  const pdf = doc.output();
  const amount = "INR " + item.cost.toLocaleString("en-IN");
  check(doc.getNumberOfPages() === 1 && pdf.includes(item.confirmation) && pdf.includes(amount) && pdf.startsWith("%PDF"), `${item.type} voucher: 1 page, ref ${item.confirmation}, ${amount}`);
}

// 9. Dashboard demo data: three trips, one of each status, priced by the planner.
console.log("\n# Dashboard demo data");
const { demoTrips } = await import("../lib/demo.js");
const demo = await demoTrips();
const st = (t) => t.shield?.status || "on_track";
demo.forEach((t) => console.log(`  ${t.id} ${t.traveller} ${t.origin} → ${t.destination} ${t.startDate} · ${st(t)} ${t.shield?.event || ""}`));
check(demo.length === 3 && ["at_risk", "fixed", "on_track"].every((s) => demo.some((t) => st(t) === s)), "3 demo trips: at risk, fixed and on track");
check(demo.every((t) => t.id && t.items.every((i) => i.confirmation)), "Demo trips are fully booked");
const pending = demo.find((t) => st(t) === "at_risk");
const resolved = await applyPlan(pending, pending.shield.pending, {}, { useModel: false });
check(resolved.trip.shield.status === "fixed" && !resolved.trip.shield.pending, "Approving the pending alert moves the trip to fixed");

// 10. Unsupported destination asks instead of silently switching.
console.log("\n# Unsupported destination");
const u = await converse(["4 nights in Paris from Delhi in May, 2 adults, ₹2L"]);
check(!u.itinerary && /Paris/.test(u.reply), "Paris is declined and the agent asks where to go");

console.log("\n# Budget changes");
const { parseText } = await import("../lib/parse.js");
for (const [text, want] of [["budget is 10lack", 1000000], ["2.5 lacs", 250000], ["₹3L", 300000], ["10 lakh", 1000000], ["1 crore budget", 10000000], ["budget 80k", 80000], ["budget of 4,50,000", 450000]])
  check(parseText(text).budget === want, `"${text}" reads as ₹${want.toLocaleString("en-IN")}`);
const b0 = await converse(["7 nights in Dubai in Feb, family of 4 from Mumbai, budget 3L"]);
const b1 = await runAgent({ message: "budget is 10lack", prefs: b0.prefs, itinerary: b0.itinerary, history: [] });
const nT = (x) => x.items.filter((i) => i.type === "tour").length;
check(b1.itinerary.budget === 1000000 && /Budget updated to ₹10,00,000/.test(b1.reply), "A new budget is taken and said back");
check(nT(b1.itinerary) > nT(b0.itinerary) && b1.itinerary.total <= 1000000, "A much bigger budget adds activities and still fits");
const b2 = await runAgent({ message: "budget 2.5 lakh", prefs: b1.prefs, itinerary: b1.itinerary, history: [] });
check(b2.itinerary.total <= 250000, "A lower budget trims the plan to fit");

console.log("\n# Short answers to follow-up questions");
for (const [text, a, c] of [["both adults", 2, 0], ["3 people", 3, undefined], ["three of us", 3, undefined], ["4 people with 2 kids", 2, 2], ["2 adults no kids", 2, 0], ["just me", 1, 0]])
  check(parseText(text).adults === a && parseText(text).children === c, `"${text}" reads as ${a} adult(s)${c !== undefined ? `, ${c} children` : ""}`);
const g0 = await converse(["Somewhere warm in March, budget 1L", "Let's do Goa", "from Pune", "4 nights"]);
const askedWho = g0.prefs._asked;
for (const ans of ["for 2", "both adults", "two"]) {
  const g1 = await runAgent({ message: ans, prefs: g0.prefs, itinerary: null, history: [] });
  check(g1.itinerary && g1.prefs.adults === 2 && g1.prefs.children === 0, `"${ans}" answers "how many people" (asked: ${askedWho}) and the plan is built`);
}
const n0 = await converse(["Goa in March from Pune, 2 adults, budget 1L"]);
const n1 = await runAgent({ message: "about five", prefs: n0.prefs, itinerary: null, history: [] });
check(n1.itinerary?.nights === 5, `"about five" answers "how many nights"`);

console.log("\n# Two plan options, written as points");
const o0 = await converse(["Goa long weekend from Pune, 3 nights in Mar, 2 adults, ₹60k"]);
const oc = o0.itinerary.choices || [];
check(oc.length === 2 && oc[0].hotelId !== oc[1].hotelId && oc.every((c) => c.total <= 60000), "Two options with different hotels, both within budget");
check(/^• Hotel: .+\(\d★\)/m.test(o0.reply) && /^• Day 1 /m.test(o0.reply) && /^• Total: /m.test(o0.reply) && /Option B · \w+/.test(o0.reply), "The plan is written as points, with the hotel's star rating");
const o1 = await runAgent({ message: "option B", prefs: o0.prefs, itinerary: o0.itinerary, history: [] });
check(o1.itinerary.chosen === "B" && o1.itinerary.total === oc[1].total && o1.itinerary.items.find((i) => i.type === "hotel").refId === oc[1].hotelId, "\"Option B\" shows exactly the plan and price offered");
const o2 = await runAgent({ message: "book option A", prefs: o1.prefs, itinerary: o1.itinerary, history: [] });
check(o2.action === "recheck" && o2.itinerary.total === oc[0].total, "\"Book option A\" switches back and starts the price re-check");
const cheapKey = [...oc].sort((x, y) => x.total - y.total)[0];
const o3 = await runAgent({ message: "lets book the cheaper one", prefs: o0.prefs, itinerary: o0.itinerary, history: [] });
check(o3.action === "recheck" && o3.itinerary.total === cheapKey.total, "\"Book the cheaper one\" books the cheaper option, not the one on screen");

console.log("\n# Trip Shield: long delays and a missed flight");
const { planEvent } = await import("../lib/shield.js");
const demoMod = await import("../lib/demo.js");
const dTrip = (await demoMod.demoTrips()).find((t) => t.destination === "Dubai");
const sTrip = { ...dTrip, shield: undefined, items: dTrip.items.map((i) => ({ ...i, status: i.type === "flight" ? "Confirmed" : i.status })) };
const long = planEvent(sTrip, { kind: "delay", delayMins: 900 });
const lf = long.impacts.find((i) => i.type === "flight");
check(lf && lf.options.some((o) => o.id === "keep") && lf.options.length > 1 && long.minCost === lf.options[0].cost, "A 15h delay offers staying put or an earlier flight, costed with ground fixes");
const day = planEvent(sTrip, { kind: "delay", delayMins: 1440 });
check(day.impacts.length > 0 && day.minCost <= day.worstCost, "A 24h delay is planned");
const ms = planEvent(sTrip, { kind: "missed" });
const mf = ms.impacts.find((i) => i.type === "flight");
check(mf && mf.options.every((o) => o.cost > 0) && ms.impacts.some((i) => i.type === "return"), "Missed flight: paid rebooking options and the return flight protected");
const msApplied = await applyPlan(sTrip, ms.event, {}, { useModel: false });
check(msApplied.trip.items.find((i) => i.type === "flight").status === "Rebooked" && /missed/.test(msApplied.travellerMsg) && msApplied.total === ms.minCost, "Missed flight fix applies at the minimum cost");

console.log("\n# Reading the traveller and sane limits");
const today = new Date("2026-12-17T12:00:00Z");
const pg = parseText("Goa from Pune 3 nights Dec 2 adults 60k", today);
check(pg.adults === 2 && pg.startDate === "2026-12-24", "\"Dec 2 adults\" is December and 2 adults, not 2 December");
check(parseText("Singapore 4 nights from Delhi, 2 adults 1 kid, May, 3L", today).startDate === "2027-05-12" && parseText("Dubai 10 lakh feb", today).startDate === "2027-02-12", "A bare month name is read as the travel month");
check(parseText("may I go to bali for 4 nights", today).startDate === undefined, "\"may I\" is not read as May");
check(parseText("Bali 3 nights from Kolkata for 2 in Jan", today).adults === 2 && parseText("trip for 5 nights", today).adults === undefined, "\"for 2\" is the party size, \"for 5 nights\" is not");
const big = await runAgent({ message: "Dubai from Delhi for 25 people, 4 nights, 10 lakh, in feb", prefs: {}, itinerary: null, history: [] });
check(!big.itinerary && big.prefs.adults === undefined && /up to 9 adults/.test(big.reply), "25 people is refused politely, not planned");
const zero = await runAgent({ message: "Dubai from Delhi 0 nights 2 adults 1 lakh in feb", prefs: {}, itinerary: null, history: [] });
check(!zero.itinerary && /1 to 30 nights/.test(zero.reply), "0 nights asks again instead of planning a 0-night trip");

{
  console.log("\n# Bug pass, 22 Dec 2026");
  const { buildItinerary } = await import("../lib/planner.js");
  const P = (m, prefs) => parseText(m, new Date("2026-12-22T10:00:00Z"), prefs);
  check(P("Goa 31 feb").startDate === undefined && P("Goa on 2020-01-01").startDate === undefined, "Impossible and past dates are ignored");
  check(P("jan 15th").startDate === "2027-01-15" && P("15 jan 2028").startDate === "2028-01-15" && P("12/02/2027").startDate === "2027-02-12" && P("tomorrow").startDate === "2026-12-23", "15th, explicit year, 12/02/2027 and tomorrow are read");
  check(P("a week in bali").nights === 7 && P("six nights").nights === 6 && P("leaving in a week").nights === undefined, "A week and number words count as nights");
  check(P("60k per person for 2 adults").budget === 120000 && P("60k per person", { adults: 2, children: 1 }).budget === 180000, "A per-person budget becomes the total");
  check(!P("budget 80000").interests && !P("great weather, no kids").interests, "Naming a budget doesn't ask for budget hotels; 'great weather' isn't food");
  const { parseChange } = await import("../lib/parse.js");
  check(!parseChange("don't book yet").book && parseChange("book it").book && !parseChange("plan a trip to bali").pick, "'Don't book yet' doesn't book, 'plan a trip' doesn't pick option A");
  const fresh = () => runAgent({ message: "Dubai from Mumbai, 5 nights in feb, 2 adults, 3 lakh", prefs: {}, itinerary: null, history: [] });
  const say = (s0, message) => runAgent({ message, prefs: s0.prefs, itinerary: s0.itinerary, history: [] });
  const hot = (s0) => s0.itinerary.items.find((i) => i.type === "hotel").refId;
  const has = (s0, id) => s0.itinerary.items.some((i) => i.refId === id);
  const f0 = await fresh();
  const f1 = await say(f0, "make it cheaper"), f2 = await say(f1, "add the dhow cruise");
  check(f1.itinerary.total < f0.itinerary.total && hot(f2) === hot(f1) && has(f2, "TO-DHW"), "After 'make it cheaper', adding a tour keeps the cheaper hotel");
  const g2 = await say(await say(f0, "skip the desert safari"), "add the desert safari");
  check(has(g2, "TO-SAF"), "A skipped tour can be added back");
  const h1 = await say(f0, "not yet, let me change something");
  check(h1.itinerary === f0.itinerary && h1.reply.length < 150, "'Not yet' keeps the plan and doesn't print it again");
  const bigIt = buildItinerary({ origin: "BOM", destination: "DXB", startDate: "2027-02-10", nights: 3, adults: 9, children: 4, budget: 3000000 });
  check(/^2 × /.test(bigIt.items.find((i) => i.type === "transfer").title) && bigIt.items.find((i) => i.type === "transfer").cost === 9200, "13 travellers get two vans, priced as two");
  const { answerRules, cancelItem } = await import("../lib/trips.js");
  const c0 = book(f0.itinerary, "T");
  check(answerRules(c0, "cancel my hotel").action?.itemConfirmation === c0.items.find((i) => i.type === "hotel").confirmation && /Check-in from/.test(answerRules(c0, "what time is check in").answer), "'Cancel my hotel' finds it; asking the check-in time isn't a date change");
  const noFl = cancelItem(c0, c0.items.find((i) => i.type === "flight").confirmation);
  check(!cancelItem({ ...c0, shield: { status: "at_risk" } }, c0.items.find((i) => i.type === "flight").confirmation).shield, "Cancelling the flight clears its waiting alert");
  const { planEvent } = await import("../lib/shield.js");
  check(!!planEvent(noFl, { kind: "delay", delayMins: 220 }).error && noFl.total < c0.total, "Trip Shield explains a trip with no flight instead of crashing; cancelling lowers the total");
}

console.log("\n# Submission pass, 24 Dec 2026");
{
  // A stand-in for the AI service, so these run the same with or without a key.
  const env = { key: process.env.NVIDIA_API_KEY, mode: process.env.DEMO_MODE }, realFetch = globalThis.fetch, realError = console.error;
  process.env.NVIDIA_API_KEY = "test"; delete process.env.DEMO_MODE; console.error = () => {};
  const asked = [];
  globalThis.fetch = async (_, o) => {
    const { model } = JSON.parse(o.body); asked.push(model);
    if (model === "retired-model") return new Response("gone", { status: 404 });
    return Response.json({ choices: [{ message: { content: JSON.stringify({ prefs: { origin: "DEL", destination: "DXB", adults: 2, budget: 200000 }, evidence: { destination: "somewhere warm" }, intent: "plan" }) } }] });
  };
  const { runAgent } = await import("../lib/agent.js");
  const warm = await runAgent({ message: "Somewhere warm in May for a couple from Delhi, budget ₹2L", model: "retired-model" });
  check(asked.length === 2 && warm.usedModel, "When the main model is gone, the next one answers");
  check(warm.action === "pick_destination" && !warm.prefs.destination, "'Somewhere warm' shows destination ideas even if the model guesses a place");
  globalThis.fetch = realFetch; console.error = realError;
  for (const [k, v] of [["NVIDIA_API_KEY", env.key], ["DEMO_MODE", env.mode]]) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  const { answer, backedByBooking } = await import("../lib/trips.js");
  const { buildItinerary } = await import("../lib/planner.js");
  const sg = book(buildItinerary({ origin: "MAA", destination: "SIN", startDate: "2027-05-12", nights: 4, adults: 2, children: 2, budget: 350000 }), "T");
  const rides = sg.items.filter((i) => i.type === "transfer").map((i) => i.time);
  const pick = await answer(sg, "What time is my pickup?"), back = await answer(sg, "When is my pickup back to the airport?");
  check(!pick.usedModel && rides.every((x) => pick.answer.includes(x)) && back.answer.includes(rides[1]) && !back.answer.includes(`${rides[0]} on`), "Pickup times always come from the booking");
  check(backedByBooking(`Pickup at ${rides[0]}.`, sg) && !backedByBooking("Pickup at 08:31.", sg) && !backedByBooking("Pickup at 8 am.", sg) && !backedByBooking("It cost ₹99.", sg), "An answer with a time or price that isn't in the booking is rejected");
  const { longDelayRule } = await import("../lib/shield.js");
  check(/DGCA/.test(longDelayRule({ from: "PNQ", to: "GOI" })) && !/DGCA/.test(longDelayRule({ from: "BOM", to: "DXB" })), "The DGCA long-delay rule is quoted for domestic flights only");
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
