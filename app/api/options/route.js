import { alternatives } from "../../../lib/planner.js";
export const maxDuration = 60;
// Lists the hotels or flights that could replace the current one, with price differences from code.
export async function POST(req) {
  const { itinerary, kind, budget } = await req.json();
  if (!itinerary?.items?.length || !["hotel", "flight"].includes(kind)) return Response.json({ error: "bad_request" }, { status: 400 });
  return Response.json({ kind, options: alternatives(itinerary, kind, budget) });
}
