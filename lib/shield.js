import { FLIGHTS, TRANSFERS, TOURS, HOTELS, CHILD_TOUR, CHILD_FLIGHT, ORIGINS } from "./data.js";
import { landsAt, vehiclesFor } from "./planner.js";
import { chat as llm, llmAvailable as llmOn } from "./llm.js";

// All times are absolute minutes from midnight at the start of day 1, so an arrival
// that slips past midnight (a cancellation rebooked onto tomorrow's flight) still works.
const toMins = (t) => { const [h, m] = t.replace("+1", "").split(":").map(Number); return h * 60 + m; };
const hhmm = (mins) => { const m = ((mins % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const fmt = (abs) => abs >= 1440 ? `day ${Math.floor(abs / 1440) + 1}, ${hhmm(abs)}` : hhmm(abs);
const absOf = (item) => item.day * 1440 + toMins(item.time);
const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const live = (trip) => trip.items.filter((i) => i.status !== "Cancelled");

// Landing to kerb (immigration, bags) and landing to ready for an activity.
const KERB_MINS = 45;
const READY_FOR_ACTIVITY_MINS = 120;
const RANK = { None: 0, "Supplier API": 1, "Template message": 2, "Ops desk": 3 };

// Lowest cost first; on a tie keep the trip whole, then land earliest, then the most automated channel.
const byMinCost = (a, b) => a.cost - b.cost || (b.keeps ? 1 : 0) - (a.keeps ? 1 : 0) || (a.arrAbs ?? 0) - (b.arrAbs ?? 0) || RANK[a.channel] - RANK[b.channel];

function finish(impacts) {
  for (const imp of impacts) { imp.options.sort(byMinCost); imp.chosen = imp.options[0].id; }
  return {
    impacts,
    minCost: impacts.reduce((s, i) => s + i.options[0].cost, 0),
    worstCost: impacts.reduce((s, i) => s + Math.max(...i.options.map((o) => o.cost)), 0),
  };
}

// Everything on the ground that a later arrival breaks: the pickup, hotel check-in and tours.
// `noticeMins` is how long before the original landing we learn about the disruption.
function groundImpacts(trip, oldArr, newArr, noticeMins) {
  const items = live(trip);
  const impacts = [];
  const pax = { adults: trip.adults, children: trip.children || 0 };
  const pickup = items.find((i) => i.type === "transfer" && i.day === 0);
  if (pickup) {
    const tr = TRANSFERS.find((t) => t.id === pickup.refId);
    const oldAbs = absOf(pickup);
    const newAbs = newArr + KERB_MINS;
    const cars = vehiclesFor(tr, pax.adults + pax.children);
    if (newAbs > oldAbs) {
      const options = [];
      if (tr.tracksFlights) {
        options.push({ id: "auto", label: "No action: supplier tracks flights", cost: 0, channel: "None", detail: `${tr.supplier} moves the pickup automatically.` });
      } else {
        const minsBefore = noticeMins + (oldAbs - oldArr);
        if (minsBefore >= tr.retimeNoticeMins) options.push({ id: "retime", label: `Retime pickup to ${fmt(newAbs)}`, cost: tr.retimeFee, channel: "Supplier API", detail: `Free with at least ${tr.retimeNoticeMins} min notice; we have ${minsBefore} min.` });
        const waitHrs = Math.ceil((newAbs - oldAbs) / 60);
        if (waitHrs <= 6) options.push({ id: "wait", label: `Ask driver to wait ${waitHrs}h`, cost: waitHrs * tr.waitFeePerHour * cars, channel: "Template message", detail: `₹${tr.waitFeePerHour}/h waiting charge${cars > 1 ? ` for each of ${cars} vehicles` : ""}.` });
        options.push({ id: "rebook", label: "Cancel and book a new car", cost: tr.price * cars, channel: "Supplier API", detail: "Original is non-refundable after dispatch." });
      }
      impacts.push({ itemId: pickup.confirmation || pickup.refId, ref: pickup.refId, type: "transfer", title: pickup.title, status: "Missed pickup", was: pickup.time, now: fmt(newAbs), nowAbs: newAbs, options });
    }
  }
  const hotel = items.find((i) => i.type === "hotel");
  if (hotel) {
    const h = HOTELS.find((x) => x.id === hotel.refId);
    const at = newArr + KERB_MINS + 60;
    const nextDay = at >= 1440 + 360; // after 6am the next day: the first night goes unused
    const late = at > toMins("21:00");
    if (late || at > toMins(hotel.time)) {
      impacts.push({ itemId: hotel.confirmation || h.id, ref: h.id, type: "hotel", title: hotel.title, status: nextDay ? "First night unused" : late ? "No-show risk" : "Late check-in", was: hotel.time, now: fmt(at), nowAbs: at,
        options: [{ id: "notify", label: "Tell hotel about late arrival", cost: 0, channel: "Template message", detail: nextDay ? "Room stays held for the arrival; the first night is prepaid and stays charged." : late ? "Room is prepaid; a note stops a no-show release." : "Free; keeps the room held." }] });
    }
  }
  const ready = newArr + READY_FOR_ACTIVITY_MINS;
  const tours = items.filter((i) => i.type === "tour").sort((a, b) => absOf(a) - absOf(b));
  const taken = new Set(tours.map((i) => i.day));
  for (const item of tours) {
    const startAbs = absOf(item);
    if (startAbs >= ready) continue;
    const t = TOURS.find((x) => x.id === item.refId);
    const hoursToStart = (noticeMins + (startAbs - oldArr)) / 60;
    const feeEach = hoursToStart >= t.freeChangeHoursBefore ? 0 : t.changeFee;
    const fee = Math.round(feeEach * pax.adults + feeEach * CHILD_TOUR * pax.children);
    const feeNote = feeEach ? `₹${feeEach}/person change fee (inside ${t.freeChangeHoursBefore}h window).` : `Free: more than ${t.freeChangeHoursBefore}h notice.`;
    const options = [];
    const slot = t.slots.find((s) => item.day * 1440 + toMins(s) >= ready);
    if (slot) options.push({ id: "slot", label: `Move to ${slot} slot the same day`, cost: fee, channel: "Supplier API", detail: feeNote, slot, day: item.day, keeps: true });
    const free = [...Array(trip.nights).keys()].slice(1).find((d) => !taken.has(d) && d * 1440 + toMins(t.slots[0]) >= ready);
    if (free !== undefined) { options.push({ id: "nextday", label: `Move to day ${free + 1}, ${t.slots[0]}`, cost: fee, channel: "Supplier API", detail: feeNote, day: free, slot: t.slots[0], keeps: true }); taken.add(free); }
    const refundPct = t.cancelRefundPct ?? 50;
    options.push({ id: "refund", label: `Cancel and claim ${refundPct}% refund`, cost: Math.round(item.cost * (100 - refundPct) / 100), channel: "Ops desk", detail: `${t.supplier} keeps ${100 - refundPct}% after the free window.` });
    impacts.push({ itemId: item.confirmation || t.id, ref: t.id, type: "tour", title: item.title, status: "Will be missed", was: item.day ? `day ${item.day + 1}, ${item.time}` : item.time, now: `ready ${fmt(ready)}`, options });
  }
  return impacts;
}

// ---------- Event 1: flight delay ----------
export const LONG_DELAY_MINS = 360;
// DGCA CAR Section 3, Series M, Part IV, para 3.4.2 covers domestic flights whose delay is announced over 24h ahead.
// Outside that, a free move is the airline's own policy, so the app says it is an assumption.
const DOMESTIC = new Set([...ORIGINS, "GOI"]);
export const longDelayRule = (f) => DOMESTIC.has(f.from) && DOMESTIC.has(f.to)
  ? "DGCA rules give domestic passengers another flight or a refund when a 6h+ delay is announced a day ahead; on shorter notice, confirm with the airline."
  : "This depends on the airline's own policy on international routes, so confirm before approving.";
const dur = (m) => `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;

export function planRepairs(trip, delayMins, noticeMins = 180, { flightChoice } = {}) {
  const flightItem = live(trip).find((i) => i.type === "flight");
  const flight = FLIGHTS.find((f) => f.id === flightItem.refId);
  const oldArr = flightItem.day * 1440 + toMins(flight.arr);
  const newArr = oldArr + delayMins;
  const headline = `${flight.flightNo} delayed ${dur(delayMins)}`;
  const deadline = `Approve before ${hhmm(oldArr - Math.max(0, noticeMins - 30))} so suppliers get notice`;
  const alts = delayMins >= LONG_DELAY_MINS
    ? rebookOptions(trip, flightItem, flight, { reason: "delay", before: newArr }) : [];
  if (!alts.length) {
    const res = finish(groundImpacts(trip, oldArr, newArr, noticeMins));
    return { event: { kind: "delay", delayMins }, headline, flight: { no: flight.flightNo, from: flight.from, to: flight.to, oldArr: flight.arr, newArr: fmt(newArr), delayMins }, ...res, deadline };
  }
  // Staying on the delayed flight is one option; each earlier flight is another, all costed with their ground fixes.
  const keep = { id: "keep", arrAbs: newArr, cost: 0, channel: "None", keeps: true, label: `Stay on ${flight.flightNo}, lands ${fmt(newArr)}`, detail: "No change to the ticket." };
  const options = withGround(trip, oldArr, [keep, ...alts], noticeMins);
  const chosen = options.find((o) => o.id === flightChoice) || options[0];
  const ground = finish(groundImpacts(trip, oldArr, chosen.arrAbs, noticeMins));
  const flightImpact = { itemId: flightItem.confirmation || flight.id, ref: flight.id, type: "flight", title: flightItem.title, status: `Delayed ${dur(delayMins)}`, was: flight.arr, now: fmt(chosen.arrAbs), options, chosen: chosen.id, replans: true };
  return {
    event: { kind: "delay", delayMins, flightChoice: chosen.id }, headline,
    flight: { no: flight.flightNo, from: flight.from, to: flight.to, oldArr: flight.arr, newArr: fmt(chosen.arrAbs), delayMins, switched: chosen.id !== "keep", newFlight: chosen.label },
    impacts: [flightImpact, ...ground.impacts],
    minCost: options[0].cost, worstCost: Math.max(...options.map((o) => o.seatCost + o.groundWorst)), flightOptionsIncludeGround: true, deadline,
  };
}

// Adds the knock-on ground fixes to each flight option, so the minimum-cost rule covers the whole plan.
function withGround(trip, oldArr, options, noticeMins) {
  for (const o of options) {
    const ground = finish(groundImpacts(trip, oldArr, o.arrAbs, noticeMins));
    o.seatCost = o.cost;
    o.groundCost = ground.minCost;
    o.groundWorst = ground.worstCost;
    o.cost = o.seatCost + o.groundCost;
    o.detail += ` Ground fixes at minimum cost: ${o.groundCost ? inr(o.groundCost) : "none needed or free"}.`;
  }
  return options.sort(byMinCost);
}

// ---------- Event 2: flight cancelled ----------
// Each rebooking option is costed together with the ground fixes it causes, so the
// minimum-cost rule applies to the whole plan, not just the seat.
function rebookOptions(trip, flightItem, flight, { reason = "cancel", before = Infinity } = {}) {
  const pax = { adults: trip.adults, children: trip.children || 0 };
  const leg = (f) => Math.round((f.price * pax.adults + f.price * CHILD_FLIGHT * pax.children) / 2);
  const people = pax.adults + pax.children;
  const route = FLIGHTS.filter((f) => f.from === flight.from && f.to === flight.to);
  const opts = [];
  for (const f of route) {
    for (const dayShift of [0, 1]) {
      if (f.id === flight.id && dayShift === 0) continue;
      if (reason === "missed" && dayShift === 0 && toMins(f.dep) <= toMins(flight.dep) + 90) continue; // too soon to make it
      if (dayShift === 0 && toMins(f.dep) <= toMins(flight.dep)) continue; // already left
      if (dayShift === 1 && f.airline !== flight.airline) continue; // tomorrow: the airline's own protected rebooking only
      const sameAirline = f.airline === flight.airline;
      const arrAbs = (flightItem.day + dayShift) * 1440 + toMins(f.arr) + (f.arr.includes("+1") ? 1440 : 0);
      if (arrAbs >= before) continue; // a long delay only needs flights that land sooner
      const when = `${dayShift ? " tomorrow" : " today"}, lands ${fmt(arrAbs)}`;
      let o;
      if (reason === "missed") {
        // A no-show is the traveller's side: the airline's change fee plus any fare difference, or a new ticket elsewhere.
        o = sameAirline
          ? { label: `Move to ${f.airline} ${f.flightNo}${when}`, cost: flight.changeFee * people + Math.max(0, leg(f) - leg(flight)), channel: "Supplier API",
              detail: `No-show change: ${inr(flight.changeFee)}/person fee${leg(f) > leg(flight) ? ` plus ${inr(leg(f) - leg(flight))} fare difference` : ""}.` }
          : { label: `Buy a seat on ${f.airline} ${f.flightNo}${when}`, cost: leg(f), channel: "Ops desk",
              detail: `New one-way at ${inr(leg(f))}; the missed ${flight.airline} leg is not refunded after a no-show.` };
      } else {
        const why = reason === "delay" ? `Moving to another ${flight.airline} flight after a delay this long is treated as free. ${longDelayRule(flight)}` : `${flight.airline} cancelled, so rebooking on its own flight is free under passenger protection.`;
        o = sameAirline
          ? { label: `Rebook on ${f.airline} ${f.flightNo}${when}`, cost: 0, channel: "Supplier API", detail: why }
          : { label: `Buy a seat on ${f.airline} ${f.flightNo}${when}`, cost: Math.max(0, leg(f) - leg(flight)), channel: "Ops desk",
              detail: `New one-way on ${f.airline}; ${reason === "delay" ? `assumes ${flight.airline} refunds` : `${flight.airline} refunds`} the unused leg in full (${inr(leg(flight))}). Cost is the fare difference.` };
      }
      opts.push({ id: `${f.id}@${dayShift}`, flightId: f.id, dayShift, arrAbs, keeps: true, ...o });
    }
  }
  return opts;
}

export function planCancellation(trip, { flightChoice, noticeMins = 180 } = {}) {
  const flightItem = live(trip).find((i) => i.type === "flight");
  const flight = FLIGHTS.find((f) => f.id === flightItem.refId);
  const oldArr = flightItem.day * 1440 + toMins(flight.arr);
  const options = rebookOptions(trip, flightItem, flight);
  if (!options.length) return { error: "No other flight on this route today or tomorrow. Send to the ops desk." };
  withGround(trip, oldArr, options, noticeMins);
  const chosen = options.find((o) => o.id === flightChoice) || options[0];
  const ground = finish(groundImpacts(trip, oldArr, chosen.arrAbs, noticeMins));
  const flightImpact = { itemId: flightItem.confirmation || flight.id, ref: flight.id, type: "flight", title: flightItem.title, status: "Cancelled by airline", was: flight.arr, now: fmt(chosen.arrAbs), options, chosen: chosen.id, replans: true };
  return {
    event: { kind: "cancel", flightChoice: chosen.id },
    headline: `${flight.flightNo} cancelled by ${flight.airline}`,
    flight: { no: flight.flightNo, from: flight.from, to: flight.to, oldArr: flight.arr, newArr: fmt(chosen.arrAbs), cancelled: true, newFlight: chosen.label },
    impacts: [flightImpact, ...ground.impacts],
    // A flight option's cost already includes the ground fixes it causes.
    minCost: options[0].cost,
    worstCost: Math.max(...options.map((o) => o.seatCost + o.groundWorst)),
    flightOptionsIncludeGround: true,
    deadline: "Approve now: seats on the next flight go fast",
  };
}

// ---------- Event 4: the traveller missed the flight ----------
export function planMissed(trip, { flightChoice } = {}) {
  const flightItem = live(trip).find((i) => i.type === "flight");
  const flight = FLIGHTS.find((f) => f.id === flightItem.refId);
  const oldArr = flightItem.day * 1440 + toMins(flight.arr);
  // We learn about a no-show at departure, so suppliers on the ground get the flight time as notice.
  const noticeMins = (toMins(flight.arr) - toMins(flight.dep) + 1440) % 1440;
  const options = rebookOptions(trip, flightItem, flight, { reason: "missed" });
  if (!options.length) return { error: "No other flight on this route today or tomorrow. Send to the ops desk." };
  withGround(trip, oldArr, options, noticeMins);
  const chosen = options.find((o) => o.id === flightChoice) || options[0];
  const ground = finish(groundImpacts(trip, oldArr, chosen.arrAbs, noticeMins));
  const flightImpact = { itemId: flightItem.confirmation || flight.id, ref: flight.id, type: "flight", title: flightItem.title, status: "Missed by traveller", was: flight.arr, now: fmt(chosen.arrAbs), options, chosen: chosen.id, replans: true };
  // Many airlines can cancel the rest of a booking after a no-show, so the return is protected.
  const ret = { itemId: `${flightItem.confirmation || flight.id}-RET`, ref: flight.id, type: "return", title: `Return ${flight.returnNo}, day ${trip.nights + 1}`, status: "Auto-cancel risk", was: "booked", now: "at risk",
    options: [{ id: "protect", label: "Tell the airline to keep the return", cost: 0, channel: "Supplier API", detail: `Airlines can cancel the return after a no-show, so ${flight.airline} is told to keep it.` }] };
  const res = finish([ret]);
  return {
    event: { kind: "missed", flightChoice: chosen.id },
    headline: `${trip.traveller} missed ${flight.flightNo}`,
    flight: { no: flight.flightNo, from: flight.from, to: flight.to, oldArr: flight.arr, newArr: fmt(chosen.arrAbs), missed: true, newFlight: chosen.label },
    impacts: [flightImpact, ...res.impacts, ...ground.impacts],
    minCost: options[0].cost, worstCost: Math.max(...options.map((o) => o.seatCost + o.groundWorst)), flightOptionsIncludeGround: true,
    deadline: "Approve now: the next flight's seats and the return booking are at stake",
  };
}

// ---------- Event 3: tour cancelled by the supplier ----------
export function planTourCancel(trip, { tourConf } = {}) {
  const items = live(trip);
  const item = items.find((i) => i.type === "tour" && (i.confirmation === tourConf || i.refId === tourConf)) || items.find((i) => i.type === "tour" && i.day > 0) || items.find((i) => i.type === "tour");
  if (!item) return { error: "This trip has no tours." };
  const t = TOURS.find((x) => x.id === item.refId);
  const pax = { adults: trip.adults, children: trip.children || 0 };
  const booked = items.filter((i) => i.type === "tour").map((i) => i.refId);
  const sameDay = items.filter((i) => i.type === "tour" && i.day === item.day && i !== item);
  // On arrival day a replacement must start at least 2h after landing.
  const fl = items.find((i) => i.type === "flight");
  const landed = fl ? landsAt(fl) : 0;
  const fits = (s) => item.day * 1440 + toMins(s) >= landed + READY_FOR_ACTIVITY_MINS && sameDay.every((d) => Math.abs(toMins(d.time) - toMins(s)) >= 240);
  const similar = TOURS.filter((x) => x.city === t.city && !booked.includes(x.id))
    .map((x) => ({ x, shared: x.tags.filter((g) => t.tags.includes(g)).length, slot: x.slots.find(fits) }))
    .filter((c) => c.slot && c.shared > 0).sort((a, b) => b.shared - a.shared).slice(0, 2);
  const options = similar.map(({ x, slot, shared }) => {
    const cost = Math.round(x.price * pax.adults + x.price * CHILD_TOUR * pax.children);
    const diff = cost - item.cost;
    return { id: `swap:${x.id}`, tourId: x.id, slot, label: `Swap to ${x.name} at ${slot}, same day`, cost: Math.max(0, diff), channel: "Supplier API", keeps: true,
      detail: `${shared} interest${shared > 1 ? "s" : ""} in common. ${diff > 0 ? `Costs ${inr(diff)} more than the cancelled tour.` : diff < 0 ? `${inr(-diff)} cheaper; the difference is refunded.` : "Same price."} ${t.supplier} refunds the cancelled tour in full.` };
  });
  options.push({ id: "refund", label: `Full refund of ${inr(item.cost)}`, cost: 0, channel: "Supplier API", detail: `${t.supplier} cancelled, so 100% comes back. The traveller loses the activity.` });
  const res = finish([{ itemId: item.confirmation || t.id, ref: t.id, type: "tour", title: item.title, status: "Cancelled by supplier", was: `day ${item.day + 1}, ${item.time}`, now: "cancelled", options }]);
  return { event: { kind: "tour", tourConf: item.confirmation || t.id }, headline: `${t.supplier} cancelled ${t.name}`, tour: { title: item.title, day: item.day + 1, time: item.time }, ...res, deadline: "Approve so the traveller hears from us before the supplier's notice" };
}

export function planEvent(trip, event = {}) {
  if (event.kind !== "tour" && !live(trip).some((i) => i.type === "flight")) return { error: "The flight on this trip is cancelled, so there's no flight to watch." };
  if (event.kind === "cancel") return planCancellation(trip, event);
  if (event.kind === "tour") return planTourCancel(trip, event);
  if (event.kind === "missed") return planMissed(trip, event);
  return planRepairs(trip, Math.max(15, Math.min(2160, +event.delayMins || 220)), 180, event);
}

// ---------- Applying approved fixes ----------
// The plan is rebuilt on the server from the trip and the event, so costs can't be altered by the client.
export async function applyPlan(trip, event, choices = {}, { useModel = true } = {}) {
  const plan = planEvent(trip, { ...event, flightChoice: choices.__flight || event.flightChoice });
  if (plan.error) return { error: plan.error };
  const now = new Date().toISOString();
  const steps = [];
  const returnLeg = trip.items.find((i) => i.type === "flight" && i.status !== "Cancelled")?.detail.match(/Return [^.]* at \d\d:\d\d/)?.[0];
  const items = trip.items.map((i) => ({ ...i }));
  const find = (imp) => items.find((i) => i.status !== "Cancelled" && (i.confirmation === imp.itemId || i.refId === imp.ref) && i.type === imp.type);
  const fl = items.find((i) => i.type === "flight" && i.status !== "Cancelled");
  if (plan.event.kind === "delay") { fl.detail = `${fl.detail} DELAYED ${plan.flight.delayMins} min: now lands ${plan.flight.newArr}.`; fl.status = "Delayed"; }

  for (const imp of plan.impacts) {
    const opt = imp.options.find((o) => o.id === (choices[imp.itemId] || imp.chosen)) || imp.options.find((o) => o.id === imp.chosen);
    const it = find(imp);
    const setAbs = (abs) => { it.day = Math.floor(abs / 1440); it.time = hhmm(abs); it.date = addDays(trip.startDate, it.day); };
    if (imp.type === "return") {
      fl.detail = `${fl.detail} Return kept active after the no-show.`;
      steps.push({ item: imp.title, action: opt.label, channel: opt.channel, cost: 0, state: "Confirmed by airline" });
      continue;
    }
    if (imp.type === "flight" && opt.id === "keep") {
      steps.push({ item: imp.title, action: opt.label, channel: "None", cost: 0, state: "No change needed" });
      continue;
    }
    if (imp.type === "flight") {
      const f = FLIGHTS.find((x) => x.id === opt.flightId);
      it.refId = f.id; it.flightNo = f.flightNo; it.title = `${f.airline} ${f.flightNo} ${f.from} → ${f.to}`;
      it.day = opt.dayShift; it.date = addDays(trip.startDate, opt.dayShift); it.time = f.dep;
      const why = plan.event.kind === "missed" ? "missed" : plan.event.kind === "delay" ? `delayed ${dur(plan.flight.delayMins)}` : "cancelled";
      it.detail = `Rebooked after ${plan.flight.no} was ${why}. Departs ${f.dep}, lands ${f.arr}${f.via ? ` (1 stop via ${f.via})` : ""}. ${returnLeg ? `${returnLeg} (unchanged)` : "Return flight unchanged"}.`;
      it.cost += opt.seatCost; it.status = "Rebooked"; it.confirmation = (it.confirmation || "FL") + "-R";
      steps.push({ item: imp.title, action: opt.label, channel: opt.channel, cost: opt.seatCost, state: opt.channel === "Supplier API" ? "Confirmed by airline" : "Sent to ops desk" });
      continue;
    }
    if (opt.id === "retime" || opt.id === "auto") { setAbs(imp.nowAbs); it.detail = `Pickup moved to ${imp.now} for ${plan.flight.no}.`; it.status = "Changed"; }
    if (opt.id === "wait") { it.detail = `Driver waiting until ${imp.now}.`; it.status = "Changed"; }
    if (opt.id === "rebook") { setAbs(imp.nowAbs); it.confirmation = it.confirmation + "-R"; it.cost += opt.cost; it.status = "Rebooked"; }
    if (opt.id === "notify") { it.detail = `${it.detail} Late arrival noted (${imp.now}).`; it.status = "Hotel informed"; }
    if (opt.id === "slot") { it.time = opt.slot; it.status = "Changed"; }
    if (opt.id === "nextday") { it.day = opt.day; it.time = opt.slot; it.date = addDays(trip.startDate, opt.day); it.status = "Moved"; }
    if (opt.id === "refund") { it.status = "Cancelled"; }
    if (opt.id.startsWith("swap:")) {
      const x = TOURS.find((t) => t.id === opt.tourId);
      const cost = Math.round(x.price * trip.adults + x.price * CHILD_TOUR * (trip.children || 0));
      it.status = "Cancelled";
      items.push({ type: "tour", refId: x.id, day: it.day, date: it.date, time: opt.slot, title: x.name, detail: `${x.duration}, starts ${opt.slot}. ${x.supplier}. Replaces ${it.title} (cancelled by supplier).`, cost, supplier: x.supplier, status: "Swapped", confirmation: "TO-" + Math.random().toString(36).slice(2, 8).toUpperCase() });
    }
    const confirms = opt.channel === "Supplier API" || opt.channel === "None";
    steps.push({ item: imp.title, action: opt.label, channel: opt.channel, cost: opt.cost, state: confirms ? "Confirmed by supplier" : opt.channel === "Ops desk" ? "Sent to ops desk" : "Message sent, awaiting reply" });
  }
  items.sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const total = steps.reduce((s, x) => s + x.cost, 0);

  const what = plan.event.kind === "delay" ? (plan.flight.switched ? `your flight ${plan.flight.no} was delayed ${dur(plan.flight.delayMins)}` : `your flight ${plan.flight.no} now lands at ${plan.flight.newArr}`)
    : plan.event.kind === "cancel" ? `${plan.flight.no} was cancelled by the airline`
    : plan.event.kind === "missed" ? `you missed ${plan.flight.no}`
    : `${plan.tour.title} on day ${plan.tour.day} was cancelled by the operator`;
  const PAST = [[/^Rebook on /, "rebooked you on "], [/^Buy a seat on /, "booked you a seat on "], [/^Retime pickup to /, "moved your pickup to "], [/^Move to (?=\S+ \S+ \S+ (today|tomorrow))/, "moved you to "], [/^Stay on /, "kept you on "], [/^Tell the airline to keep the return/, "kept your return flight active"], [/^Ask driver to wait /, "asked the driver to wait "],
    [/^Cancel and book a new car/, "booked a new car"], [/^Tell hotel about late arrival/, "told the hotel you'll arrive late"], [/^Swap to /, "swapped it for "],
    [/^Full refund of /, "arranged a full refund of "], [/^No action: supplier tracks flights/, "your transfer is tracking the flight"]];
  const past = (s) => {
    const name = s.item.split(",")[0];
    if (/^Move to (?!\S+ \S+ \S+ (today|tomorrow))/.test(s.action)) return `moved your ${name} to ${s.action.slice(8)}`;
    if (/^Cancel and claim /.test(s.action)) return `cancelled your ${name} and claimed a ${s.action.slice(17)}`;
    const hit = PAST.find(([re]) => re.test(s.action)); return `${hit ? s.action.replace(hit[0], hit[1]) : s.action.toLowerCase()} (${s.item.split(",")[0]})`; };
  let travellerMsg = `Hi ${trip.traveller}, ${what}. We've already sorted it: ${steps.map(past).join("; ")}. Nothing for you to do. Safe travels! TripPilot by TBO`;
  if (useModel && llmOn()) {
    try {
      travellerMsg = await llm([{ role: "system", content: "Write a calm WhatsApp message (max 70 words) to the traveller about a travel disruption and what has already been fixed. Greet them by the name given. Sign off as TripPilot by TBO. Never use placeholders in square brackets. Name each fixed booking. Mention the extra cost only if it is above zero, and say the agent will confirm who pays it. Use only the facts given; never invent times, prices or flight numbers. Plain text, at most one emoji at the end." },
        { role: "user", content: JSON.stringify({ name: trip.traveller, event: plan.headline, detail: what, fixes: steps.map((s) => `${s.item}: ${s.action}`), extraCost: total }) }], { maxTokens: 170, temperature: 0.5 });
    } catch {}
  }
  const log = [...trip.log, { at: now, text: `Trip Shield: ${plan.headline}. ${steps.length} fix${steps.length === 1 ? "" : "es"} approved by agent, extra cost ${inr(total)}.` }];
  const shield = { status: "fixed", event: plan.headline, at: now, extraCost: total };
  return { trip: { ...trip, items, log, shield }, steps, travellerMsg, total, plan };
}
