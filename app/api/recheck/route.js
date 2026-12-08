import { recheckPrices } from "../../../lib/recheck.js";
export const maxDuration = 60;
// Re-prices the plan with suppliers just before booking. Nothing is booked here.
export async function POST(req) {
  const { itinerary, force } = await req.json();
  if (!itinerary?.items?.length) return Response.json({ error: "no_itinerary" }, { status: 400 });
  const r = recheckPrices(itinerary, { force: ["none", "price", "soldout"].includes(force) ? force : undefined });
  if (r.error) return Response.json(r, { status: 409 });
  return Response.json(r);
}
