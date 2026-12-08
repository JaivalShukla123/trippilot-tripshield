import { applyPlan } from "../../../../lib/shield.js";
export const maxDuration = 60;
// Applies the fixes the agent approved. The plan is rebuilt on the server from the trip and the event.
export async function POST(req) {
  const { trip, plan, event, choices } = await req.json();
  const ev = event || plan?.event;
  if (!trip?.items?.length || !ev) return Response.json({ error: "bad_request" }, { status: 400 });
  const r = await applyPlan(trip, ev, choices || {});
  if (r.error) return Response.json(r, { status: 409 });
  return Response.json(r);
}
