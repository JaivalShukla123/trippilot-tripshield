// NVIDIA NIM (OpenAI-compatible). Key comes from the NVIDIA_API_KEY environment variable only.
const URL = "https://integrate.api.nvidia.com/v1/chat/completions";
export const MODEL = process.env.NVIDIA_MODEL || "meta/llama-3.3-70b-instruct";

export function llmAvailable() {
  return !!process.env.NVIDIA_API_KEY && process.env.DEMO_MODE !== "scripted";
}

export async function chat(messages, { json = false, maxTokens = 600, temperature = 0.2, model = MODEL } = {}) {
  if (!llmAvailable()) throw new Error("llm_unavailable");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(URL, {
      method: "POST",
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${process.env.NVIDIA_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
    });
    if (!res.ok) throw new Error(`llm_http_${res.status} ${(await res.text()).slice(0, 150)}`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content?.trim() || "";
    if (!json) return text;
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("llm_bad_json");
    return JSON.parse(m[0]);
  } finally {
    clearTimeout(timer);
  }
}
