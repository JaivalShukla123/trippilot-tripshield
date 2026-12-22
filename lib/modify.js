// Changes to a booked trip: hotel dates, adding a tour, moving a flight by a day.
// Each change is quoted from code and data first (fees, fare difference, refunds, supplier rules),
// shown to the traveller, and only applied after they confirm. applyChange re-quotes from the trip,
// so the client can't send back different numbers.
import { FLIGHTS, HOTELS, TOURS, CITIES, CHILD_TOUR } from "./data.js";
import { priceItem, landsAt } from "./planner.js";

const inr = (n) => "₹" + Math.round(Math.abs(n)).toLocaleString("en-IN");
const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + inr(n);
const round10 = (n) => Math.round(n / 10) * 10;
const toMins = (t) => { const [h, m] = t.replace("+1", "").split(":").map(Number); return h * 60 + m; };
const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Hours from now to a local time at the destination.
export const hoursUntil = (date, time = "12:00", city) => (Date.parse(`${date}T${time}:00${CITIES[city]?.tz || "Z"}`) - Date.now()) / 3600000;
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const live = (trip) => trip.items.filter((i) => i.status !== "Cancelled");
const ref = (p) => p + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();

// Simulated supplier data, deterministic so a quote and its confirmation always agree.
const fareFactor = (flightId, date) => 1 + ((hash(flightId + date) % 11) - 3) / 100; // -3% to +7% by date
const soldOut = (id, date) => hash(id + date) % 12 === 0;

export function hotelFreeHours(cancel) {
  if (/non-refundable/i.test(cancel)) return null;
  const d = cancel.match(/(\d+)\s*days?/); if (d) return +d[1] * 24;
  const h = cancel.match(/(\d+)\s*h/); return h ? +h[1] : 24;
}

// Refund for giving back one hotel night, under the hotel's own cancellation rule.
function nightRefund(hotelItem, h, nightDate, perNight) {
  const free = hotelFreeHours(h.cancel);
  if (free === null) return { refund: 0, rule: `${h.name}: non-refundable, so the night isn't refunded.` };
  if (hoursUntil(nightDate, h.checkIn, h.city) >= free) return { refund: perNight, rule: `${h.name}: ${h.cancel.toLowerCase()}, so the night is refunded in full.` };
  return { refund: 0, rule: `${h.name}: inside the free cancellation window (${free}h), so the night isn't refunded.` };
}

function tourChangeFee(item, t, pax) {
  const free = hoursUntil(item.date, item.time, t.city) >= t.freeChangeHoursBefore;
  const fee = free ? 0 : Math.round(t.changeFee * pax.adults + t.changeFee * CHILD_TOUR * pax.children);
  return { fee, rule: `${t.supplier}: free date change up to ${t.freeChangeHoursBefore}h before${t.changeFee ? `, then ₹${t.changeFee}/person` : ""}.` };
}

function hotelDetail(h, nights, rooms) { return `${nights} night${nights > 1 ? "s" : ""}, ${rooms} room${rooms > 1 ? "s" : ""}. ${h.cancel}.`; }

// ---------- Understanding the request ----------
export function detectChange(text) {
  const t = text.toLowerCase();
  if (/\b(cancel|refund)\b/.test(t)) return null;
  const dayM = t.match(/\bday\s*(\d+)/);
  if (/\b(add|book|include|squeeze in)\b/.test(t) && /\b(tour|activity|trip|excursion|day\s*\d|cruise|class|safari|pass|walk|trek)\b/.test(t))
    return { kind: "add_tour", day: dayM ? +dayM[1] - 1 : null, text: t };
  if (/\bflight\b|\bfly\b/.test(t) && /\b(later|next day|postpone|push|move|shift|day after)\b/.test(t))
    return { kind: "flight_later", leg: /\b(return|back|home|way back|outbound flight back)\b/.test(t) ? "return" : "outbound" };
  if (/\b(extend|extra night|one more night|stay longer|add a night)\b/.test(t)) return { kind: "flight_later", leg: "return" };
  // "What time is check-in?" is a question, not a change.
  if (/\bhotel\b|check.?in|check.?out|\bstay\b/.test(t) && /\b(dates?|later|earlier|change|shorten)\b/.test(t)) {
    if (/check.?in.*later|arrive later|later check.?in/.test(t)) return { kind: "hotel_checkin_later" };
    if (/check.?out.*earlier|leave earlier|earlier check.?out|shorten/.test(t)) return { kind: "hotel_checkout_earlier" };
    return { kind: "hotel_dates_ask" };
  }
  return null;
}

// ---------- Quotes ----------
export function quoteChange(trip, req) {
  const pax = { adults: trip.adults, children: trip.children || 0 };
  const items = live(trip);
  const hotelItem = items.find((i) => i.type === "hotel");
  const h = hotelItem && HOTELS.find((x) => x.id === hotelItem.refId);
  const hotelNights = hotelItem ? (hotelItem.nights || trip.nights) : 0;
  const perNight = h ? h.price * (trip.rooms || 1) : 0;

  if (req.kind === "hotel_dates_ask") {
    return { ask: true, answer: "How should the hotel dates change? I can check you in a day later or check you out a day earlier (one night back under the hotel's rule), or add a night by moving your return flight a day later.",
      choices: ["Check in to the hotel a day later", "Check out of the hotel a day earlier", "Move my return flight a day later"] };
  }

  if (req.kind === "hotel_checkin_later" || req.kind === "hotel_checkout_earlier") {
    if (!hotelItem) return { error: "There's no hotel on this trip." };
    if (hotelNights < 2) return { error: "The hotel stay is only one night, so it can't be shortened. Cancel it instead if you don't need it." };
    const later = req.kind === "hotel_checkin_later";
    const nightDate = later ? hotelItem.date : addDays(hotelItem.date, hotelNights - 1);
    const { refund, rule } = nightRefund(hotelItem, h, nightDate, perNight);
    const delta = -refund;
    return {
      kind: req.kind, params: {}, delta,
      title: later ? `Check in to ${h.name} on ${addDays(hotelItem.date, 1)} instead of ${hotelItem.date}` : `Check out of ${h.name} on ${addDays(hotelItem.date, hotelNights - 1)} instead of ${addDays(hotelItem.date, hotelNights)}`,
      lines: [{ label: `One night less (${hotelNights} → ${hotelNights - 1})`, amount: delta }],
      rules: [rule, later ? "You'll need somewhere else for the first night; your flight and transfers don't change." : "You'll need somewhere else for the last night; your flight and transfers don't change."],
    };
  }

  if (req.kind === "add_tour") {
    const dest = trip.destinationCode;
    const booked = items.filter((i) => i.type === "tour").map((i) => i.refId);
    const pool = TOURS.filter((t) => t.city === dest && !booked.includes(t.id));
    if (!pool.length) return { error: "Every tour we sell there is already on this trip." };
    const named = req.tourId ? pool.filter((t) => t.id === req.tourId)
      : pool.filter((t) => t.name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 4).some((w) => (req.text || "").includes(w)));
    const lastDay = trip.nights; // departure day
    if (req.day === null || req.day === undefined) return { ask: true, answer: `Which day? Your trip runs day 1 to day ${lastDay + 1}. For example "add ${pool[0].name.split(/,| with/)[0]} on day 3".` };
    if (req.day < 0 || req.day > lastDay) return { error: `Your trip runs day 1 to day ${lastDay + 1}, so there's no day ${req.day + 1}.` };
    const date = addDays(trip.startDate, req.day);
    const flight = items.find((i) => i.type === "flight");
    const arr = flight ? landsAt(flight) : 0;
    const dayTours = items.filter((i) => i.type === "tour" && i.day === req.day);
    // A slot works if it's after arrival on day 1, before the airport run on the last day, and 4h clear of other tours that day.
    const slotOk = (s) => {
      const m = toMins(s);
      if (req.day * 1440 + m < arr + 180) return false;
      const out = items.find((i) => i.type === "transfer" && i.day === lastDay && req.day === lastDay);
      if (out && m > toMins(out.time) - 300) return false;
      return dayTours.every((d) => Math.abs(toMins(d.time) - m) >= 240);
    };
    const candidates = (named.length ? named : pool).map((t) => ({ t, slot: t.slots.find(slotOk) })).filter((c) => c.slot && !soldOut(c.t.id, date));
    if (!candidates.length) {
      const why = named.length && soldOut(named[0].id, date) ? `${named[0].name} is sold out on ${date}.` : `Nothing fits on day ${req.day + 1}${dayTours.length ? ` alongside ${dayTours[0].title}` : ""}.`;
      return { error: `${why} Try another day.` };
    }
    const { t, slot } = candidates[0];
    const cost = Math.round(t.price * pax.adults + t.price * CHILD_TOUR * pax.children);
    return {
      kind: "add_tour", params: { tourId: t.id, day: req.day, slot }, delta: cost,
      title: `Add ${t.name} on day ${req.day + 1} (${date}) at ${slot}`,
      lines: [{ label: `${t.name}, ${pax.adults + pax.children} traveller${pax.adults + pax.children > 1 ? "s" : ""}`, amount: cost }],
      rules: [`${t.supplier}: free cancellation up to ${t.freeCancelHoursBefore}h before, then ${t.cancelRefundPct}% back. Free date change up to ${t.freeChangeHoursBefore}h before${t.changeFee ? `, then ₹${t.changeFee}/person` : ""}.`, "Availability confirmed with the supplier just now."],
    };
  }

  if (req.kind === "flight_later") {
    const fItem = items.find((i) => i.type === "flight");
    if (!fItem) return { error: "There's no flight on this trip." };
    const f = FLIGHTS.find((x) => x.id === fItem.refId);
    const nPax = pax.adults + pax.children;
    const changeFee = f.changeFee * nPax;
    const legBase = priceItem(fItem, trip) / 2; // one leg of a return fare
    const lines = [];
    const rules = [`${f.airline}: ${f.refundable ? "flexible fare" : "saver fare"}, date change ${f.changeFee ? `₹${f.changeFee.toLocaleString("en-IN")}/person` : "free"} plus any fare difference.`];

    if (req.leg === "return") {
      const oldDate = addDays(trip.startDate, trip.nights);
      const newDate = addDays(oldDate, 1);
      const fareDiff = round10(legBase * (fareFactor(f.id, newDate) - fareFactor(f.id, oldDate)));
      lines.push({ label: `${f.returnNo} moved to ${newDate}: change fee`, amount: changeFee }, { label: "Fare difference for the new date", amount: fareDiff });
      if (hotelItem) {
        const extraNightDate = addDays(hotelItem.date, hotelNights);
        if (soldOut(h.id, extraNightDate)) return { error: `${h.name} is full on ${extraNightDate}, so I can't extend the stay. I can look at moving you to another hotel for that night through the ops desk.` };
        lines.push({ label: `Extra night at ${h.name} (${extraNightDate})`, amount: perNight });
        rules.push(`${h.name}: room available for the extra night at ${inr(perNight)}. ${h.cancel}.`);
      }
      rules.push(`You get an extra full day; the airport transfer moves to ${newDate}.`);
      const delta = lines.reduce((s, l) => s + l.amount, 0);
      return { kind: "flight_later", params: { leg: "return" }, delta, lines, rules, title: `Fly home on ${newDate} instead of ${oldDate} (${f.returnNo})` };
    }

    // Outbound a day later: the trip starts a day later and loses its first hotel night.
    if (trip.nights < 2) return { error: "The trip is only one night, so the outbound flight can't move a day later without moving the return too." };
    const oldDate = trip.startDate;
    const newDate = addDays(oldDate, 1);
    const fareDiff = round10(legBase * (fareFactor(f.id, newDate) - fareFactor(f.id, oldDate)));
    lines.push({ label: `${f.flightNo} moved to ${newDate}: change fee`, amount: changeFee }, { label: "Fare difference for the new date", amount: fareDiff });
    if (hotelItem) {
      const { refund, rule } = nightRefund(hotelItem, h, hotelItem.date, perNight);
      lines.push({ label: `First hotel night (${hotelItem.date}) given back`, amount: -refund });
      rules.push(rule);
    }
    const plan = relocateTours(trip, items, newDate, toMins(f.arr), pax);
    for (const m of plan.moves) { lines.push({ label: m.label, amount: m.amount }); if (m.rule) rules.push(m.rule); }
    rules.push(`Airport pickup moves to ${newDate}.`);
    const delta = lines.reduce((s, l) => s + l.amount, 0);
    return { kind: "flight_later", params: { leg: "outbound" }, delta, lines, rules, title: `Fly out on ${newDate} instead of ${oldDate} (${f.flightNo})` };
  }
  return { error: "I didn't catch the change." };
}

// When the outbound flight moves a day later, tours before the new arrival (or too soon after it) move to free days.
function relocateTours(trip, items, newStart, arrMins, pax) {
  const newNights = trip.nights - 1;
  const tours = items.filter((i) => i.type === "tour").sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const used = new Set();
  const placed = [];
  const moves = [];
  for (const it of tours) {
    const newDay = it.day - 1; // same calendar date, one day earlier in the new trip
    if (newDay >= 1 || (newDay === 0 && toMins(it.time) >= arrMins + 180)) { used.add(newDay); placed.push({ conf: it.confirmation, day: newDay, date: it.date }); }
  }
  for (const it of tours) {
    if (placed.some((p) => p.conf === it.confirmation)) continue;
    const t = TOURS.find((x) => x.id === it.refId);
    const free = [...Array(newNights).keys()].slice(1).find((d) => !used.has(d));
    if (free !== undefined) {
      used.add(free);
      const { fee, rule } = tourChangeFee(it, t, pax);
      placed.push({ conf: it.confirmation, day: free, date: addDays(newStart, free), moved: true });
      moves.push({ label: `${t.name} moved to day ${free + 1}${fee ? ": change fee" : " (free change)"}`, amount: fee, rule });
    } else {
      const free2 = hoursUntil(it.date, it.time, t.city) >= t.freeCancelHoursBefore;
      const refund = free2 ? it.cost : Math.round(it.cost * t.cancelRefundPct / 100);
      placed.push({ conf: it.confirmation, cancel: true });
      moves.push({ label: `${t.name} no longer fits and is cancelled (refund)`, amount: -refund, rule: `${t.supplier}: free cancellation up to ${t.freeCancelHoursBefore}h before, then ${t.cancelRefundPct}% back.` });
    }
  }
  return { placed, moves };
}

// "2027-02-05" reads as "5 Feb 2027" in anything a person sees.
export const niceDates = (s) => s.replace(/\b20\d\d-\d\d-\d\d\b/g, (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }));

export function quoteText(q) {
  if (q.error) return niceDates(q.error);
  if (q.ask) return q.answer;
  const lines = q.lines.map((l) => `• ${l.label}: ${l.amount === 0 ? "₹0" : signed(l.amount)}`).join("\n");
  const net = q.delta > 0 ? `You pay ${inr(q.delta)} more.` : q.delta < 0 ? `${inr(q.delta)} comes back to you.` : "No change in price.";
  return niceDates(`${q.title}.\n${lines}\n${net}\nRules: ${q.rules.join(" ")}\nShall I make this change? Nothing changes until you confirm.`);
}

// ---------- Applying a confirmed change ----------
export function applyChange(trip, kind, params = {}) {
  const req = kind === "add_tour" ? { kind, day: params.day, tourId: params.tourId } : { kind, ...params };
  const q = quoteChange(trip, req);
  if (q.error || q.ask) return { error: q.error || "needs_more_info" };
  if (kind === "add_tour" && q.params.tourId !== params.tourId) return { error: "That tour is no longer available on that day." };
  let items = trip.items.map((i) => ({ ...i }));
  let { nights, startDate } = trip;
  const hotel = items.find((i) => i.type === "hotel" && i.status !== "Cancelled");
  const h = hotel && HOTELS.find((x) => x.id === hotel.refId);
  const hn = hotel ? (hotel.nights || trip.nights) : 0;
  const perNight = h ? h.price * (trip.rooms || 1) : 0;

  if (kind === "hotel_checkin_later" || kind === "hotel_checkout_earlier") {
    if (kind === "hotel_checkin_later") { hotel.date = addDays(hotel.date, 1); hotel.day += 1; }
    hotel.nights = hn - 1; hotel.cost -= perNight; hotel.detail = hotelDetail(h, hotel.nights, trip.rooms || 1); hotel.status = "Changed";
  }
  if (kind === "add_tour") {
    const t = TOURS.find((x) => x.id === params.tourId);
    items.push({ type: "tour", refId: t.id, day: params.day, date: addDays(startDate, params.day), time: q.params.slot, title: t.name,
      detail: `${t.duration}, starts ${q.params.slot}. ${t.supplier}.`, cost: q.delta, supplier: t.supplier, status: "Confirmed", confirmation: ref("TO") });
  }
  if (kind === "flight_later" && params.leg === "return") {
    nights += 1;
    const fl = items.find((i) => i.type === "flight");
    fl.detail = fl.detail.replace(/on day \d+/, `on day ${nights + 1}`); fl.cost += q.lines[0].amount + q.lines[1].amount; fl.status = "Changed";
    const back = items.find((i) => i.type === "transfer" && i.day === trip.nights && i.status !== "Cancelled");
    if (back) { back.day += 1; back.date = addDays(back.date, 1); back.status = "Changed"; }
    if (hotel) { hotel.nights = hn + 1; hotel.cost += perNight; hotel.detail = hotelDetail(h, hotel.nights, trip.rooms || 1); hotel.status = "Changed"; }
  }
  if (kind === "flight_later" && params.leg === "outbound") {
    const newStart = addDays(startDate, 1);
    const fl = items.find((i) => i.type === "flight");
    const f = FLIGHTS.find((x) => x.id === fl.refId);
    const plan = relocateTours(trip, live(trip), newStart, toMins(f.arr), { adults: trip.adults, children: trip.children || 0 });
    for (const it of items) {
      if (it.status === "Cancelled") continue;
      if (it.type === "flight") { it.date = newStart; it.day = 0; it.cost += q.lines[0].amount + q.lines[1].amount; it.status = "Changed"; it.detail = it.detail.replace(/ DELAYED .*$/, "").replace(/on day \d+/, `on day ${trip.nights}`); continue; }
      if (it.type === "hotel") { it.date = newStart; it.day = 0; it.nights = hn - 1; it.cost -= perNight; it.detail = hotelDetail(h, it.nights, trip.rooms || 1); it.status = "Changed"; continue; }
      if (it.type === "transfer" && it.day === 0) { it.date = newStart; it.status = "Changed"; continue; }
      if (it.type === "tour") {
        const p = plan.placed.find((x) => x.conf === it.confirmation);
        if (p?.cancel) { it.status = "Cancelled"; continue; }
        if (p) { it.day = p.day; it.date = p.date; if (p.moved) it.status = "Moved"; continue; }
      }
      it.day -= 1; // everything else keeps its calendar date
    }
    nights -= 1; startDate = newStart;
  }
  items.sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const net = q.delta > 0 ? `traveller pays ${inr(q.delta)}` : q.delta < 0 ? `${inr(q.delta)} refunded to agency wallet` : "no price change";
  const log = [...trip.log, { at: new Date().toISOString(), text: niceDates(`Changed: ${q.title}. ${net}. Confirmed by traveller.`) }];
  return { trip: { ...trip, items, nights, startDate, total: trip.total + q.delta, log }, quote: q, message: niceDates(`Done. ${q.title}. ${q.delta > 0 ? `${inr(q.delta)} has been added to the booking.` : q.delta < 0 ? `${inr(q.delta)} goes back to the agency wallet.` : "No change in price."} The trip and activity log are updated.`) };
}
