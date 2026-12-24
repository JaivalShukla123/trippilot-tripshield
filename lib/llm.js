// NVIDIA NIM (OpenAI-compatible). Key comes from the NVIDIA_API_KEY environment variable only.
const URL = "https://integrate.api.nvidia.com/v1/chat/completions";
// The main model reads the traveller; the next ones take over if it fails or is slow, then the rules backup.
// On 24 Dec 2026 Nemotron 3 Ultra stopped answering the agent's requests; Super VL read all ten
// hard messages in /api/health?eval=1 and is the default. It also backs up any other NVIDIA_MODEL.
const SUPER = "nvidia/nemotron-3.5-super-vl-120b-a12b";
export const MODEL = process.env.NVIDIA_MODEL || SUPER;
export const FALLBACK_MODEL = process.env.NVIDIA_FALLBACK_MODEL || "nvidia/nemotron-3.5-lightning-30b-a3b";

export function llmAvailable() {
  return !!process.env.NVIDIA_API_KEY && process.env.DEMO_MODE !== "scripted";
}

async function callOnce(messages, { json, maxTokens, temperature, model, timeoutMs }) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(URL, {
      method: "POST",
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${process.env.NVIDIA_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: "/no_think" }, ...messages], temperature, max_tokens: maxTokens, chat_template_kwargs: { enable_thinking: false } }),
    });
    if (!res.ok) throw new Error(`llm_http_${res.status} ${(await res.text()).slice(0, 150)}`);
    const data = await res.json();
    const msg = data.choices?.[0]?.message || {};
    // Some reasoning models put thinking in <think> tags or a separate field; keep only the answer.
    const text = (msg.content || "").replace(/<think>[\s\S]*?<\/think>/g, "").replace(/\*\*/g, "").trim();
    if (!text) throw new Error("llm_empty " + JSON.stringify(data).slice(0, 300));
    if (!json) return text;
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("llm_bad_json");
    return JSON.parse(m[0]);
  } finally {
    clearTimeout(timer);
  }
}

export async function chat(messages, { json = false, maxTokens = 600, temperature = 0.2, model = MODEL, fallback = true } = {}) {
  if (!llmAvailable()) throw new Error("llm_unavailable");
  const models = fallback ? [...new Set([model, SUPER, FALLBACK_MODEL])] : [model];
  let last;
  for (const [n, m] of models.entries()) {
    try { return await callOnce(messages, { json, maxTokens, temperature, model: m, timeoutMs: n ? 8000 : 12000 }); }
    catch (e) { last = e; console.error(`model ${m} failed: ${String(e.message).slice(0, 200)}`); }
  }
  throw last;
}
