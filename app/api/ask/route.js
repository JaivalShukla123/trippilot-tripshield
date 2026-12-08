import { answer } from "../../../lib/trips.js";
export const maxDuration = 60;
export async function POST(req) {
  const { trip, question } = await req.json();
  if (!trip || !question) return Response.json({ error: "bad_request" }, { status: 400 });
  return Response.json(await answer(trip, question));
}
