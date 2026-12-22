import { CITIES, FLIGHTS, HOTELS, TRANSFERS, TOURS, CHILD_FLIGHT, CHILD_TOUR } from "./data.js";

export const REQUIRED = ["origin", "destination", "startDate", "nights", "adults", "budget"];

export function missingFields(p) {
  return REQUIRED.filter((k) => p[k] === undefined || p[k] === null || p[k] === "");
}

function addDays(iso, n) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function toMins(hhmm) {
  const [h, m] = hhmm.replace("+1", "").split(":").map(Number);
  return h * 60 + m;
}

export function fmtTime(mins) {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

function rooms(adults, children) {
  return Math.max(1, Math.ceil(adults / 2), Math.ceil((adults + children) / 4));
}

// Current inventory price of one itinerary item, using the same formulas as buildWith.
// Returns null if the item is no longer sold.
export function priceItem(item, it) {
  const children = it.children || 0;
  const pax = it.adults + children;
  if (item.type === "flight") { const f = FLIGHTS.find((x) => x.id === item.refId); return f ? Math.round(f.price * it.adults + f.price * CHILD_FLIGHT * children) : null; }
  if (item.type === "hotel") { const h = HOTELS.find((x) => x.id === item.refId); return h ? h.price * (item.nights || it.nights) * (it.rooms || rooms(it.adults, children)) : null; }
  if (item.type === "transfer") { const t = TRANSFERS.find((x) => x.id === item.refId); return t ? transferCost(t, pax) : null; }
  if (item.type === "tour") { const t = TOURS.find((x) => x.id === item.refId); return t ? Math.round(t.price * it.adults + t.price * CHILD_TOUR * children) : null; }
  return null;
}

// Smallest private vehicle in the destination that seats everyone.
export function pickTransfer(city, pax) {
  const own = TRANSFERS.filter((t) => t.city === city && !t.perPerson).sort((a, b) => a.seats - b.seats);
  return own.find((t) => t.seats >= pax) || own[own.length - 1];
}

// How many of that vehicle a party needs: 13 people don't fit in one 7-seater.
export const vehiclesFor = (t, pax) => (t.perPerson ? 1 : Math.max(1, Math.ceil(pax / t.seats)));
const transferCost = (t, pax) => (t.perPerson ? t.price * pax : t.price * vehiclesFor(t, pax));

// When the flight on a trip lands, in minutes from midnight of day 1. A delay noted on the booking counts.
export function landsAt(item) {
  const late = item.detail.match(/now lands (?:day (\d+), )?(\d\d:\d\d)/);
  if (late) return (late[1] ? +late[1] - 1 : item.day) * 1440 + toMins(late[2]);
  const t = item.detail.match(/lands (\d\d:\d\d)/)?.[1] || FLIGHTS.find((f) => f.id === item.refId)?.arr || "12:00";
  return item.day * 1440 + toMins(t);
}

function scoreTags(tags, interests) {
  return tags.filter((t) => interests.includes(t)).length;
}

// Builds one priced plan. `tier` lets us trade down to fit the budget.
function buildWith(p, flight, hotel, tourIds) {
  const children = p.children || 0;
  const pax = p.adults + children;
  const nRooms = rooms(p.adults, children);
  const transfer = pickTransfer(p.destination, pax);
  const items = [];
  const cars = vehiclesFor(transfer, pax);
  const times = cars > 1 ? `${cars} × ` : "";

  const flightCost = Math.round(flight.price * p.adults + flight.price * CHILD_FLIGHT * children);
  items.push({ type: "flight", refId: flight.id, day: 0, date: p.startDate, time: flight.dep,
    title: `${flight.airline} ${flight.flightNo} ${p.origin} → ${p.destination}`, flightNo: flight.flightNo,
    detail: `Departs ${flight.dep}, lands ${flight.arr}${flight.via ? ` (1 stop via ${flight.via})` : ""}. Return ${flight.returnNo} on day ${p.nights + 1} at ${flight.returnDep}. ${flight.baggage} bags.`,
    cost: flightCost, supplier: flight.airline, arr: flight.arr });

  const pickup = fmtTime(toMins(flight.arr) + 45);
  items.push({ type: "transfer", refId: transfer.id, day: 0, date: p.startDate, time: pickup,
    title: times + transfer.name, detail: `Pickup ${pickup} at arrivals (flight lands ${flight.arr}). ${transfer.supplier}.`,
    cost: transferCost(transfer, pax), supplier: transfer.supplier });

  const hotelCost = hotel.price * p.nights * nRooms;
  items.push({ type: "hotel", refId: hotel.id, day: 0, date: p.startDate, time: hotel.checkIn,
    title: `${hotel.name}, ${hotel.area} (${hotel.stars}★)`,
    detail: `${p.nights} night${p.nights > 1 ? "s" : ""}, ${nRooms} room${nRooms > 1 ? "s" : ""}. ${hotel.cancel}.`,
    cost: hotelCost, supplier: hotel.supplier });

  // Day 1 evening: one activity that starts at least 3h after landing. Other days: one each.
  const arrMins = toMins(flight.arr);
  const chosen = tourIds.map((id) => TOURS.find((t) => t.id === id)).filter(Boolean);
  const evening = chosen.find((t) => toMins(t.start) >= arrMins + 180);
  const rest = chosen.filter((t) => t !== evening);
  const schedule = [];
  if (evening) schedule.push([0, evening]);
  rest.forEach((t, i) => { if (i + 1 < p.nights) schedule.push([i + 1, t]); });
  for (const [day, t] of schedule) {
    items.push({ type: "tour", refId: t.id, day, date: addDays(p.startDate, day), time: t.start,
      title: t.name, detail: `${t.duration}, starts ${t.start}. ${t.supplier}.`,
      cost: Math.round(t.price * p.adults + t.price * CHILD_TOUR * children), supplier: t.supplier });
  }

  items.push({ type: "transfer", refId: transfer.id, day: p.nights, date: addDays(p.startDate, p.nights),
    time: fmtTime(toMins(flight.returnDep) - 180), title: `Hotel to airport transfer${cars > 1 ? ` (${cars} vehicles)` : ""}`,
    detail: `Pickup 3h before ${flight.returnNo}.`, cost: transferCost(transfer, pax), supplier: transfer.supplier });

  items.sort((a, b) => a.day - b.day || toMins(a.time) - toMins(b.time));
  const total = items.reduce((s, i) => s + i.cost, 0);
  return { items, total, rooms: nRooms, pax };
}

export function buildItinerary(p, overrides = {}, { alternative = true } = {}) {
  const miss = missingFields(p);
  if (miss.length) return { error: "missing", missing: miss };
  const interests = (p.interests || []).map((s) => s.toLowerCase());
  if ((p.children || 0) > 0 && !interests.includes("family")) interests.push("family");

  let flights = FLIGHTS.filter((f) => f.from === p.origin && f.to === p.destination);
  if (!flights.length) return { error: "no_flights", message: `No sample flights from ${p.origin} to ${p.destination}. ` };
  if (overrides.flightId) flights = flights.filter((f) => f.id === overrides.flightId);

  let hotels = HOTELS.filter((h) => h.city === p.destination);
  if (overrides.hotelId) hotels = hotels.filter((h) => h.id === overrides.hotelId);
  hotels.sort((a, b) => scoreTags(b.tags, interests) - scoreTags(a.tags, interests) || b.stars - a.stars);

  const tours = TOURS.filter((t) => t.city === p.destination).filter((t) => !(overrides.excludeTours || []).includes(t.id))
    .sort((a, b) => scoreTags(b.tags, interests) - scoreTags(a.tags, interests));
  // Prefer refundable flights that land early afternoon, then cheaper ones.
  flights.sort((a, b) => (b.refundable - a.refundable) || a.price - b.price);

  const choose = (nTours) => {
    // Tours the traveller asked for come first, so they are the last to be cut for days or budget.
    const asked = (overrides.addTours || []).filter((id) => tours.some((t) => t.id === id));
    const tourIds = [...asked, ...tours.slice(0, nTours).map((t) => t.id).filter((id) => !asked.includes(id))];
    const candidates = [];
    for (const h of hotels) for (const f of flights) {
      for (let k = tourIds.length; k >= 1; k--) {
        const plan = buildWith(p, f, h, tourIds.slice(0, k));
        candidates.push({ plan, f, h, k, fit: scoreTags(h.tags, interests) });
      }
    }
    const within = candidates.filter((c) => c.plan.total <= p.budget);
    if (within.length) {
      // Best fit first, then most activities, then the plan that uses the budget well.
      within.sort((a, b) => b.fit - a.fit || b.k - a.k || b.plan.total - a.plan.total);
      return { pick: within[0], fits: true, within };
    }
    candidates.sort((a, b) => a.plan.total - b.plan.total);
    return { pick: candidates[0], fits: false };
  };
  // Up to 4 activities keeps a free day; a budget with plenty to spare (the plan uses 75% or less)
  // gets one activity on every day instead.
  const base = Math.max(1, Math.min(p.nights, 4));
  let { pick, fits, within } = choose(base);
  if (fits && p.nights > base && pick.plan.total <= p.budget * 0.75) pick = choose(p.nights).pick;
  const it = wrap(p, pick.plan);
  // A second option to pick from: a cheaper hotel if it saves at least 7%, otherwise a higher-star one that still fits.
  if (alternative && fits && !overrides.hotelId) {
    const others = within.filter((c) => c.h.id !== pick.h.id && c.k >= Math.min(pick.k, base));
    const saver = others.filter((c) => c.plan.total <= pick.plan.total * 0.93).sort((a, b) => b.k - a.k || a.plan.total - b.plan.total)[0];
    const upgrade = others.filter((c) => c.h.stars > pick.h.stars).sort((a, b) => b.k - a.k || a.plan.total - b.plan.total)[0];
    const alt = saver ? { c: saver, label: "Saver" } : upgrade ? { c: upgrade, label: "Upgrade" } : null;
    if (alt) {
      const b = buildItinerary(p, { ...overrides, hotelId: alt.c.h.id, flightId: alt.c.f.id }, { alternative: false });
      if (!b.error && !b.overBudget) it.choices = [choiceSummary("A", "Best match", it), choiceSummary("B", alt.label, b)];
    }
  }
  return it;
}

// What a traveller needs to compare two plans, all from the built itineraries.
function choiceSummary(key, label, it) {
  const fl = it.items.find((i) => i.type === "flight");
  const ho = it.items.find((i) => i.type === "hotel");
  const h = HOTELS.find((x) => x.id === ho.refId);
  return { key, label, total: it.total, flightId: fl.refId, hotelId: h.id, flight: fl.title.split(" ").slice(0, -3).join(" "), flightTimes: fl.detail.split(".")[0],
    hotel: `${h.name} (${h.stars}★)`, stars: h.stars, tours: it.items.filter((i) => i.type === "tour").map((i) => i.title) };
}

function wrap(p, plan) {
  return {
    ...plan,
    budget: p.budget,
    overBudget: plan.total > p.budget,
    destination: CITIES[p.destination]?.name || p.destination,
    destinationCode: p.destination,
    originCode: p.origin,
    origin: CITIES[p.origin]?.name || p.origin,
    startDate: p.startDate,
    nights: p.nights,
    adults: p.adults,
    children: p.children || 0,
    pricesCheckedAt: new Date().toISOString(),
  };
}

// The trip facts behind an itinerary, so it can be rebuilt with one choice swapped.
export function tripParams(it, budget) {
  return { origin: it.originCode, destination: it.destinationCode, startDate: it.startDate, nights: it.nights, adults: it.adults, children: it.children, budget: budget ?? it.budget };
}

const currentChoice = (it) => ({
  flightId: it.items.find((i) => i.type === "flight")?.refId,
  hotelId: it.items.find((i) => i.type === "hotel")?.refId,
  tourIds: it.items.filter((i) => i.type === "tour").map((i) => i.refId),
});

// Rebuilds the same trip with exactly these choices. Prices come from inventory.
export function buildFixed(p, { flightId, hotelId, tourIds }) {
  const flight = FLIGHTS.find((f) => f.id === flightId && f.from === p.origin && f.to === p.destination);
  const hotel = HOTELS.find((h) => h.id === hotelId && h.city === p.destination);
  if (!flight || !hotel) return { error: "not_available" };
  return wrap(p, buildWith(p, flight, hotel, tourIds.filter((id) => TOURS.some((t) => t.id === id && t.city === p.destination))));
}

const flightPolicy = (f) => f.refundable ? `Refundable (airline keeps 30%). Date change ${f.changeFee ? `₹${f.changeFee.toLocaleString("en-IN")}/person` : "free"} + fare difference.` : `Non-refundable. Date change ₹${f.changeFee.toLocaleString("en-IN")}/person + fare difference.`;

// Every hotel or flight that could replace the current one, priced as a whole-trip total
// and as the difference from the current plan.
export function alternatives(it, kind, budget) {
  const p = tripParams(it, budget);
  const cur = currentChoice(it);
  const list = kind === "hotel"
    ? HOTELS.filter((h) => h.city === p.destination).map((h) => {
        const b = buildFixed(p, { ...cur, hotelId: h.id });
        return { id: h.id, name: `${h.name} (${h.stars}★)`, sub: `${h.area} · ${h.tags.slice(0, 3).join(", ")}`, policy: h.cancel, total: b.total, diff: b.total - it.total, current: h.id === cur.hotelId };
      })
    : FLIGHTS.filter((f) => f.from === p.origin && f.to === p.destination).map((f) => {
        const b = buildFixed(p, { ...cur, flightId: f.id });
        return { id: f.id, name: `${f.airline} ${f.flightNo}`, sub: `Departs ${f.dep}, lands ${f.arr}${f.via ? `, 1 stop via ${f.via}` : ", direct"} · ${f.baggage}`, policy: flightPolicy(f), total: b.total, diff: b.total - it.total, current: f.id === cur.flightId };
      });
  return list.sort((a, b) => a.total - b.total).map((o) => ({ ...o, overBudget: p.budget ? o.total > p.budget : false }));
}

export function swapChoice(it, kind, id, budget) {
  const p = tripParams(it, budget);
  const cur = currentChoice(it);
  const next = buildFixed(p, kind === "hotel" ? { ...cur, hotelId: id } : { ...cur, flightId: id });
  return next;
}
