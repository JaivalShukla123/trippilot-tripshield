import { cancelItem } from "../../../lib/trips.js";
export async function POST(req) {
  const { trip, confirmation } = await req.json();
  return Response.json(cancelItem(trip, confirmation));
}
