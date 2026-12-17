import { runAgent } from "../../../lib/agent.js";
export const maxDuration = 60;
export async function POST(req) {
  const body = await req.json();
  if (!body.message || typeof body.message !== "string" || body.message.length > 1000) return Response.json({ error: "bad_message" }, { status: 400 });
  // The model is chosen on the server only.
  const { message, prefs, itinerary, history } = body;
  return Response.json(await runAgent({ message, prefs, itinerary, history: Array.isArray(history) ? history : [] }));
}
