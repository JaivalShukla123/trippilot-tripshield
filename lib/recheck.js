// Re-prices every item with the suppliers just before booking. Inventory is sample data, so supplier
// movement is simulated: about 1 check in 5 finds a fare or room-rate change or a sold-out tour.
import { priceItem } from "./planner.js";
import { TOURS, CHILD_TOUR } from "./data.js";
import { niceDates } from "./modify.js";

const SIM_RATE = 0.2;
const round10 = (n) => Math.round(n / 10) * 10;

function tourItem(t, it, day) {
  const date = new Date(it.startDate + "T00:00:00Z"); date.setUTCDate(date.getUTCDate() + day);
  return { type: "tour", refId: t.id, day, date: date.toISOString().slice(0, 10), time: t.start,
    title: t.name, detail: `${t.duration}, starts ${t.start}. ${t.supplier}.`,
    cost: Math.round(t.price * it.adults + t.price * CHILD_TOUR * it.children), supplier: t.supplier };
}

// `force` is "none", "price" or "soldout" for tests and demos; otherwise it's random.
export function recheckPrices(itinerary, { force, rand = Math.random } = {}) {
  const cur = { tourIds: itinerary.items.filter((i) => i.type === "tour").map((i) => i.refId) };
  const changes = [];
  // Re-price every item from inventory, in place. Anything that drifted (e.g. an old saved plan) is flagged.
  let items = [];
  for (const old of itinerary.items) {
    const cost = priceItem(old, itinerary);
    if (cost === null) return { error: "not_available", message: `${old.title} is no longer sold. Pick another option before booking.` };
    const { was, ...rest } = old;
    if (cost !== old.cost) changes.push({ title: old.title, was: old.cost, now: cost, note: "Price updated from the latest inventory." });
    items.push({ ...rest, cost, ...(cost !== old.cost ? { was: old.cost } : {}) });
  }

  const mode = force || (rand() < SIM_RATE ? (cur.tourIds.length && rand() < 0.5 ? "soldout" : "price") : "none");
  if (mode === "price") {
    const pool = items.filter((i) => i.type === "flight" || i.type === "hotel");
    const target = pool[Math.floor(rand() * pool.length)];
    const pct = 3 + Math.floor(rand() * 6); // 3% to 8%
    const up = rand() < 0.75;
    const now = round10(target.cost * (1 + (up ? pct : -pct) / 100));
    changes.push({ title: target.title, was: target.cost, now, note: `${target.type === "flight" ? "Fare" : "Room rate"} ${up ? "went up" : "dropped"} ${pct}% since the plan was priced (${target.supplier}).` });
    target.was = target.cost; target.cost = now;
  }
  if (mode === "soldout" && cur.tourIds.length) {
    const tours = items.filter((i) => i.type === "tour");
    const gone = tours[Math.floor(rand() * tours.length)];
    const goneTour = TOURS.find((t) => t.id === gone.refId);
    // Closest replacement: same destination, not already in the plan, most shared tags, same time of day if possible.
    const sameHalf = (t) => (t.start < "13:00") === (goneTour.start < "13:00");
    const alt = TOURS.filter((t) => t.city === itinerary.destinationCode && !cur.tourIds.includes(t.id))
      .map((t) => ({ t, s: t.tags.filter((x) => goneTour.tags.includes(x)).length * 2 + (sameHalf(t) ? 1 : 0) }))
      .sort((a, b) => b.s - a.s)[0]?.t;
    items = items.filter((i) => i !== gone);
    if (alt) {
      const repl = tourItem(alt, itinerary, gone.day);
      repl.was = gone.cost;
      items.push(repl);
      changes.push({ title: gone.title, was: gone.cost, now: repl.cost, note: `Sold out on ${niceDates(gone.date)}. Closest match swapped in: ${alt.name}.`, soldOut: true });
    } else {
      changes.push({ title: gone.title, was: gone.cost, now: 0, note: `Sold out on ${niceDates(gone.date)} and no similar tour is free, so it's removed.`, soldOut: true });
    }
    items.sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  }

  const total = items.reduce((s, i) => s + i.cost, 0);
  const next = { ...itinerary, items, total, overBudget: total > itinerary.budget, pricesCheckedAt: new Date().toISOString() };
  const r = { changed: changes.length > 0, changes, oldTotal: itinerary.total, newTotal: total, itinerary: next };
  return { ...r, summary: summaryText(r, next) };
}

const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

function summaryText(r, it) {
  const pax = it.adults + it.children;
  if (!r.changed) return `All ${it.items.length} prices and availability confirmed with suppliers just now. Total ${inr(r.newTotal)} for ${pax} traveller${pax > 1 ? "s" : ""}. Nothing is booked until you press Confirm.`;
  const lines = r.changes.map((c) => `• ${c.title}: ${c.note} ${c.now ? `${inr(c.was)} → ${inr(c.now)}` : `${inr(c.was)} removed`}`);
  const d = r.newTotal - r.oldTotal;
  const diff = d === 0 ? "the same total" : `${inr(Math.abs(d))} ${d > 0 ? "more" : "less"}`;
  return `Heads up, something changed since I priced this plan:\n${lines.join("\n")}\nNew total ${inr(r.newTotal)} (was ${inr(r.oldTotal)}, ${diff}).${it.overBudget ? ` That's ${inr(r.newTotal - it.budget)} over your budget.` : ""} Do you accept the new price? Nothing is booked until you do.`;
}
