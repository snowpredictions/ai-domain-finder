// Drop Watch: chhote .com (2, 3 aur bolne layak 4 letter) hamesha dekhta rehta hai.
// - har naam ke liye registry (RDAP) se expiry date + status yaad rakhta hai
// - jo naam expire hone wale / pending-delete / redemption mein hain unhe baar-baar check karta hai
// - jo naam free mil jaye use data/found-watch-<k>.json mein likhta hai (site par dikhega) aur nayi file se alert banta hai
// Run: SHARD=0/3 MINE_MINUTES=20 node watch.mjs     (GitHub Actions mein 3 parallel jobs)

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(here, "data");
mkdirSync(DATA, { recursive: true });
const [K, N] = (process.env.SHARD || "0/1").split("/").map(Number);
const MINUTES = +(process.env.MINE_MINUTES || 12), CONC = +(process.env.CONC || 10);
const F_STATE = path.join(DATA, `watch-${K}.json`), F_FOUND = path.join(DATA, `found-watch-${K}.json`), F_NEW = path.join(DATA, `watch-new-${K}.txt`);
const readJson = (f, d) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return d; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- jo naam dekhne hain ----
const L = "abcdefghijklmnopqrstuvwxyz", V = "aeiou", C = [...L].filter((c) => !V.includes(c));
const all = [];
for (const a of L) for (const b of L) all.push(a + b);                                  // 2 letters (676)
for (const a of L) for (const b of L) for (const c of L) all.push(a + b + c);           // 3 letters (17,576)
for (const a of C) for (const b of V) for (const c of C) for (const d of V) all.push(a + b + c + d); // CVCV: lumo, kemi ...
for (const a of V) for (const b of C) for (const c of V) for (const d of C) all.push(a + b + c + d); // VCVC: abel, omar ...
for (const a of C) for (const b of V) for (const c of V) for (const d of C) all.push(a + b + c + d); // CVVC: boom, leaf ...
const mine = all.filter((_, i) => i % N === K);

const state = readJson(F_STATE, {});            // n -> { e: "2027-05-23", s: "pd|rp|ar", c: minutes-since-epoch of last check }
const found = readJson(F_FOUND, []);
const have = new Set(found.map((x) => x.n));
const nowMin = () => Math.floor(Date.now() / 6e4);
const today = new Date().toISOString().slice(0, 10), soonDate = new Date(Date.now() + 45 * 864e5).toISOString().slice(0, 10);

// kitne minute baad dobara check hona chahiye
function interval(rec) {
  if (!rec) return 0;
  if (/pd|rp/.test(rec.s || "")) return 30;                       // pending delete / redemption: har cycle
  if (rec.e && rec.e <= soonDate) return 240;                      // 45 din ke andar expire: har 4 ghante
  return 7 * 1440;                                                 // baaki: hafte mein ek baar
}
const due = mine.map((n) => ({ n, rec: state[n], over: state[n] ? nowMin() - state[n].c - interval(state[n]) : 1e9 })).filter((x) => x.over >= 0);
due.sort((a, b) => (b.rec ? (/pd|rp/.test(b.rec.s || "") ? 2 : 0) : 1) - (a.rec ? (/pd|rp/.test(a.rec.s || "") ? 2 : 0) : 1) || b.over - a.over);
console.log(`Watch ${K}/${N}: ${mine.length} naam, abhi check karne layak ${due.length}`);

function flags(status) {
  const t = (status || []).map((s) => String(s).toLowerCase()).join(",");
  return [/pending delete/.test(t) ? "pd" : "", /redemption/.test(t) ? "rp" : "", /auto renew/.test(t) ? "ar" : ""].filter(Boolean).join("|");
}
async function check(n) {
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(`https://rdap.verisign.com/com/v1/domain/${n}.com`, { headers: { Accept: "application/rdap+json" }, signal: AbortSignal.timeout(15000) });
      if (r.status === 404) return { free: true };
      if (r.status === 200) { const j = await r.json(); const ev = (j.events || []).find((e) => e.eventAction === "expiration"); return { e: ev ? String(ev.eventDate).slice(0, 10) : "", s: flags(j.status) }; }
      await sleep(r.status === 429 ? 4000 * (i + 1) : 1500);
    } catch { await sleep(1500); }
  }
  return null;
}

const deadline = Date.now() + MINUTES * 60000;
let done = 0, newFree = 0, idx = 0, sinceSave = 0; const fresh = []; // is run mein mile free naam (alert ke liye)
const save = () => { writeFileSync(F_STATE, JSON.stringify(state)); writeFileSync(F_FOUND, JSON.stringify(found)); };
async function worker() {
  while (idx < due.length && Date.now() < deadline) {
    const { n } = due[idx++];
    const r = await check(n); if (!r) continue;
    done++; sinceSave++;
    if (r.free) {
      delete state[n];
      if (!have.has(n)) { have.add(n); found.push({ n, cat: "Short .com (2-4 letters)", s: 100, t: today, m: "" }); newFree++; fresh.push(n + ".com"); console.log("FREE", n + ".com"); }
    } else { const prev = state[n]; state[n] = { e: r.e, s: r.s, c: nowMin(), sd: prev && prev.s === r.s && prev.sd ? prev.sd : today }; } // sd = jis din ye status pehli baar dikha (girne ki date nikalne ke liye)
    if (sinceSave >= 300) { sinceSave = 0; save(); }
    await sleep(40);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
save();
if (fresh.length) writeFileSync(F_NEW, fresh.join("\n") + "\n");
const soon = Object.entries(state).filter(([, v]) => /pd|rp/.test(v.s || "") || (v.e && v.e <= soonDate)).length;
console.log(`Khatam: ${done} check, ${newFree} naye free. Watch mein ${Object.keys(state).length} registered, ${soon} jaldi expire/drop wale.`);
