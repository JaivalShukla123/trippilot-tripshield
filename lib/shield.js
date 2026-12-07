import { FLIGHTS, TRANSFERS, TOURS, HOTELS, CHILD_TOUR } from "./data.js";

const toMins = (t) => { const [h, m] = t.replace("+1", "").split(":").map(Number); return h * 60 + m; };
const fmt = (mins) => { const m = ((mins % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

// Landing to kerb (immigration, bags) and kerb to an activity pickup.
const KERB_MINS = 45;
const READY_FOR_ACTIVITY_MINS = 120;

// Plans the cheapest set of fixes the supplier rules allow for a delayed first-day flight.
// `noticeMins` is how long before the original landing we learn about the delay.
export function planRepairs(trip, delayMins, noticeMins = 180) {
  const flightItem = trip.items.find((i) => i.type === "flight");
  const flight = FLIGHTS.find((f) => f.id === flightItem.refId);
  const oldArr = toMins(flight.arr);
  const newArr = oldArr + delayMins;
  const pax = trip.adults + trip.children;
  const impacts = [];

  for (const item of trip.items.filter((i) => i.day === 0 && i.type !== "flight")) {
    if (item.type === "transfer") {
      const tr = TRANSFERS.find((t) => t.id === item.refId);
      const oldPickup = toMins(item.time);
      const newPickup = newArr + KERB_MINS;
      if (newPickup <= oldPickup) continue;
      const options = [];
      if (tr.tracksFlights) {
        options.push({ id: "auto", label: "No action: supplier tracks flights", cost: 0, channel: "None", detail: `${tr.supplier} moves the pickup automatically.` });
      } else {
        const minsBeforePickup = noticeMins + (oldPickup - oldArr);
        if (minsBeforePickup >= tr.retimeNoticeMins) options.push({ id: "retime", label: `Retime pickup to ${fmt(newPickup)}`, cost: tr.retimeFee, channel: "Supplier API", detail: `Free with at least ${tr.retimeNoticeMins} min notice; we have ${minsBeforePickup} min.` });
        const waitHrs = Math.ceil((newPickup - oldPickup) / 60);
        options.push({ id: "wait", label: `Ask driver to wait ${waitHrs}h`, cost: waitHrs * tr.waitFeePerHour, channel: "Template message", detail: `${tr.waitFeePerHour}/h waiting charge.` });
        options.push({ id: "rebook", label: "Cancel and book a new car", cost: tr.price, channel: "Supplier API", detail: "Original is non-refundable after dispatch." });
      }
      impacts.push({ itemId: item.refId, type: "transfer", title: item.title, status: "Missed pickup", was: item.time, now: fmt(newPickup), options });
    }
    if (item.type === "hotel") {
      const h = HOTELS.find((x) => x.id === item.refId);
      if (newArr + KERB_MINS + 60 > toMins("21:00")) {
        impacts.push({ itemId: h.id, type: "hotel", title: item.title, status: "No-show risk", was: "Evening", now: fmt(newArr + KERB_MINS + 60),
          options: [{ id: "notify", label: "Tell hotel about late arrival", cost: 0, channel: "Template message", detail: "Room is prepaid; a note stops a no-show release." }] });
      } else {
        impacts.push({ itemId: h.id, type: "hotel", title: item.title, status: "Late check-in", was: "Evening", now: fmt(newArr + KERB_MINS + 60),
          options: [{ id: "notify", label: "Tell hotel about late arrival", cost: 0, channel: "Template message", detail: "Free; keeps the room held." }] });
      }
    }
    if (item.type === "tour") {
      const t = TOURS.find((x) => x.id === item.refId);
      const start = toMins(item.time);
      const readyAt = newArr + READY_FOR_ACTIVITY_MINS;
      if (readyAt <= start) continue;
      const hoursToStart = (noticeMins + (start - oldArr)) / 60;
      const changeFeeEach = hoursToStart >= t.freeChangeHoursBefore ? 0 : t.changeFee;
      const feeTotal = Math.round(changeFeeEach * trip.adults + changeFeeEach * CHILD_TOUR * trip.children);
      const options = [];
      const laterSlot = t.slots.find((s) => toMins(s) >= readyAt);
      if (laterSlot) options.push({ id: "slot", label: `Move to ${laterSlot} slot today`, cost: feeTotal, channel: "Supplier API", detail: changeFeeEach ? `${changeFeeEach}/person change fee (inside ${t.freeChangeHoursBefore}h window).` : "Free change." });
      const free = trip.items.filter((i) => i.type === "tour").map((i) => i.day);
      const nextFree = [...Array(trip.nights).keys()].slice(1).find((d) => !free.includes(d));
      const day2 = nextFree ?? 1;
      options.push({ id: "nextday", label: `Move to day ${day2 + 1}, ${t.slots[0]}`, cost: feeTotal, channel: changeFeeEach ? "Supplier API" : "Supplier API", detail: changeFeeEach ? `${changeFeeEach}/person change fee (inside ${t.freeChangeHoursBefore}h window).` : `Free: more than ${t.freeChangeHoursBefore}h notice.`, day: day2 });
      options.push({ id: "refund", label: "Cancel and claim partial refund", cost: Math.round(item.cost * 0.5), channel: "Ops desk", detail: "Supplier keeps 50% after the free window." });
      impacts.push({ itemId: t.id, type: "tour", title: item.title, status: "Will be missed", was: item.time, now: `ready ${fmt(readyAt)}`, options });
    }
  }

  // Pick the cheapest option for each impact; ties go to the most automated channel.
  const rank = { None: 0, "Supplier API": 1, "Template message": 2, "Ops desk": 3 };
  for (const imp of impacts) {
    imp.options.sort((a, b) => a.cost - b.cost || rank[a.channel] - rank[b.channel]);
    imp.chosen = imp.options[0].id;
  }
  const minCost = impacts.reduce((s, i) => s + i.options[0].cost, 0);
  const worstCost = impacts.reduce((s, i) => s + Math.max(...i.options.map((o) => o.cost)), 0);
  return {
    flight: { no: flight.flightNo, from: flight.from, to: flight.to, oldArr: flight.arr, newArr: fmt(newArr), delayMins },
    impacts, minCost, worstCost,
    deadline: `Approve before ${fmt(oldArr - Math.max(0, noticeMins - 30))} so suppliers get notice`,
  };
}

export function messagesFor(plan, trip, travellerName = "Traveller") {
  const out = [];
  for (const imp of plan.impacts) {
    const opt = imp.options.find((o) => o.id === imp.chosen);
    if (opt.channel === "None") continue;
    out.push({ to: imp.type === "hotel" ? imp.title.split(",")[0] : opt.channel === "Ops desk" ? "TBO ops desk" : imp.title, channel: opt.channel, action: opt.label, cost: opt.cost });
  }
  out.push({ to: travellerName, channel: "WhatsApp", action: `Your flight ${plan.flight.no} now lands ${plan.flight.newArr}. We've ${plan.impacts.map((i) => i.options.find((o) => o.id === i.chosen).label.toLowerCase()).join("; ")}. Nothing for you to do.`, cost: 0 });
  return out;
}

import { chat as llm, llmAvailable as llmOn } from "./llm.js";

// Applies the approved options. Every change is logged with its channel so ops can audit it.
export async function applyPlan(trip, plan, choices = {}) {
  const now = new Date().toISOString();
  const steps = [];
  let items = trip.items.map((i) => ({ ...i }));
  const fl = items.find((i) => i.type === "flight");
  fl.detail = `${fl.detail} DELAYED ${plan.flight.delayMins} min: now lands ${plan.flight.newArr}.`;
  fl.status = "Delayed";
  for (const imp of plan.impacts) {
    const opt = imp.options.find((o) => o.id === (choices[imp.itemId] || imp.chosen));
    const it = items.find((i) => i.refId === imp.itemId && i.day === 0);
    if (opt.id === "retime" || opt.id === "auto") { it.time = imp.now; it.detail = `Pickup moved to ${imp.now} for delayed ${plan.flight.no}.`; it.status = "Changed"; }
    if (opt.id === "wait") { it.detail = `Driver waiting until ${imp.now}.`; it.status = "Changed"; }
    if (opt.id === "rebook") { it.time = imp.now; it.confirmation = it.confirmation + "-R"; it.status = "Rebooked"; }
    if (opt.id === "notify") { it.detail = `${it.detail} Late arrival noted (${imp.now}).`; it.status = "Hotel informed"; }
    if (opt.id === "slot") { it.time = opt.label.match(/\d\d:\d\d/)[0]; it.status = "Changed"; }
    if (opt.id === "nextday") { it.day = opt.day; it.status = "Moved"; const d = new Date(trip.startDate + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + opt.day); it.date = d.toISOString().slice(0, 10); }
    if (opt.id === "refund") { it.status = "Cancelled"; }
    const supplierConfirms = opt.channel === "Supplier API" || opt.channel === "None";
    steps.push({ item: imp.title, action: opt.label, channel: opt.channel, cost: opt.cost, state: supplierConfirms ? "Confirmed by supplier" : opt.channel === "Ops desk" ? "Sent to ops desk" : "Message sent, awaiting reply" });
  }
  items.sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const total = steps.reduce((s, x) => s + x.cost, 0);

  let travellerMsg = `Hi ${trip.traveller}, your flight ${plan.flight.no} now lands at ${plan.flight.newArr}. We've already sorted the rest: ${steps.map((s) => s.action.toLowerCase()).join("; ")}. Nothing for you to do. Safe travels!`;
  if (llmOn()) {
    try {
      travellerMsg = await llm([{ role: "system", content: "Write a calm WhatsApp message (max 60 words) to the traveller about a flight delay and what has already been fixed. Greet them by the name given. Sign off as TripPilot by TBO. Never use placeholders in square brackets. Name each fixed booking. Mention the extra cost only if it is above zero, and say the agent will confirm who pays it. Use only the facts given. Plain text, at most one emoji at the end." },
        { role: "user", content: JSON.stringify({ name: trip.traveller, flight: plan.flight, fixes: steps.map((s) => `${s.item}: ${s.action}`), extraCost: total }) }], { maxTokens: 150, temperature: 0.5 });
    } catch {}
  }
  const log = [...trip.log, { at: now, text: `Trip Shield: ${plan.flight.no} delayed ${plan.flight.delayMins} min. ${steps.length} fixes approved by agent, extra cost ₹${total.toLocaleString("en-IN")}.` }];
  return { trip: { ...trip, items, log }, steps, travellerMsg, total };
}
