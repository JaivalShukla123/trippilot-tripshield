import { demoTrips } from "../../../lib/demo.js";
export const maxDuration = 60;
// Three sample booked trips for the Trip Shield dashboard.
export async function POST() {
  try { return Response.json({ trips: await demoTrips() }); }
  catch (e) { return Response.json({ error: String(e.message || e) }, { status: 500 }); }
}
