import { chat, MODEL } from "../../../lib/llm.js";
// Reports whether the AI model is reachable. Never returns the key.
export async function GET() {
  const hasKey = !!process.env.NVIDIA_API_KEY;
  if (!hasKey) return Response.json({ hasKey, model: MODEL, ok: false, error: "NVIDIA_API_KEY not set" });
  const t0 = Date.now();
  try {
    const out = await chat([{ role: "user", content: "Reply with the single word: ready" }], { maxTokens: 5 });
    return Response.json({ hasKey, model: MODEL, ok: true, ms: Date.now() - t0, sample: out.slice(0, 20) });
  } catch (e) {
    return Response.json({ hasKey, model: MODEL, ok: false, ms: Date.now() - t0, error: String(e.message).slice(0, 200) });
  }
}
