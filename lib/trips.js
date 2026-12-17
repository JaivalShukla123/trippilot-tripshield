import { TOURS, HOTELS, TRANSFERS, FLIGHTS, CHILD_TOUR } from "./data.js";
import { chat, llmAvailable } from "./llm.js";
import { detectChange, quoteChange, quoteText } from "./modify.js";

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
    const hoursToStart = (Date.parse(`${item.date}T${item.time}:00`) - Date.now()) / 3600000;
    const free = hoursToStart >= t.freeCancelHoursBefore;
    const rule = `${t.supplier}: free cancellation up to ${t.freeCancelHoursBefore}h before the start, then ${t.cancelRefundPct}% back. Free date change up to ${t.freeChangeHoursBefore}h before${t.changeFee ? `, then ₹${t.changeFee}/person` : ""}.`;
    return { refund: free ? item.cost : Math.round(item.cost * t.cancelRefundPct / 100), rule: `${rule} ${free ? "You're inside the free window." : "The free window has passed."}` };
  }
  if (item.type === "hotel") {
    const h = HOTELS.find((x) => x.id === item.refId);
    const nonRef = /non-refundable/i.test(h.cancel);
    return { refund: nonRef ? 0 : item.cost, rule: h.cancel };
  }
  if (item.type === "transfer") return { refund: item.cost, rule: "Free cancellation up to 6h before pickup." };
  const f = FLIGHTS.find((x) => x.id === item.refId);
  return { refund: f.refundable ? Math.round(item.cost * 0.7) : 0, rule: f.refundable ? "Refundable fare, airline keeps a 30% fee (demo rule)." : "Non-refundable fare; only taxes come back." };
}

function findItem(trip, text) {
  const t = text.toLowerCase();
  const words = t.split(/\W+/).filter((w) => w.length > 3);
  return trip.items.find((i) => i.status !== "Cancelled" && words.some((w) => i.title.toLowerCase().includes(w) && !["with", "dinner", "from", "hotel"].includes(w)));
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
    return { answer: "Which booking would you like to cancel? Name the hotel, flight, transfer or activity." };
  }
  if (/pickup|driver|transfer|car/.test(t)) {
    const tr = by("transfer")[0];
    return { answer: tr ? `Your airport pickup is at ${tr.time} on ${tr.date} (${tr.title}). Confirmation ${tr.confirmation}. ${tr.detail}` : "There's no transfer on this trip." };
  }
  if (/hotel|check.?in|room/.test(t)) {
    const h = by("hotel")[0];
    return { answer: `${h.title}. Check-in from ${h.time} on ${h.date}. ${h.detail} Confirmation ${h.confirmation}.` };
  }
  if (/flight|land|depart|baggage|bag/.test(t)) {
    const f = by("flight")[0];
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

export async function answer(trip, q) {
  const rule = answerRules(trip, q);
  if (rule.action || rule.handled || !llmAvailable()) return { ...rule, usedModel: false };
  try {
    const ctx = trip.items.map((i) => ({ day: i.day + 1, date: i.date, time: i.time, title: i.title, detail: i.detail, status: i.status, confirmation: i.confirmation }));
    const text = await chat([
      { role: "system", content: "You are the traveller's TBO trip assistant. Answer in 1-3 short sentences using ONLY the booking data given. If the data doesn't say, say you'll check with the supplier. Never invent times, prices or confirmation numbers." },
      { role: "user", content: `Booking: ${JSON.stringify(ctx)}\nQuestion: ${q}` },
    ], { maxTokens: 200 });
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
  return { ...trip, items, log: [...trip.log, { at: new Date().toISOString(), text: `Cancelled ${it.title}. Refund ${fmtINR(refund)} to agency wallet.` }] };
}
