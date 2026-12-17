import { swapChoice } from "../../../lib/planner.js";
export const maxDuration = 60;
const inr = (n) => "₹" + Math.round(Math.abs(n)).toLocaleString("en-IN");
// Swaps the hotel or flight in an unbooked plan. Nothing is booked here.
export async function POST(req) {
  const { itinerary, kind, id, prefs = {} } = await req.json();
  if (!itinerary?.items?.length || !["hotel", "flight"].includes(kind) || !id) return Response.json({ error: "bad_request" }, { status: 400 });
  const next = swapChoice(itinerary, kind, id, prefs.budget);
  if (next.error) return Response.json({ error: next.error }, { status: 409 });
  const diff = next.total - itinerary.total;
  const item = next.items.find((i) => i.type === kind);
  const name = kind === "hotel" ? `${item.title.split(",")[0]} (${(item.title.match(/\((\d)★\)/) || [])[1] || "?"}★)` : item.title.split(" → ")[0].split(" ").slice(0, -1).join(" ");
  const budgetLine = next.overBudget ? `That's ${inr(next.total - next.budget)} over your budget.` : `${inr(next.budget - next.total)} of your budget is left.`;
  const reply = `Switched to ${name}. New total ${inr(next.total)} (${diff === 0 ? "same price" : `${inr(diff)} ${diff > 0 ? "more" : "less"}`}). ${budgetLine} Nothing is booked yet.`;
  const overrides = { ...(prefs.overrides || {}), [kind === "hotel" ? "hotelId" : "flightId"]: id };
  return Response.json({ itinerary: next, prefs: { ...prefs, overrides }, reply });
}
