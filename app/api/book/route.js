import { book } from "../../../lib/trips.js";
export const maxDuration = 60;
export async function POST(req) {
  const { itinerary, traveller } = await req.json();
  if (!itinerary?.items?.length) return Response.json({ error: "no_itinerary" }, { status: 400 });
  return Response.json(book(itinerary, traveller));
}
