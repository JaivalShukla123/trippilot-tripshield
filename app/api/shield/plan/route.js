import { planEvent } from "../../../../lib/shield.js";
export const maxDuration = 60;
// Plans the minimum-cost fixes for a disruption: { kind: "delay", delayMins } | { kind: "cancel", flightChoice } | { kind: "tour", tourConf }.
export async function POST(req) {
  const { trip, event, delayMins } = await req.json();
  if (!trip?.items?.length) return Response.json({ error: "no_trip" }, { status: 400 });
  const plan = planEvent(trip, event || { kind: "delay", delayMins });
  if (plan.error) return Response.json(plan, { status: 409 });
  return Response.json(plan);
}
