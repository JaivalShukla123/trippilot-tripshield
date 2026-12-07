import { applyPlan } from "../../../../lib/shield.js";
export async function POST(req) {
  const { trip, plan, choices } = await req.json();
  return Response.json(await applyPlan(trip, plan, choices));
}
