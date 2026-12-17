// Messages a human travel agent would understand but keyword rules would not.
// /api/health?eval=1&model=<id> runs them against one model, with no fallback, to compare models.
import { runAgent } from "./agent.js";

const PEOPLE_Q = "How many people are travelling, and are any of them children?";
const base = { origin: "PNQ", destination: "GOI", startDate: "2027-03-12", nights: 4, budget: 100000 };

export const CASES = [
  { name: "family by relation", message: "it'll be me, my wife and my parents", prefs: { ...base, _asked: "adults" }, history: [{ role: "assistant", content: PEOPLE_Q }], expect: { adults: 4 } },
  { name: "infant counts as a child", message: "2 adults and an infant", prefs: { ...base, _asked: "adults" }, history: [{ role: "assistant", content: PEOPLE_Q }], expect: { adults: 2, children: 1 } },
  { name: "correction adds a person", message: "actually my brother is also joining us", prefs: { ...base, adults: 2, children: 0 }, history: [{ role: "assistant", content: "Here's a 4-night Goa plan." }], expect: { adults: 3 } },
  { name: "slang and typos", message: "frm bombay, 3 ppl, bugdet around 2 and a half lakh", prefs: { destination: "GOI", _asked: "origin" }, history: [{ role: "assistant", content: "Which city will you fly from?" }], expect: { origin: "BOM", adults: 3, budget: 250000 } },
  { name: "nights in words", message: "a week and a bit, say 8", prefs: { ...base, nights: undefined, adults: 2, _asked: "nights" }, history: [{ role: "assistant", content: "How many nights should the trip be?" }], expect: { nights: 8 } },
  { name: "festival date and couple", message: "planning goa over christmas with my husband", prefs: {}, history: [], expect: { destination: "GOI", adults: 2, month: 12 } },
  { name: "kids by age", message: "just the two of us plus our kids, they're 12 and 8", prefs: { ...base, _asked: "adults" }, history: [{ role: "assistant", content: PEOPLE_Q }], expect: { adults: 2, children: 2 } },
  { name: "budget cap for both", message: "max 1.5L for both of us, can stretch a little", prefs: { ...base, budget: undefined, adults: 2, children: 0, _asked: "budget" }, history: [{ role: "assistant", content: "What's the total budget for everyone, in rupees?" }], expect: { budget: 150000 } },
  { name: "Hinglish", message: "hum 3 log hai, goa jana hai december mein, 5 raat", prefs: {}, history: [], expect: { destination: "GOI", adults: 3, nights: 5, month: 12 } },
  { name: "per person budget made total", message: "we're 2 adults, about 60k per person", prefs: { ...base, budget: undefined, _asked: "adults" }, history: [{ role: "assistant", content: PEOPLE_Q }], expect: { adults: 2, budget: 120000 } },
];

export async function runEval(model) {
  const out = [];
  for (const c of CASES) {
    const t0 = Date.now();
    let r, err;
    try { r = await runAgent({ message: c.message, prefs: c.prefs, history: c.history, itinerary: null, model, strict: true }); } catch (e) { err = String(e.message).slice(0, 120); }
    const p = r?.prefs || {};
    const got = { ...Object.fromEntries(Object.keys(c.expect).filter((k) => k !== "month").map((k) => [k, p[k]])), ...(c.expect.month ? { month: p.startDate ? +p.startDate.slice(5, 7) : undefined } : {}) };
    const pass = !err && r?.usedModel && Object.entries(c.expect).every(([k, v]) => got[k] === v);
    out.push({ name: c.name, pass, usedModel: !!r?.usedModel, ms: Date.now() - t0, got, ...(err ? { err } : {}) });
  }
  return { model, passed: out.filter((x) => x.pass).length, of: out.length, totalMs: out.reduce((s, x) => s + x.ms, 0), cases: out };
}
