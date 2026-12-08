import { cancelItem } from "../../../lib/trips.js";
export const maxDuration = 60;
export async function POST(req) {
  const { trip, confirmation } = await req.json();
  return Response.json(cancelItem(trip, confirmation));
}
