// 24/7 domain miner (GitHub Actions par chalane ke liye, local par bhi chal sakta hai).
// Run:  node miner.mjs          (MINE_MINUTES=12 default)
// Kya karta hai: NVIDIA AI se brand-naam mangwata hai + syllable generator se naam banata hai,
// DNS + Verisign RDAP se check karta hai, free naam data/found.json mein jodta hai.
// Website (docs/index.html) isi data ko dikhati hai.

import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, readdirSync } from "node:fs";
import { Resolver } from "node:dns/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildModel, coinedCandidates, friendly } from "./shortname.mjs";
import { descCandidates, shortBrandCandidates } from "./wordlist/desc-banks.mjs";
import { gunzipSync } from "node:zlib";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(here, "data");
mkdirSync(DATA, { recursive: true });
// LEN=4..10 -> sirf utne letter ki alag mining (alag files, taaki parallel jobs ke commit na takraayein). LEN nahi to purana mix mode.
const [LMIN, LMAX] = process.env.DESC ? [10, 20] : process.env.TWO ? [7, 13] : process.env.BRAND ? [6, 9] : (process.env.RANGE || "").split("-").map(Number).filter(Boolean).length === 2 ? process.env.RANGE.split("-").map(Number) : [+(process.env.LMIN || 0), +(process.env.LMAX || 0)], LEN = LMIN ? 1 : 0, W = +(process.env.WORDS || 0); // WORDS=1/2/3: naam kitne words ka // LMIN..LMAX = naam ki total letter range
const VOCAB = !!process.env.VOCAB; // VOCAB=1: sirf curated, vetted words (wordlist/brand-words.txt) se chhote, matlab-wale naam
const COINED = +(process.env.COINED || 0); // COINED=3/4/5: chhote, bolne layak, English jaise naam (invented, Hulu/Canva jaise)
const TWO = !!process.env.TWO; // TWO=1: koi bhi 2 asli English words jodo (deen + book = deenbook), check karo
const BRAND = !!process.env.BRAND; // BRAND=1: ek asli word + ek chhota bolne layak syllable (walkru, swimra, mealpo)
const DESC = !!process.env.DESC;
const SEEDED = DESC || BRAND || TWO; // in modes mein candidate list kabhi dobara nahi chalti: har checked naam yaad rakha jata hai // DESC=1: 15 categories ke lambe, matlab-wale naam (weeklymealplanner, trackmyexpense)
const [SH_K, SH_N] = (process.env.SHARD || "0/1").split("/").map(Number); // SHARD=k/n: candidate list n hisson mein, ye job k-wa hissa leta hai
const TAG = DESC ? `-d${SH_K}` : TWO ? `-t${SH_K}` : BRAND ? `-b${SH_K}` : COINED ? `-c-len${LMIN}-${LMAX}` : W ? `-${VOCAB ? "v" : "w"}${W}-len${LMIN}-${LMAX}` : LMIN ? `-len${LMIN}-${LMAX}` : "";
const F_FOUND = path.join(DATA, `found${TAG}.json`);
const F_STATS = path.join(DATA, `stats${TAG}.json`);
const F_CHECKED = path.join(DATA, `checked-ai${TAG}.txt`); // sirf AI ke diye naam

// local .env (GitHub par secrets env se aate hain)
const envFile = path.join(here, ".env");
if (existsSync(envFile)) for (const l of readFileSync(envFile, "utf8").split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const KEY = process.env.NO_AI ? "" : process.env.NVIDIA_API_KEY || ""; // NO_AI=1: sirf syllable naam (test ke liye)
let MODEL = process.env.NVIDIA_MODEL || "nvidia/llama-3.3-nemotron-super-49b-v1";
const MINUTES = +(process.env.MINE_MINUTES || 12);
const PRODUCT = process.env.PRODUCT || "an AI automation SaaS that runs a company's marketing, content and sales on autopilot";
const CONC = +(process.env.CONC || 20);
const MAXC = +(process.env.MAX_CHECKS || 0); // MAX_CHECKS=20000: is run mein itne naam check karke ruk jao (daily limit)
let runChecked = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (f, d) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return d; } };

const found = readJson(F_FOUND, []).filter((x) => !/^(Generated|Phonetic)/.test(x.cat || "")); // purane random/syllable naam hata do
const stats = Object.assign({ scanned: 0, free: found.length, runs: 0, cursor: 0, aiOk: 0, aiFail: 0, updated: "", history: {} }, readJson(F_STATS, {}));
stats.len = LMIN ? `${LMIN}-${LMAX}` : "mix"; stats.words = W || "any";
stats.runs++;
const bump = (k) => { const d = new Date().toISOString().slice(0, 10); (stats.history[d] ||= { s: 0, f: 0 })[k]++; }; // date-wise history
const have = new Set(found.map((x) => x.n));
const aiSeen = new Set(existsSync(F_CHECKED) ? readFileSync(F_CHECKED, "utf8").split(/\r?\n/).filter(Boolean) : []);

// ---------- naam ke source: (1) asli words ko jodkar brand (Mailchimp/ChatGPT/Dropbox jaisa), (2) AI ----------
const isV = (c) => "aeiou".includes(c);
function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Meaningful descriptive compounds (TripTravelingGuide / Mailchimp jaise): simple, India mein samajh aane wale words.
const TOPIC = "sales lead leads market marketing content social chat whatsapp mail brand growth customer client business outreach post campaign video blog traffic funnel pipeline deal followup message inbox store shop order review support".split(" ");
const MOD = "auto smart quick easy instant daily simple fast bright clever super total happy ready pure true prime fresh".split(" ");
const ROLE = "pilot buddy helper assistant agent manager engine booster maker studio desk hub coach mate bot worker team genie wizard factory machine guru expert planner writer sender scheduler tracker finder builder creator runner partner friend".split(" ");
const NL = String.fromCharCode(10);
const readAny = (f) => { try { const b = readFileSync(f); return (f.endsWith(".gz") ? gunzipSync(b) : b).toString("utf8"); } catch { return ""; } };
function seenFiles() { // pehle check ho chuke ya mil chuke naam (taken bhi): dobara check nahi honge
  const s = new Set(), addTxt = (t) => t.split(NL).forEach((n) => { n = n.trim(); if (n) s.add(n); }), addJson = (t) => { try { for (const x of JSON.parse(t)) if (x && x.n) s.add(x.n); } catch { /* skip */ } };
  for (const d of [path.join(here, "seed"), DATA]) if (existsSync(d)) for (const f of readdirSync(d)) {
    if (f.startsWith("seen") && f.endsWith(".txt")) addTxt(readAny(path.join(d, f)));
    else if (/^found.*[.]json([.]gz)?$/.test(f) && (d !== DATA || /^found-[dbt]/.test(f))) addJson(readAny(path.join(d, f)));
  }
  return s;
}
const done = SEEDED ? seenFiles() : new Set();
const F_SEEN = path.join(DATA, `seen${TAG}.txt`), seenBuf = []; // is run mein check hue naam (save() mein file mein jodte hain)
const learned = (() => { try { return JSON.parse(readFileSync(path.join(DATA, "banks.json"), "utf8")).cats || {}; } catch { return {}; } })();
const hashOf = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };
const brandWords = () => { try { const t = readFileSync(path.join(here, "wordlist", "brand-words.txt"), "utf8"), out = []; for (const h of ["nature", "animals"]) { const i = t.indexOf("# --- " + h); if (i < 0) continue; const j = t.indexOf("# ---", i + 5); out.push(...t.slice(i, j < 0 ? undefined : j).split(NL).filter((l) => !l.startsWith("#")).join(" ").split(/\s+/).filter(Boolean)); } return out; } catch { return []; } };
// ---- TWO mode: koi bhi 2 aam English words (words.txt ke top words) jodkar naam ----
const BAN = /(sex|porn|nude|naked|rape|fuck|shit|cunt|nazi|slut|whore|dick|cock|penis|vagina|anal|boob|tits|piss|poop|fart|kill|dead|death|blood|murder|suicide|cancer|terror|bomb|drug|slave|hate|hell|damn|scam|fraud|abuse|racist|gay|jew|negro|nigg)/;
const FUNC = new Set("the and for but not you all any can had her was one our out day get has him his how man new now old see two way who boy did its let put say she too use that with have this from they will would could might shall there their what about which when your said each make like time very just than them been more some into only other then these over such also back after first well even most much many must where those both here down should because being through while does done doing going gets goes".split(" "));
// Names of people and places are not product words: leave them out
const NAMES = new Set("john mary tom joe jack anna david james paul peter mark michael robert william george henry jane lisa linda susan sarah emma anne ben dan sam max alex kim lee ray roy ted tim bob bill jim jon don ron ian ann amy ada eva eve ivy joy kate katie nick nancy helen betty carol dave steve scott brian kevin jason chris adam andy carl eric frank gary harry jerry larry terry tony paris texas india china japan korea russia africa europe asia london tokyo berlin rome spain italy france cuba peru chile egypt iran iraq israel syria turkey greece sweden norway poland brazil mexico canada texas utah ohio iowa idaho kansas maine york jersey boston dallas miami denver chicago vegas phoenix seattle atlanta austin muslim jewish arab asian christ jesus allah god bible church pope".split(" "));
const POOR = new Set("behalf surely sought easier equal accept began fetish moore phil likely rather indeed within beyond across toward until upon whom whose maybe quite either neither though although unless whether already almost always never often seldom ever perhaps thus hence".split(" "));
function twoWordCandidates(count) {
  const raw = readAny(path.join(here, "wordlist", "words.txt")).split(NL).map((w) => w.trim().toLowerCase()), all = new Set(raw);
  const ok = (w) => /^[a-z]{3,7}$/.test(w) && !FUNC.has(w) && !NAMES.has(w) && !POOR.has(w) && !BAN.test(w) && !/(ing|ed|ly)$/.test(w) && !(w.endsWith("s") && all.has(w.slice(0, -1)));
  const common = raw.slice(0, 6000).filter((w) => /^[a-z]{3,6}$/.test(w) && ok(w));
  const txt = readAny(path.join(here, "wordlist", "brand-words.txt")), curated = [...new Set(txt.split(NL).filter((l) => !l.startsWith("#")).join(" ").split(/\s+/).map((w) => w.toLowerCase()).filter((w) => /^[a-z]{3,7}$/.test(w) && ok(w)))];
  const out = new Map(); let guard = 0;
  while (out.size < count && guard++ < count * 40) {
    const a = curated[Math.floor(Math.random() * curated.length)], c = Math.random() < 0.8 ? common[Math.floor(Math.random() * common.length)] : curated[Math.floor(Math.random() * curated.length)];
    const flip = Math.random() < 0.5, x = flip ? a : c, y = flip ? c : a, n = x + y; // har naam mein ek saaf curated word
    if (x === y || n.length < 7 || n.length > 13 || x.includes(y) || y.includes(x) || /(.)\1\1/.test(n) || BAN.test(n) || done.has(n) || out.has(n)) continue;
    out.set(n, { n, cat: "Two English words", p: x + "+" + y });
  }
  return [...out.values()];
}
const PAIRS = (() => {
  if (SEEDED) { // deterministic shuffle, phir shard (naam ke hash se, taaki do shard kabhi ek naam na lein)
    if (TWO) return twoWordCandidates((MAXC || 20000) + 4000).map((x) => [x.n, "", { cat: x.cat, topic: "", p: x.p }]); // naye random jode (done mein jo hain unhe chhod kar)
    const arr = (DESC ? descCandidates(learned) : shortBrandCandidates(learned, brandWords())).filter((x) => !done.has(x.n)), rnd = mulberry(20261114);
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr.filter((x) => hashOf(x.n) % SH_N === SH_K).map((x) => [x.n, "", { cat: x.cat, topic: x.topic, p: x.p }]);
  }
  if (!LMIN) return [];
  const out = new Map(), fit = (n) => n.length >= LMIN && n.length <= LMAX && !/i$/.test(n);
  if (COINED) { // trigram model: English jaise bolne wale chhote naam, sabse "English jaisa" pehle
    const model = buildModel(path.join(here, "wordlist", "words.txt"));
    const rnd = mulberry(20261110 + COINED * 131);
    return coinedCandidates(model, COINED, rnd, COINED <= 4 ? 80000 : 150000).map((n) => [n, ""]);
  }
  if (VOCAB) { // curated words: adjective + noun, nature + nature/place, adjective + nature + noun (jaise boldfalcon, oakfield, bluesunhill)
    const txt = readFileSync(path.join(here, "wordlist", "brand-words.txt"), "utf8");
    const sect = (h) => { const i = txt.indexOf("# --- " + h); if (i < 0) return []; const j = txt.indexOf("# ---", i + 5); return txt.slice(i, j < 0 ? undefined : j).split(/\r?\n/).filter((l) => !l.startsWith("#")).join(" ").split(/\s+/).filter((w) => /^[a-z]{3,8}$/.test(w)); };
    const ADJ = new Set(sect("quality")), NAT = new Set([...sect("nature"), ...sect("animals")]), PEO = new Set(sect("business and people")), PLA = new Set(sect("places and objects"));
    const NOUN = [...new Set([...NAT, ...PEO, ...PLA])].filter((w) => !ADJ.has(w)), NATP = [...NAT, ...PLA];
    const put = (parts) => { const n = parts.join(""); if (fit(n) && new Set(parts).size === parts.length && !out.has(n)) out.set(n, parts.join(" + ")); };
    if (W === 2) { for (const a of ADJ) for (const b of NOUN) put([a, b]); for (const a of NAT) for (const b of NATP) put([a, b]); }
    else if (W === 3 && LMAX <= 11) { for (const a of ADJ) for (const b of NAT) { if (a.length + b.length + 3 > LMAX) continue; for (const c of NOUN) put([a, b, c]); } }
    const arr = [...out], rnd = mulberry(20261110 + LMIN * 31 + W * 97);
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  if (W === 1) { // 1 asli dictionary word (common pehle)
    const f = path.join(here, "wordlist", "words.txt");
    if (existsSync(f)) readFileSync(f, "utf8").split(/\r?\n/).filter(Boolean).forEach((n) => { if (fit(n)) out.set(n, "dictionary word"); });
    return [...out];
  }
  const add = (parts) => { const n = parts.join(""); if ((!W || parts.length === W) && fit(n) && new Set(parts).size === parts.length && !out.has(n)) out.set(n, parts.join(" + ")); };
  for (const c of ROLE) {
    if (W !== 3) { for (const a of TOPIC) add([a, c]); for (const b of MOD) add([b, c]); }
    if (W !== 2) { for (const b of MOD) for (const a of TOPIC) add([b, a, c]); for (const a of TOPIC) for (const a2 of TOPIC) add([a, a2, c]); }
  }
  if (W !== 3) { for (const b of MOD) for (const a of TOPIC) add([b, a]); for (const a of TOPIC) for (const a2 of TOPIC) add([a, a2]); }
  const arr = [...out], rnd = mulberry(20261109 + LMIN + W * 97);
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
})();

// Purani galti theek karo: list baar-baar ghumne se "scanned" phool gaya tha. Asli (unique) ginti = list ki lambai.
if (SEEDED) stats.cursor = 0; // list har run mein taza banti hai (checked naam hat chuke hote hain)
if (process.env.DRY) { console.log(`DRY: ${PAIRS.length} naye candidates (done set: ${done.size})`); console.log(PAIRS.slice(0, 20).map((x) => x[0]).join(" ")); process.exit(0); }
if (PAIRS.length && !SEEDED && stats.cursor >= PAIRS.length && !stats.unique) {
  const f = PAIRS.length / Math.max(stats.scanned, 1);
  if (f < 1) { for (const h of Object.values(stats.history || {})) h.s = Math.round(h.s * f); stats.scanned = PAIRS.length; }
  stats.unique = PAIRS.length; stats.cursor = PAIRS.length;
  console.log(`Migration: scanned ko asli unique ginti (${PAIRS.length}) par laya gaya`);
}

const THEMES = [
  ["AI: Powerful words", "powerful, strong words (like Forge, Prime, Titan, Apex)"],
  ["AI: Action words", "action words / verbs (like Bolt, Swift, Spark, Launch)"],
  ["AI: Creative words", "creative, imaginative real words (like Muse, Prism, Canvas, Ember)"],
  ["AI: Nature-inspired", "nature-inspired real words (like Oasis, Cedar, Breeze, Falcon)"],
  ["AI: Technology words", "technology-related real words (like Pulse, Vector, Signal, Orbit)"],
];

// sirf AI ke naamon ke liye halka filter (dictionary words pe nahi lagta)
function looksBrand(n) {
  if (/[^aeiouy]{6,}/.test(n)) return false;
  if (/(ovich|vich|ovna|skiy|shch|zhk|zhn|vsk|tsk|ova$|eva$|iy$|yev|yov|ski$)/.test(n)) return false;
  if (/q(?!u)/.test(n)) return false;
  return true;
}

// ---------- model auto-select: tez + achha (chhota/medium instruct pehle, slow ultra/reasoning peeche) ----------
let RANKED = null;
async function loadModels() {
  if (RANKED) return RANKED;
  RANKED = [];
  try {
    const r = await fetch("https://integrate.api.nvidia.com/v1/models", { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30000) });
    const ids = (await r.json()).data.map((m) => m.id).filter((id) => /nemotron|llama|mistral|qwen|gemma|deepseek|phi|granite/i.test(id) && !/embed|rerank|vision|guard|safety|reward|parse|clip|retriev|code|math|translate|vila|ocr|asr|tts|arctic|-vl|vl-/i.test(id));
    const size = (id) => { const m = id.match(/(\d+(?:\.\d+)?)b/i); return m ? +m[1] : 50; };
    const cost = (id) => { let c = Math.abs(Math.log(size(id) / 50)); if (/ultra|r1|reason|think|405b|235b|480b|550b|253b/i.test(id)) c += 3; if (size(id) < 8) c += 3; if (/instruct|chat/i.test(id)) c -= 0.3; return c; };
    RANKED = ids.sort((x, y) => cost(x) - cost(y)).slice(0, 20);
    console.log("Model order:", RANKED.join(" > "));
  } catch (e) { console.log("Model list fail:", e.message); }
  return RANKED;
}

// User ki di hui live NVIDIA models: text-naming ke liye theek pehle, baaki (vision/guard/translate/etc) aakhir mein
const PREFER = ["nvidia/nemotron-3.5-bolt", "nvidia/nemotron-3-nano-omni", "z.ai/glm-5-3-flash", "meta/muse-glimmer-30b", "google/gemma-4-31b-it", "deepseek-ai/deepseek-v4.1-flash"];
const ODD = ["nvidia/riva-translate-4b-instruct-v2", "nvidia/ising-calibration-1.5-31b", "nvidia/cosmos3-nano-reasoner", "nvidia/kumo-relational01", "meta/llama-3.2-90b-vision-instruct", "meta/llama-guard-4-12b"];
let round = 0;
async function aiBatch() {
  if (!KEY || Date.now() > deadline - 5 * 60000) return [];
  const [cat, desc] = THEMES[(stats.runs + round++) % THEMES.length];
  const avoid = [...aiSeen].slice(-150).join(", ") || "none";
  let prompt = `Act as an expert brand naming strategist for global technology companies and startups.
Product: ${PRODUCT}.
Give 50 brand names for a modern technology company. Category: ${desc}.
Inspiration: TripTravelingGuide, ChatGPT, Mailchimp, Dropbox, Salesforce, Facebook, Pinterest, Zapier.
Requirements:
- Lowercase a-z, total ${LMIN ? LMIN + " to " + LMAX : "8 to 16"} letters.
- Made of ${W ? "EXACTLY " + W + " real English word" + (W > 1 ? "s joined" : "") : "TWO or THREE simple, real English words joined"} (like TripTravelingGuide, Mailchimp, Dropbox, ChatGPT, Salesforce). Every part must be a common English word that Indian users already know.
- Must NOT end in -i, -pe, -di, -ve or any made-up syllable; end on a real word.
- Easy to say and spell for Indian English speakers; people should instantly understand it. Bold, modern, memorable, professional.
Strictly avoid: random letter strings (like Vomepo, Zokati, Vavodo), invented fantasy words, difficult spellings, foreign-sounding names, and generic use of Tech, Digital, AI, Solutions, Systems.
Do NOT repeat: ${avoid}
Reply with ONLY a JSON array of objects: [{"n":"name","p":"the words joined by + (example: wide+open+sky)","m":"short plain-English meaning"}]`;
  if (LMAX && LMAX <= 6) { // chhote naam: AI se invented-but-natural brandable naam (Hulu, Canva, Groq jaise)
    prompt = `You are a brand naming expert. Product: ${PRODUCT}.
Give 60 SHORT brand-name candidates for a .com domain, each EXACTLY ${LMIN === LMAX ? LMIN : LMIN + " to " + LMAX} letters, lowercase a-z only.
Style: invented or real-word names that sound natural in English and are easy to say for Indian English speakers, like Hulu, Uber, Nike, Zoom, Canva, Groq, Slack, Lyft, Zapier, Tumblr. Use soft vowels, at most 2 syllables, and a strong first sound.
Strictly avoid: plain common dictionary words (they are all taken), random letter strings, hard consonant clusters, Russian, Slavic or Hindi-sounding names, and endings like -ov, -ova, -ski, -ino, -ora, -pe, -di, -ve, -i.
Do NOT repeat: ${avoid}
Reply with ONLY a JSON array of objects: [{"n":"name","m":"short note on the sound or idea"}]`;
  }
  const list = await loadModels();
  const tryModels = [...new Set([process.env.FORCE_MODEL && process.env.NVIDIA_MODEL, stats.goodModel, ...PREFER, ...list, ...ODD, process.env.NVIDIA_MODEL].filter(Boolean))].filter((m) => !(stats.bad || []).includes(m) && ((stats.slow || {})[m] || 0) < 2);
  let slowFails = 0;
  for (const model of tryModels) {
    if (slowFails >= 4) break; // 4 slow/timeout ke baad is round ko chhod do
    try {
      const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, temperature: 1.0, max_tokens: 4000, messages: [{ role: "user", content: prompt }] }),
        signal: AbortSignal.timeout(100000),
      });
      if (!res.ok) { if ([400, 403, 404, 410, 422].includes(res.status)) { (stats.bad ||= []).push(model); console.log("Model chalta nahi, skip:", model, res.status); continue; } throw new Error("HTTP " + res.status); }
      const j = await res.json(); const ch = j.choices?.[0]?.message;
      const text = ch?.content || ch?.reasoning_content || "";
      let arr = []; const m = text.match(/\[[\s\S]*\]/);
      if (m) try { arr = JSON.parse(m[0]); } catch {}
      if (!arr.length) arr = [...text.matchAll(/"([A-Za-z]{4,12})"/g)].map((x) => x[1]);
      const out = [];
      for (const raw of arr) {
        const nm = typeof raw === "object" && raw ? raw.n || raw.name : raw, mean = typeof raw === "object" && raw ? String(raw.m || raw.meaning || "").slice(0, 90) : "", parts = typeof raw === "object" && raw ? String(raw.p || "").toLowerCase().replace(/[^a-z+]/g, "") : "";
        const n = String(nm || "").toLowerCase().trim().replace(/\.com$/, "");
        if (!(LMIN ? n.length >= LMIN && n.length <= LMAX && /^[a-z]+$/.test(n) : /^[a-z]{8,16}$/.test(n)) || aiSeen.has(n)) continue;
        aiSeen.add(n); appendFileSync(F_CHECKED, n + "\n");
        if (looksBrand(n)) out.push({ n, cat, m: mean, ...(parts.split("+").join("") === n && parts.includes("+") ? { p: parts } : {}) });
      }
      if (out.length) { stats.aiOk++; stats.goodModel = MODEL = model; if (stats.slow) delete stats.slow[model]; return out; }
      console.log("AI khali/filter:", model);
    } catch (e) { slowFails++; stats.slow ||= {}; stats.slow[model] = (stats.slow[model] || 0) + 1; console.log("AI fail:", model, e.message); if (stats.goodModel === model) stats.goodModel = ""; }
  }
  stats.aiFail++;
  return [];
}
function dictBatch(k = 60) { // list sirf ek baar chalti hai: khatam hone par khali (pehle modulo se wahi naam baar-baar check hote the)
  const out = [];
  while (out.length < k && stats.cursor < PAIRS.length) {
    const [n, m, x] = PAIRS[stats.cursor++];
    if (done.has(n)) continue;
    out.push({ n, cat: x ? x.cat : COINED ? `Coined ${COINED}-letter` : VOCAB ? `Curated ${W}-word (${LMIN}-${LMAX} letter)` : W === 1 ? `1-word dictionary (${LMIN}-${LMAX} letter)` : `${W || "2-3"}-word compound (${LMIN}-${LMAX} letter)`, m, ...(x ? { topic: x.topic, p: x.p } : {}) });
  }
  return out;
}

// ---------- check ----------
const resolver = new Resolver({ timeout: 3000, tries: 2 });
resolver.setServers(["1.1.1.1", "8.8.8.8"]);
async function dnsHas(d) { try { await resolver.resolveNs(d); return true; } catch (e) { return e.code === "ENOTFOUND" ? false : e.code === "ENODATA" ? true : null; } }
async function registry(n) {
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(`https://rdap.verisign.com/com/v1/domain/${n}.com`, { headers: { Accept: "application/rdap+json" }, signal: AbortSignal.timeout(15000) });
      if (r.status === 404) return "free"; if (r.status === 200) return "taken";
      await sleep(r.status === 429 ? 4000 * (i + 1) : 1500);
    } catch { await sleep(1500); }
  }
  return "unknown";
}
function score(n, cat) {
  let sc = cat.startsWith("Two English") ? 86 : cat.startsWith("Short brand") ? 88 : cat.startsWith("AI") ? 92 : cat.startsWith("Coined") ? 85 : cat.startsWith("Curated") ? 80 : 72;
  sc -= Math.abs(n.length - 11) * 1.5; if (/[xzqj]/.test(n)) sc -= 3; return Math.round(sc);
}
function save() {
  if (SEEDED && seenBuf.length) { appendFileSync(F_SEEN, seenBuf.join(NL) + NL); seenBuf.length = 0; }
  stats.free = found.length; stats.updated = new Date().toISOString(); stats.model = MODEL;
  writeFileSync(F_FOUND, JSON.stringify(found)); writeFileSync(F_STATS, JSON.stringify(stats, null, 1));
}

// ---------- main ----------
const t0 = Date.now(), deadline = t0 + MINUTES * 60000;
let sinceSave = 0, newFree = 0;
console.log(`Miner shuru: ${MINUTES} min, model=${MODEL}, AI key ${KEY ? "hai" : "NAHI"}, compound candidates=${PAIRS.length}, pehle se free=${found.length}`);
async function worker(queue) {
  while (queue.length && Date.now() < deadline && !(MAXC && runChecked >= MAXC)) {
    const { n, cat, m, p: pp, topic: tp } = queue.shift();
    if (have.has(n)) continue;
    const dns = await dnsHas(`${n}.com`);
    const r = dns === true ? "taken" : await registry(n);
    if (r === "unknown") continue;
    stats.scanned++; runChecked++; sinceSave++; bump("s"); if (SEEDED) seenBuf.push(n);
    if (r === "free") { have.add(n); found.push({ n, cat, s: score(n, cat), t: new Date().toISOString().slice(0, 10), ...(m ? { m } : {}), ...(pp ? { p: pp } : {}), ...(tp ? { topic: tp } : {}) }); newFree++; bump("f"); console.log("FREE", n + ".com", `(${cat})`); }
    if (sinceSave >= 300) { sinceSave = 0; save(); }
    await sleep(60);
  }
}
while (Date.now() < deadline && !(MAXC && runChecked >= MAXC)) {
  let batch = await aiBatch();
  batch = [...batch, ...dictBatch(batch.length ? 40 : 120)];
  if (!batch.length) { console.log(PAIRS.length ? "Candidate list poori ho gayi (sab check ho chuke): ye job ab naya kuch nahi karega." : "Is job ke liye kuch nahi bacha."); break; }
  await Promise.all(Array.from({ length: CONC }, () => worker(batch)));
  console.log(`scanned ${stats.scanned} | free total ${found.length} (is run mein +${newFree})`);
}
save();
console.log(`Khatam. Is run mein +${newFree} free. Total free ${found.length}, scanned ${stats.scanned}`);
