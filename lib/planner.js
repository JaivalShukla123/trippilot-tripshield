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

// Smallest private vehicle in the destination that seats everyone.
export function pickTransfer(city, pax) {
  const own = TRANSFERS.filter((t) => t.city === city && !t.perPerson).sort((a, b) => a.seats - b.seats);
  return own.find((t) => t.seats >= pax) || own[own.length - 1];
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

  const flightCost = Math.round(flight.price * p.adults + flight.price * CHILD_FLIGHT * children);
  items.push({ type: "flight", refId: flight.id, day: 0, date: p.startDate, time: flight.dep,
    title: `${flight.airline} ${flight.flightNo} ${p.origin} → ${p.destination}`, flightNo: flight.flightNo,
    detail: `Departs ${flight.dep}, lands ${flight.arr}${flight.via ? ` (1 stop via ${flight.via})` : ""}. Return ${flight.returnNo} on day ${p.nights + 1} at ${flight.returnDep}. ${flight.baggage} bags.`,
    cost: flightCost, supplier: flight.airline, arr: flight.arr });

  const pickup = fmtTime(toMins(flight.arr) + 45);
  items.push({ type: "transfer", refId: transfer.id, day: 0, date: p.startDate, time: pickup,
    title: transfer.name, detail: `Pickup ${pickup} at arrivals (flight lands ${flight.arr}). ${transfer.supplier}.`,
    cost: transfer.perPerson ? transfer.price * pax : transfer.price, supplier: transfer.supplier });

  const hotelCost = hotel.price * p.nights * nRooms;
  items.push({ type: "hotel", refId: hotel.id, day: 0, date: p.startDate, time: hotel.checkIn,
    title: `${hotel.name}, ${hotel.area} (${hotel.stars}★)`,
    detail: `${p.nights} nights, ${nRooms} room${nRooms > 1 ? "s" : ""}. ${hotel.cancel}.`,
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
    time: fmtTime(toMins(flight.returnDep) - 180), title: "Hotel to airport transfer",
    detail: `Pickup 3h before ${flight.returnNo}.`, cost: transfer.perPerson ? transfer.price * pax : transfer.price, supplier: transfer.supplier });

  items.sort((a, b) => a.day - b.day || toMins(a.time) - toMins(b.time));
  const total = items.reduce((s, i) => s + i.cost, 0);
  return { items, total, rooms: nRooms, pax };
}

export function buildItinerary(p, overrides = {}) {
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
  const nTours = Math.max(1, Math.min(p.nights, 4));
  let tourIds = tours.slice(0, nTours).map((t) => t.id);
  for (const id of overrides.addTours || []) if (!tourIds.includes(id) && tours.some((t) => t.id === id)) tourIds.push(id);

  // Prefer refundable flights that land early afternoon, then cheaper ones.
  flights.sort((a, b) => (b.refundable - a.refundable) || a.price - b.price);

  const candidates = [];
  for (const h of hotels) for (const f of flights) {
    for (let k = tourIds.length; k >= 1; k--) {
      const plan = buildWith(p, f, h, tourIds.slice(0, k));
      candidates.push({ plan, f, h, k, fit: scoreTags(h.tags, interests) });
    }
  }
  const within = candidates.filter((c) => c.plan.total <= p.budget);
  let pick;
  if (within.length) {
    // Best fit first, then most activities, then the plan that uses the budget well.
    within.sort((a, b) => b.fit - a.fit || b.k - a.k || b.plan.total - a.plan.total);
    pick = within[0];
  } else {
    candidates.sort((a, b) => a.plan.total - b.plan.total);
    pick = candidates[0];
  }
  return {
    ...pick.plan,
    budget: p.budget,
    overBudget: pick.plan.total > p.budget,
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
