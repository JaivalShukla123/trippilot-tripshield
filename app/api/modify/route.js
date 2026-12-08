import { applyChange } from "../../../lib/modify.js";
export const maxDuration = 60;
// Applies a change the traveller confirmed. The quote is rebuilt from the trip, not taken from the client.
export async function POST(req) {
  const { trip, kind, params } = await req.json();
  if (!trip?.items?.length || !kind) return Response.json({ error: "bad_request" }, { status: 400 });
  const r = applyChange(trip, kind, params);
  if (r.error) return Response.json(r, { status: 409 });
  return Response.json(r);
}
