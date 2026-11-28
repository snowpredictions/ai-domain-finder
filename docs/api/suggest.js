// POST /api/suggest   body: { q: "describe your business or idea" }
// AI ek baar business samajhta hai (topic, keywords, related words, naam ke idea). Asli availability check browser karta hai.
// Vercel env vars (project settings): NVIDIA_API_KEY (zaroori) aur optional ANTHROPIC_API_KEY (ho to Claude pehle use hoga).
// Key kabhi repo mein nahi: sirf Vercel environment variable mein.

const TOPICS = ["biz", "sales", "ai", "social", "content", "shop", "nature", "power", "finance", "health", "fitness", "food", "travel", "edu", "pets", "home", "music", "realestate", "freelance"];
const NV_MODELS = (process.env.AI_MODELS || "nvidia/nemotron-3.5-bolt-e4b,nvidia/nemotron-3.5-lightning-30b-a3b").split(",").map((s) => s.trim()).filter(Boolean);
const cache = new Map(), hits = new Map();
const LIMIT = 12, WINDOW = 10 * 60 * 1000; // ek IP se 10 minute mein 12 requests

const word = (w) => String(w || "").toLowerCase().replace(/[^a-z]/g, "");
const uniq = (a) => [...new Set(a)];

function prompt(q) {
  return `You are a domain-name strategist. A user describes a business or idea. Understand what the business really does, who it serves and what words customers use.
Return ONLY one JSON object, no markdown, with these keys:
"summary": under 12 words, plain English, what the business is.
"topics": up to 3 ids chosen ONLY from [${TOPICS.join(", ")}].
"keywords": 6 to 10 single lowercase English words at the heart of the business (nouns first).
"related": 8 to 12 more single lowercase words, synonyms and neighbouring ideas customers might use.
"style": one of "descriptive" (says what it does), "brandable" (short catchy real-word pair) or "short".
"ideas": 12 .com name ideas, lowercase a-z only, 7 to 18 letters, each made of 1 to 3 real English words, easy to spell and say, no hyphens, no numbers, no existing famous brands. Mix descriptive names and brandable names.
User description: """${q}"""`;
}

function parse(text) {
  const m = String(text || "").match(/\{[\s\S]*\}/); if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}
function clean(o, q) {
  if (!o || typeof o !== "object") return null;
  const words = (a, min, max, cap) => uniq((Array.isArray(a) ? a : []).map(word).filter((w) => w.length >= min && w.length <= max)).slice(0, cap);
  const keywords = words(o.keywords, 3, 18, 12), related = words(o.related, 3, 18, 20).filter((w) => !keywords.includes(w));
  const ideas = words(o.ideas, 7, 22, 45);
  if (keywords.length < 2) return null;
  return {
    summary: String(o.summary || "").replace(/[^\w\s,'&-]/g, "").trim().slice(0, 90) || q.slice(0, 60),
    topics: uniq((Array.isArray(o.topics) ? o.topics : []).map(word).filter((t) => TOPICS.includes(t))).slice(0, 3),
    keywords, related, ideas,
    style: ["descriptive", "brandable", "short"].includes(o.style) ? o.style : "descriptive",
  };
}

async function viaAnthropic(q) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5", max_tokens: 700, temperature: 0.5, messages: [{ role: "user", content: prompt(q) }] }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error("anthropic " + r.status);
  const j = await r.json(); return parse(((j.content || [])[0] || {}).text);
}
async function viaNvidia(q) {
  for (const model of NV_MODELS) {
    try {
      const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST", headers: { Authorization: "Bearer " + process.env.NVIDIA_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ model, max_tokens: 700, temperature: 0.5, messages: [{ role: "user", content: prompt(q) }] }),
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) continue;
      const j = await r.json(), m = (j.choices && j.choices[0] && j.choices[0].message) || {};
      const o = parse(m.content) || parse(m.reasoning_content || m.reasoning);
      if (o) return o;
    } catch { /* agla model */ }
  }
  return null;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "method" }); }
  let body = req.body; if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const q = String((body && body.q) || "").replace(/\s+/g, " ").trim().slice(0, 400);
  if (q.length < 8) return res.status(400).json({ error: "short", message: "Please describe your business in a few words." });
  if (!process.env.NVIDIA_API_KEY && !process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: "ai_unavailable" });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "x", now = Date.now();
  const mine = (hits.get(ip) || []).filter((t) => now - t < WINDOW);
  if (mine.length >= LIMIT) return res.status(429).json({ error: "rate", message: "Too many searches. Please try again in a few minutes." });

  const key = q.toLowerCase();
  if (cache.has(key) && now - cache.get(key).t < 30 * 60 * 1000) return res.status(200).json({ ok: true, cached: true, ...cache.get(key).v });
  mine.push(now); hits.set(ip, mine); if (hits.size > 5000) hits.clear();

  let out = null;
  try { if (process.env.ANTHROPIC_API_KEY) out = clean(await viaAnthropic(q).catch(() => null), q); } catch { /* fallback */ }
  if (!out && process.env.NVIDIA_API_KEY) out = clean(await viaNvidia(q), q);
  if (!out) return res.status(502).json({ error: "ai_failed" });
  if (cache.size > 500) cache.clear();
  cache.set(key, { t: now, v: out });
  return res.status(200).json({ ok: true, ...out });
};
