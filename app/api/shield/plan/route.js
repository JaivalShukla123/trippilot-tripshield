import { planRepairs } from "../../../../lib/shield.js";
export const maxDuration = 60;
export async function POST(req) {
  const { trip, delayMins = 220 } = await req.json();
  if (!trip) return Response.json({ error: "no_trip" }, { status: 400 });
  return Response.json(planRepairs(trip, Math.max(15, Math.min(720, +delayMins))));
}
