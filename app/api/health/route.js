import { chat, MODEL } from "../../../lib/llm.js";
import { runEval } from "../../../lib/evalcases.js";
export const maxDuration = 60;
// Reports whether the AI model is reachable. Never returns the key.
// No fallback here, so a dead model shows as an error instead of a backup answering for it.
// ?list=1 lists available chat models; ?model=<id> tests a specific one.
export async function GET(req) {
  const url = new URL(req.url);
  // ?version=1 shows which commit is live, without calling the model.
  if (url.searchParams.get("version")) return Response.json({ commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7) });
  if (url.searchParams.get("list")) {
    const r = await fetch("https://integrate.api.nvidia.com/v1/models", { headers: { Authorization: `Bearer ${process.env.NVIDIA_API_KEY}` } });
    const d = await r.json();
    return Response.json((d.data || []).map((m) => m.id).filter((id) => /instruct|chat|llama|qwen|mistral|nemotron|gemma|deepseek|gpt-oss/i.test(id)));
  }
  const model = url.searchParams.get("model") || MODEL;
  // ?eval=1 runs the hard-to-read messages in lib/evalcases.js against one model, with no fallback.
  if (url.searchParams.get("eval")) return Response.json(await runEval(model));
  const hasKey = !!process.env.NVIDIA_API_KEY;
  if (!hasKey) return Response.json({ hasKey, model, ok: false, error: "NVIDIA_API_KEY not set" });
  const t0 = Date.now();
  try {
    const out = await chat([{ role: "user", content: "Reply with the single word: ready" }], { maxTokens: 20, model, fallback: false });
    return Response.json({ hasKey, model, ok: true, ms: Date.now() - t0, sample: out.slice(0, 20) });
  } catch (e) {
    return Response.json({ hasKey, model, ok: false, ms: Date.now() - t0, error: String(e.message).slice(0, 200) });
  }
}
