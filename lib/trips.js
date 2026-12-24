import { TOURS, HOTELS, TRANSFERS, FLIGHTS, CHILD_TOUR } from "./data.js";
import { chat, llmAvailable } from "./llm.js";
import { detectChange, quoteChange, quoteText, hoursUntil, hotelFreeHours, niceDates } from "./modify.js";

const code = (p) => p + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
const fmtINR = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

export function book(itinerary, traveller = "Mehta family") {
  // Re-check every price against inventory before confirming.
  // The plan was re-priced by /api/recheck and accepted by the traveller; the total is the sum of those items.
  const items = itinerary.items.map(({ was, ...i }) => ({ ...i, status: "Confirmed", confirmation: code(i.type.slice(0, 2).toUpperCase()) }));
  const total = items.reduce((s, i) => s + i.cost, 0);
  const checked = itinerary.pricesCheckedAt ? ` Prices re-checked ${new Date(itinerary.pricesCheckedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST and accepted by the traveller.` : "";
  return { id: code("TBO"), traveller, createdAt: new Date().toISOString(), ...itinerary, total, items, log: [{ at: new Date().toISOString(), text: `Booked ${items.length} items, ${fmtINR(total)}.${checked}` }] };
}

function refundFor(item, trip) {
  if (item.type === "tour") {
    const t = TOURS.find((x) => x.id === item.refId);
    const hoursToStart = hoursUntil(item.date, item.time, t.city);
    const free = hoursToStart >= t.freeCancelHoursBefore;
    const rule = `${t.supplier}: free cancellation up to ${t.freeCancelHoursBefore}h before the start, then ${t.cancelRefundPct}% back. Free date change up to ${t.freeChangeHoursBefore}h before${t.changeFee ? `, then ₹${t.changeFee}/person` : ""}.`;
    return { refund: free ? item.cost : Math.round(item.cost * t.cancelRefundPct / 100), rule: `${rule} ${free ? "You're inside the free window." : "The free window has passed."}` };
  }
  if (item.type === "hotel") {
    const h = HOTELS.find((x) => x.id === item.refId);
    const free = hotelFreeHours(h.cancel); // null when non-refundable
    const ok = free !== null && hoursUntil(item.date, h.checkIn, h.city) >= free;
    return { refund: ok ? item.cost : 0, rule: `${h.cancel}.${free === null ? "" : ok ? " You're inside the free window." : " The free window has passed."}` };
  }
  if (item.type === "transfer") {
    const ok = hoursUntil(item.date, item.time, trip.destinationCode) >= 6;
    return { refund: ok ? item.cost : 0, rule: `Free cancellation up to 6h before pickup.${ok ? "" : " That has passed."}` };
  }
  const f = FLIGHTS.find((x) => x.id === item.refId);
  return { refund: f.refundable ? Math.round(item.cost * 0.7) : 0, rule: f.refundable ? "Refundable fare, airline keeps a 30% fee (demo rule)." : "Non-refundable fare, so nothing comes back (demo rule)." };
}

function findItem(trip, text) {
  const t = text.toLowerCase();
  const words = t.split(/\W+/).filter((w) => w.length > 3);
  const skip = ["with", "dinner", "from", "hotel", "cancel", "refund", "airport", "transfer", "tour", "flight"];
  const live = trip.items.filter((i) => i.status !== "Cancelled");
  // The booking sharing the most words wins, so "Miracle Garden" isn't mistaken for another item with one word in common.
  const hits = live.map((i) => ({ i, n: words.filter((w) => !skip.includes(w) && i.title.toLowerCase().includes(w)).length })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  if (hits.length) return hits[0].i;
  // Otherwise "cancel my hotel", "cancel the flight": the kind of booking is enough when there is only one.
  const back = /\b(return|drop|back|departure|to (the )?airport)\b/.test(t);
  if (/\b(hotel|stay|room)\b/.test(t)) return live.find((i) => i.type === "hotel");
  if (/\bflights?\b/.test(t)) return live.find((i) => i.type === "flight");
  if (/\b(pickup|transfer|car|cab|driver)\b/.test(t)) { const tr = live.filter((i) => i.type === "transfer"); return back ? tr[tr.length - 1] : tr[0]; }
  const tours = live.filter((i) => i.type === "tour");
  return /\b(tour|activity)\b/.test(t) && tours.length === 1 ? tours[0] : undefined;
}

export function answerRules(trip, q) {
  const t = q.toLowerCase();
  const by = (type) => trip.items.filter((i) => i.type === type && i.status !== "Cancelled");
  // Changes are quoted from code (fees, fare difference, supplier rules) and need the traveller's yes.
  const req = detectChange(q);
  if (req) {
    const quote = quoteChange(trip, req);
    if (quote.error || quote.ask) return { answer: quoteText(quote), choices: quote.choices, handled: true };
    return { answer: quoteText(quote), action: { type: "modify", kind: quote.kind, params: quote.params, delta: quote.delta } };
  }
  if (/cancel|refund/.test(t)) {
    const item = findItem(trip, q);
    if (item) {
      const { refund, rule } = refundFor(item, trip);
      return { answer: `Cancelling "${item.title}" would refund about ${fmtINR(refund)} of ${fmtINR(item.cost)}. Rule: ${rule} Shall I go ahead?`, action: { type: "cancel", itemConfirmation: item.confirmation, refund } };
    }
    return { answer: "Which booking would you like to cancel?", choices: trip.items.filter((i) => i.status !== "Cancelled").map((i) => `Cancel ${i.title.split(",")[0].replace(/ \(.*/, "")}`), handled: true };
  }
  if (/pickup|driver|transfer|\bcar\b/.test(t)) {
    const all = by("transfer");
    const returning = /\b(return|drop|back|last day|to (the )?airport)\b/.test(t);
    // Times come straight from the booking, never from the model. Without a hint, give both rides.
    const say = (tr) => `${tr.title}: ${tr.time} on ${niceDates(tr.date)}. ${tr.detail} Confirmation ${tr.confirmation}.`;
    if (!all.length) return { answer: "There's no transfer on this trip.", handled: true };
    return { answer: (returning ? [all[all.length - 1]] : all).map(say).join("\n"), handled: true };
  }
  if (/hotel|check.?in|room/.test(t)) {
    const h = by("hotel")[0];
    if (!h) return { answer: "There's no active hotel booking on this trip." };
    return { answer: `${h.title}. Check-in from ${h.time} on ${niceDates(h.date)}. ${h.detail} Confirmation ${h.confirmation}.`, handled: /check.?in/.test(t) };
  }
  if (/\b(paid|pay|cost|price|total|spent)\b/.test(t)) {
    return { answer: `The bookings on this trip come to ${fmtINR(trip.items.filter((i) => i.status !== "Cancelled").reduce((s, i) => s + i.cost, 0))}:\n${trip.items.filter((i) => i.status !== "Cancelled").map((i) => `${i.title}: ${fmtINR(i.cost)}`).join("\n")}`, handled: true };
  }
  if (/flight|\bfly\b|\bland|depart|baggage|\bbags?\b/.test(t)) {
    const f = by("flight")[0];
    if (!f) return { answer: "There's no active flight on this trip." };
    return { answer: `${f.title}. ${f.detail} PNR ${f.confirmation}.` };
  }
  if (/voucher|confirmation|pnr/.test(t)) {
    return { answer: trip.items.filter((i) => i.status !== "Cancelled").map((i) => `${i.title}: ${i.confirmation}`).join("\n") + "\nUse \"Download voucher\" under each booking for a PDF.", handled: true };
  }
  if (/day|plan|schedule|tomorrow|today/.test(t)) {
    return { answer: trip.items.filter((i) => i.status !== "Cancelled").map((i) => `Day ${i.day + 1}, ${i.time}: ${i.title}`).join("\n") };
  }
  return { answer: "I can help with pickup times, hotel check-in, flights, vouchers, your day-by-day plan, or cancelling and changing a booking." };
}

// True if every time, amount and reference in the model's answer is in the booking.
export function backedByBooking(text, trip) {
  const data = JSON.stringify(trip.items);
  const said = [...(text.match(/\b\d{1,2}:\d{2}\b/g) || []).map((x) => x.padStart(5, "0")), ...(text.match(/\b(?:FL|TR|HO|TO)-[A-Z0-9]+\b/g) || [])];
  const amounts = (text.match(/(?:₹|\bRs\.?|\bINR)\s?[\d,]+/gi) || []).map((x) => x.replace(/\D/g, ""));
  return !/\b\d{1,2}(:\d{2})?\s?[ap]\.?m\b/i.test(text) && said.every((x) => data.includes(x)) && amounts.every((n) => trip.items.some((i) => String(i.cost) === n));
}

export async function answer(trip, q) {
  const rule = answerRules(trip, q);
  if (rule.action || rule.handled || !llmAvailable()) return { ...rule, usedModel: false };
  try {
    const ctx = trip.items.map((i) => ({ day: i.day + 1, date: i.date, time: i.time, title: i.title, detail: i.detail, status: i.status, confirmation: i.confirmation }));
    const text = await chat([
      { role: "system", content: "You are the traveller's TBO trip assistant. Answer in 1-3 short sentences using ONLY the booking data given. If the data doesn't say, say you'll check with the supplier. Never invent times, prices or confirmation numbers. Write times in 24-hour form exactly as in the booking." },
      { role: "user", content: `Booking: ${JSON.stringify(ctx)}\nQuestion: ${q}` },
    ], { maxTokens: 200 });
    // A wrong pickup or flight time strands the traveller, so an answer the booking doesn't back is replaced.
    if (!backedByBooking(text, trip)) return { ...rule, usedModel: false };
    return { answer: text, usedModel: true };
  } catch {
    return { ...rule, usedModel: false };
  }
}

export function cancelItem(trip, confirmation) {
  const items = trip.items.map((i) => i.confirmation === confirmation ? { ...i, status: "Cancelled" } : i);
  const it = trip.items.find((i) => i.confirmation === confirmation);
  if (!it || it.status === "Cancelled") return { error: "not_cancellable" };
  const { refund } = refundFor(it, trip);
  // With the flight gone, a waiting delay alert no longer applies.
  const shield = it.type === "flight" && trip.shield?.status === "at_risk" ? undefined : trip.shield;
  return { ...trip, items, shield, total: trip.total - refund, log: [...trip.log, { at: new Date().toISOString(), text: `Cancelled ${it.title}. Refund ${fmtINR(refund)} to agency wallet.` }] };
}
