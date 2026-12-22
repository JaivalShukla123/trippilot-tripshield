import { cancelItem } from "../../../lib/trips.js";
export const maxDuration = 60;
export async function POST(req) {
  const { trip, confirmation } = await req.json().catch(() => ({}));
  if (!trip?.items?.length || !confirmation) return Response.json({ error: "bad_request" }, { status: 400 });
  const r = cancelItem(trip, confirmation);
  if (r.error) return Response.json(r, { status: 409 });
  return Response.json(r);
}
