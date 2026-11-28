// Static SEO pages banata hai (docs/ mein): category pages, research page, legal pages, robots.txt, sitemap.xml, llms.txt.
// Kyun: site ek JS app hai; Google aur AI crawlers (GPTBot, PerplexityBot, ClaudeBot) JavaScript nahi chalate, isliye unhe asli HTML chahiye.
// Run:   node build-seo.mjs                       (live index se data leta hai)
//        node build-seo.mjs --data path/all.json  (local file se)
//        SITE=https://untakendomain.com node build-seo.mjs
// Names jab bhi purane lage dobara chalao (har hafte) aur push karo; lastmod date khud badal jati hai.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATS } from "./seo/copy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.join(here, "docs");
const SITE = (process.env.SITE || "https://untakendomain.com").replace(/\/$/, "");
const NAME = "untakendomain.com";
const REPO = "https://github.com/Samiullislam09/AI-Domain-Finder";
const CONTACT_EMAIL = "heysamiul09@gmail.com"; // contact form messages are delivered here (via formsubmit.co)
const today = new Date().toISOString().slice(0, 10);
const IBASE = "https://raw.githubusercontent.com/Samiullislam09/AI-Domain-Finder/index/";
const arg = (k) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : ""; };

// ---- data ----
let all;
const local = arg("data");
if (local) all = JSON.parse(readFileSync(local, "utf8"));
else if (existsSync(path.join(DOCS, "data", "all.json.gz"))) all = JSON.parse(gunzipSync(readFileSync(path.join(DOCS, "data", "all.json.gz"))).toString());
else { const r = await fetch(IBASE + "all.json.gz"); if (r.ok) all = JSON.parse(gunzipSync(Buffer.from(await r.arrayBuffer())).toString()); else all = await (await fetch(IBASE + "all.json")).json(); }
const TOPIC_IDS = ["biz", "sales", "ai", "social", "content", "shop", "nature", "power", "finance", "health", "fitness", "food", "travel", "edu", "pets", "home", "music", "realestate", "freelance", "other"];
const items = all.items.map((t) => ({ n: t[0], cat: all.cats[t[1]], t: t[3], p: t[5], mask: t[6], q: t[7] || 0, rand: t[8] === 1, dict: t[9] === 1 }));
console.log("names:", items.length);

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const n0 = (v) => v.toLocaleString("en-US");
const write = (rel, body) => { const f = path.join(DOCS, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, body); };
const url = (p) => SITE + p;

function pick(topicIdx, count) { // best names for a topic: meaningful descriptive names first (they say what the product does), then other clean names
  const bit = 1 << topicIdx, base = items.filter((x) => (x.mask & bit) && !x.rand && x.n.length <= 20 && !/gig|ads/.test(x.n));
  const isDesc = (x) => /^Descriptive/.test(x.cat);
  const byQ = (a, b) => b.q - a.q || a.n.length - b.n.length || a.n.localeCompare(b.n), byShort = (a, b) => a.n.length - b.n.length || b.q - a.q || a.n.localeCompare(b.n);
  const pool = [...base.filter(isDesc).sort(byShort), ...base.filter((x) => !isDesc(x)).sort(byQ)];
  const out = [], used = new Map();
  for (const x of pool) {
    const parts = (x.p || x.n).split("+"), key = parts[0], key2 = parts[parts.length - 1];
    if ((used.get(key) || 0) >= 2 || (used.get(key2) || 0) >= 3) continue;
    used.set(key, (used.get(key) || 0) + 1); used.set(key2, (used.get(key2) || 0) + 1); out.push(x); if (out.length >= count) break;
  }
  return out;
}
const countTopic = (i) => items.filter((x) => x.mask & (1 << i)).length;

// ---- shared layout ----
const ICON = {
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  out: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
};
const ic = (k, cls = "") => '<svg class="ic ' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + "</svg>";
const NAV = [["/", "Find names"], ["/domain-names", "Categories"], ["/research/short-com-availability", "Research"], ["/about", "About"], ["/contact", "Contact"]];
const FOOT_CATS = ["food-and-recipe", "travel", "finance-and-budget", "freelance-and-invoicing", "business-and-startup", "ai-and-automation"];
const logo = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#673de6"/><path d="M7 8.5v9a6 6 0 0 0 12 0v-9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="24.3" cy="23.5" r="2.1" fill="#fff"/></svg>';
function footer() {
  const col = (h, links) => '<nav class="f-col" aria-label="' + h + '"><h2>' + h + "</h2>" + links.map(([u, l]) => '<a href="' + u + '">' + l + "</a>").join("") + "</nav>";
  return '<footer class="foot"><div class="foot-in"><div class="f-brand"><a class="brand" href="/">' + logo + "<span>" + NAME + "</span></a><p>Brand-ready .com names that are still unregistered, checked against the live .com registry and refreshed all day.</p></div>" +
    col("Product", [["/", "Find names"], ["/?tab=drops", "Drop watch"], ["/domain-names", "All categories"], ["/research/short-com-availability", "Short .com research"]]) +
    col("Popular categories", CATS.filter((c) => FOOT_CATS.includes(c.slug)).map((c) => ["/domain-names/" + c.slug, c.name])) +
    col("Company", [["/about", "About"], ["/contact", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/disclaimer", "Disclaimer"]]) +
    '</div><div class="foot-bar"><p>&copy; ' + new Date().getFullYear() + " " + NAME + '. All rights reserved.</p><p>Names are suggestions, not legal or trademark advice.</p></div></footer>';
}
function page({ title, desc, p, h1, body, ld = [], crumbs = [], noindex = false, type = "website", narrow = false }) {
  const canon = url(p === "/" ? "/" : p);
  const bc = crumbs.length ? [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ...crumbs].map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: url(u) })) }] : [];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon}">
<link rel="alternate" hreflang="en" href="${canon}">
<link rel="alternate" hreflang="x-default" href="${canon}">
<meta name="robots" content="${noindex ? "noindex,follow" : "index,follow,max-image-preview:large,max-snippet:-1"}">
<meta name="theme-color" content="#673de6">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canon}">
<meta property="og:image" content="${SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/seo.css">
${[...bc, ...ld].map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join("\n")}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="top-in"><a class="brand" href="/">${logo}<span>${NAME}</span></a><nav aria-label="Main">${NAV.map(([h, l]) => `<a href="${h}"${h === p || (h !== "/" && p.startsWith(h) && h.length > 1) ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav><a class="btn sm" href="/">Open finder${ic("out")}</a></div></header>
<main id="main" class="page${narrow ? " narrow" : ""}">
${crumbs.length ? `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a>${crumbs.map(([n, u], i) => (i < crumbs.length - 1 ? `<span>/</span><a href="${u}">${esc(n)}</a>` : `<span>/</span><b aria-current="page">${esc(n)}</b>`)).join("")}</nav>` : ""}
<h1>${h1}</h1>
${body}
</main>
${footer()}
<script>document.addEventListener("click",function(e){var b=e.target.closest("[data-copy]");if(!b)return;var t=b.getAttribute("data-copy");if(navigator.clipboard){navigator.clipboard.writeText(t)}b.classList.add("done");b.setAttribute("aria-label","Copied "+t);setTimeout(function(){b.classList.remove("done")},1400)});</script>
</body>
</html>
`;
}

const buyLink = (n) => `https://www.namecheap.com/domains/registration/results/?domain=${n}.com`;
const faqLd = (faq) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
const faqHtml = (faq) => `<section><h2>Frequently asked questions</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}${ic("chev", "chev")}</summary><p>${esc(a)}</p></details>`).join("")}</section>`;

// ---- category pages ----
const hubRows = [];
const generated = [];
for (const c of CATS) {
  const idx = TOPIC_IDS.indexOf(c.id), list = pick(idx, 48), total = countTopic(idx);
  if (list.length < 12) { console.log("skip (kam naam):", c.id, list.length); continue; }
  const related = CATS.filter((o) => o.id !== c.id).slice(0, 6);
  const p = "/domain-names/" + c.slug, title = `${c.name} domain names: ${list.length} available .com ideas`;
  const desc = `${list.length} unregistered .com names for ${c.kw} projects, checked against the live registry on ${today}. ${n0(total)} more in the finder.`;
  const faq = [...c.faq, ["How often is this list checked?", `The miner re-checks names against the .com registry all day. This page was generated on ${today}; open the finder for the live list.`]];
  const body = `<p class="lead">${esc(c.intro)}</p>
<p class="meta">Checked ${today} against the .com registry (Verisign RDAP) &middot; ${n0(total)} matching names in the full finder</p>
<ul class="names">${list.map((x) => `<li><span class="nm">${esc(x.n)}<i>.com</i></span><span class="acts"><button type="button" class="icon-btn" data-copy="${x.n}.com" aria-label="Copy ${x.n}.com">${ic("copy")}<span class="tick">${ic("check")}</span></button><a class="btn sm" rel="sponsored nofollow noopener" target="_blank" href="${buyLink(x.n)}">Check &amp; buy${ic("out")}</a></span></li>`).join("")}</ul>
<p><a class="btn" href="/?topic=${c.id}">Browse all ${n0(total)} ${esc(c.name.toLowerCase())} names with filters${ic("out")}</a></p>
<section><h2>How to choose a ${esc(c.name.toLowerCase())} domain name</h2><ul class="ticks">${c.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>
${faqHtml(faq)}
<section><h2>More domain name ideas</h2><ul class="chips-links">${related.map((o) => `<li><a href="/domain-names/${o.slug}">${esc(o.name)} domain names</a></li>`).join("")}<li><a href="/domain-names">All categories</a></li></ul></section>
<p class="note">Availability was true when we checked. A name can be registered by someone else at any moment, so confirm at a registrar. A free domain is not a free trademark: search trademark records before you commit. See the <a href="/disclaimer">disclaimer</a>.</p>`;
  const ld = [faqLd(faq), { "@context": "https://schema.org", "@type": "ItemList", name: `${c.name} domain names available`, numberOfItems: list.length, itemListElement: list.slice(0, 30).map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.n + ".com" })) }];
  write(`domain-names/${c.slug}.html`, page({ title, desc, p, h1: `${esc(c.name)} domain names available`, body, ld, crumbs: [["Domain names", "/domain-names"], [c.name, p]] }));
  hubRows.push({ c, total, p, sample: list.slice(0, 4).map((x) => x.n) }); generated.push(p);
}
write("domain-names/index.html", page({
  title: "Available .com domain names by category",
  desc: `Browse unregistered .com domain names in ${hubRows.length} categories, from food and travel to finance and startups. Every name is checked against the live registry.`,
  p: "/domain-names", h1: "Available .com domain names by category",
  body: `<p class="lead">Pick a topic to see ideas that were unregistered as .com names when we checked. Each category has its own hand-written naming tips.</p>
<ul class="cards">${hubRows.map((r) => `<li><a href="${r.p}"><b>${esc(r.c.name)}</b><span>${n0(r.total)} names</span><em>${r.sample.map(esc).join(", ")}</em></a></li>`).join("")}</ul>
<p><a class="btn" href="/">Open the full finder${ic("out")}</a></p>`,
  crumbs: [["Domain names", "/domain-names"]],
  ld: [{ "@context": "https://schema.org", "@type": "CollectionPage", name: "Available .com domain names by category", url: url("/domain-names") }],
}));

// ---- research page (original data: AI aur Google dono ko cite karne layak) ----
const RFAQ = [
  ["Are any 2-letter .com domains available?", "No. We checked all 676 two-letter .com names against the registry in November 2026 and none were unregistered."],
  ["Are any 3-letter .com domains available?", "No. A full scan of all 17,576 three-letter .com names found none unregistered, and a fresh random sample of 800 in November 2026 found none either."],
  ["Are 4-letter .com domains available?", "Almost none. More than 52,000 four-letter .com names we scanned were all registered. In a random sample of 298 four-letter .net names, 159 (53%) were unregistered, so other endings still have room."],
  ["Where can I find a short .com that is free?", "Realistic options are longer pronounceable names (5 letters and up), two or three plain words, or names that are about to drop. Our Drop Watch tracks the expiry status of short .com names."],
];
write("research/short-com-availability.html", page({
  title: "Are 2, 3 and 4 letter .com domains available? (2026 data)",
  desc: "We checked every 2-letter and 3-letter .com and over 52,000 four-letter names against the live registry. None were free. See the data and what to do instead.",
  p: "/research/short-com-availability", h1: "Are 2, 3 and 4 letter .com domains available?", type: "article", narrow: true,
  crumbs: [["Research", "/research/short-com-availability"]],
  body: `<p class="lead"><b>Short answer: no.</b> We checked the live .com registry (Verisign RDAP) in November 2026. Every two-letter and three-letter .com name we tested was already registered, and so were more than 52,000 four-letter names.</p>
<table><thead><tr><th>Names</th><th>Checked</th><th>Unregistered</th></tr></thead><tbody>
<tr><td>2-letter .com (aa to zz)</td><td>676 of 676</td><td>0</td></tr>
<tr><td>3-letter .com (aaa to zzz)</td><td>17,576 of 17,576 (full scan) + 800 re-check</td><td>0</td></tr>
<tr><td>4-letter .com</td><td>52,145 scanned</td><td>0</td></tr>
<tr><td>4-letter .net (random sample)</td><td>298</td><td>159 (53%)</td></tr>
<tr><td>3-letter .net (random sample)</td><td>250</td><td>0</td></tr>
<tr><td>Descriptive names, 10-20 letters, 2-4 plain words</td><td>17,376</td><td>15,867 (91%)</td></tr>
</tbody></table>
<p class="meta">Method: each name was requested from the Verisign RDAP service for .com and .net; an HTTP 404 means the name is not registered, 200 means it is. Checked November 2026.</p>
<section><h2>What this means for founders</h2><ul class="ticks">
<li><b>Do not wait for a short .com.</b> They are registered, and when one expires professional drop-catchers take it within seconds.</li>
<li><b>Use two or three plain words.</b> Descriptive names such as a weekly meal planner or an invoice tracker are free about nine times in ten, and they explain the product on their own.</li>
<li><b>Consider five or more letters.</b> Pronounceable five-letter .com names are still available in large numbers.</li>
<li><b>Watch expiring names.</b> The <a href="/">finder</a> has a Drops tab that tracks the expiry status of short .com names.</li>
</ul></section>
${faqHtml(RFAQ)}
<p class="note">Counts are from our own checks and change daily. See <a href="/disclaimer">disclaimer</a>.</p>`,
  ld: [faqLd(RFAQ), { "@context": "https://schema.org", "@type": "Dataset", name: "Availability of 2, 3 and 4 letter .com domain names (November 2026)", description: "Results of checking 2-letter, 3-letter and 4-letter .com names and samples of .net names against the Verisign RDAP registry.", creator: { "@type": "Organization", name: NAME, url: SITE }, dateModified: today, license: "https://creativecommons.org/licenses/by/4.0/", url: url("/research/short-com-availability") },
    { "@context": "https://schema.org", "@type": "Article", headline: "Are 2, 3 and 4 letter .com domains available?", dateModified: today, datePublished: "2026-11-16", author: { "@type": "Organization", name: NAME }, publisher: { "@type": "Organization", name: NAME } }],
}));

// ---- legal + about ----
const upd = "16 November 2026";
write("about.html", page({ title: `About ${NAME} - verified available .com names`, desc: "What untakendomain.com is, how the miner finds unregistered .com names, and how we check them.", p: "/about", h1: "About untakendomain.com", narrow: true, crumbs: [["About", "/about"]],
  body: `<p class="lead">${NAME} lists .com domain names that are still unregistered, so you do not have to guess and get disappointed.</p>
<h2>How it works</h2><ol><li>An automated miner builds candidate names from real English words, descriptive phrases and AI suggestions.</li><li>Each candidate is checked against the live .com registry (Verisign RDAP) and the DNS.</li><li>Names that are free are published in the finder, grouped by topic. A separate job re-checks them often and removes any that get registered.</li></ol>
<h2>What we do not do</h2><ul><li>We do not register or sell domains. The Buy button opens a registrar.</li><li>We do not give trademark or legal advice. Check trademark records before you register.</li></ul>
<h2>Drop watch</h2><p>Short .com names are all registered, so we also track when they are due to expire. This is information only; we do not guarantee that a name will become available.</p>
<h2>Open source</h2><p>The miner and the site are open source: <a href="${REPO}">${REPO.replace("https://", "")}</a>.</p>`,
  ld: [{ "@context": "https://schema.org", "@type": "AboutPage", name: `About ${NAME}`, url: url("/about") }] }));
write("privacy.html", page({ title: `Privacy policy - ${NAME}`, desc: `How ${NAME} handles data: no accounts, no tracking cookies, and what stays in your browser.`, p: "/privacy", h1: "Privacy policy", narrow: true, crumbs: [["Privacy", "/privacy"]],
  body: `<p class="meta">Last updated ${upd}</p>
<p>${NAME} is a free website. We keep data collection to a minimum.</p>
<h2>What we collect</h2><ul><li><b>No accounts.</b> You do not sign up, and we do not ask for your name or email.</li><li><b>No tracking cookies.</b> We do not set advertising or analytics cookies. If we add analytics later, we will update this page first.</li><li><b>Hosting logs.</b> Our host (Vercel) may record technical data such as your IP address and browser type to deliver and protect the site.</li></ul>
<p><b>Contact form.</b> If you write to us, we receive the name (optional), email address, topic and message that you type. We use them only to reply and do not add you to any mailing list.</p>
<h2>What stays in your browser</h2><p>Your saved names, the names you found registered, and whether you have seen the tour are stored in your browser (local storage and IndexedDB) so the site can remember them. This data never leaves your device. You can clear it in your browser settings.</p>
<h2>Third parties your browser contacts</h2><ul><li><b>Verisign RDAP</b> (rdap.verisign.com), only when you press the green check button to check a name live.</li><li><b>AI provider</b> (NVIDIA or Anthropic), only if you use "Describe your business". The text you type is sent through our server function to the provider so it can understand your idea. We do not store it, and you should not type personal or confidential details.</li><li><b>FormSubmit</b> (formsubmit.co), only if you send a message from the contact page. It delivers the message to our inbox.</li><li><b>Registrars</b> such as Namecheap, if you press Buy. Their own privacy policy applies. Buy links are not currently affiliate links; if that changes we will say so on this page.</li></ul>
<p>These services receive your IP address as part of a normal web request.</p>
<h2>Children</h2><p>The site is not directed at children under 13.</p>
<h2>Your rights</h2><p>Because we do not hold personal data about you, there is usually nothing to access or delete. If you believe we hold data about you, send us a message on the <a href="/contact">contact page</a>.</p>
<h2>Changes</h2><p>We will post changes here and update the date above.</p>` }));
write("terms.html", page({ title: `Terms of use - ${NAME}`, desc: `The rules for using ${NAME}: no guarantees on availability, no legal advice, and limits of liability.`, p: "/terms", h1: "Terms of use", narrow: true, crumbs: [["Terms", "/terms"]],
  body: `<p class="meta">Last updated ${upd}</p>
<p>By using ${NAME} you agree to these terms.</p>
<h2>The service</h2><p>We publish lists of .com domain names that were unregistered when we checked, plus information about expiring names. The service is provided free and "as is".</p>
<h2>No guarantee of availability</h2><p>A name that is free at scan time may be registered by someone else at any moment. We do not guarantee that any name is available, valid, or suitable for your purpose. Always confirm with a registrar before you buy.</p>
<h2>No legal or trademark advice</h2><p>A free domain is not a free trademark. You are responsible for checking trademark and other legal rights before you register or use any name.</p>
<h2>Third-party links</h2><p>Links to registrars and other sites are provided for convenience. We are not responsible for their content, prices or practices.</p>
<h2>Acceptable use</h2><p>Do not use automated means to overload the service, and do not use it for unlawful activity. You may reference the lists, but do not copy the whole data set to republish it as your own.</p>
<h2>Limitation of liability</h2><p>To the fullest extent allowed by law, we are not liable for losses arising from your use of the service, including a domain that was taken before you registered it.</p>
<h2>Changes</h2><p>We may update these terms. Continued use after an update means you accept it.</p>
<h2>Contact</h2><p>See the <a href="/contact">contact page</a>.</p>` }));
write("disclaimer.html", page({ title: `Disclaimer - ${NAME}`, desc: "Availability can change at any moment. This site is not legal, trademark or financial advice.", p: "/disclaimer", h1: "Disclaimer", narrow: true, crumbs: [["Disclaimer", "/disclaimer"]],
  body: `<p class="meta">Last updated ${upd}</p>
<ul><li><b>Availability changes.</b> A name shown as available was unregistered when we checked. Registration happens instantly, so it may be gone when you arrive.</li><li><b>Not legal advice.</b> We do not check trademarks. Search the trademark database for your country before you use a name.</li><li><b>Not financial advice.</b> We do not say that any domain is a good investment.</li><li><b>Registrar links.</b> Buy buttons open a registrar's search page. We do not sell domains. If we add affiliate links in future, they will be marked and disclosed on this page.</li><li><b>Drop watch.</b> Expiry information is shown as published by the registry and may be incomplete. A name that is expiring may be renewed by its owner.</li></ul>` }));
write("contact.html", page({ title: `Contact - ${NAME}`, desc: `Contact ${NAME} about a wrong or taken name, a bug, a business enquiry or a privacy request. Send a message and we reply by email.`, p: "/contact", h1: "Contact us", narrow: true, crumbs: [["Contact", "/contact"]],
  body: `<p class="lead">Found a wrong or taken name, a bug, or want to work with us? Send a message and we will reply by email.</p>
<div class="contact">
<form id="cf" class="form" action="https://formsubmit.co/ajax/${CONTACT_EMAIL}" method="post" novalidate>
  <div class="row2">
    <label><span>Name <em class="opt">(optional)</em></span><input name="name" type="text" autocomplete="name" maxlength="80"></label>
    <label>Email<input name="email" type="email" autocomplete="email" required maxlength="120" placeholder="you@example.com"></label>
  </div>
  <label>Topic<select name="topic"><option>Report a taken or wrong name</option><option>Bug or problem with the site</option><option>Privacy or data request</option><option>Business or partnership</option><option>Something else</option></select></label>
  <label>Message<textarea name="message" rows="6" required maxlength="2000" placeholder="How can we help?"></textarea></label>
  <input class="hp" name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">
  <p class="hint">We use your details only to reply. See the <a href="/privacy">privacy policy</a>.</p>
  <button class="btn" type="submit">Send message</button>
  <p id="cf-msg" class="form-msg" role="status" aria-live="polite"></p>
</form>
<aside class="aside"><h2>Before you write</h2><ul class="ticks"><li>For a taken name, include the name and the page where you saw it.</li><li>For a bug, tell us the device and browser.</li><li>Never send passwords or payment details.</li></ul></aside>
</div>
<div id="cf-done" class="done-box" hidden>${ic("check", "big")}<h2>Message sent</h2><p>Thank you. We have your message and will reply by email.</p><p><a class="btn" href="/">Back to the finder${ic("out")}</a></p></div>
<script>
(function(){
  var f=document.getElementById("cf"),msg=document.getElementById("cf-msg"),btn=f.querySelector("button[type=submit]");
  f.addEventListener("submit",function(e){
    e.preventDefault();
    var d={};new FormData(f).forEach(function(v,k){d[k]=v});
    if(d.website){return}
    if(!/^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(d.email||"")){msg.className="form-msg err";msg.textContent="Please enter a valid email address.";f.email.focus();return}
    if(!(d.message||"").trim()){msg.className="form-msg err";msg.textContent="Please write a message.";f.message.focus();return}
    btn.disabled=true;btn.textContent="Sending...";msg.className="form-msg";msg.textContent="";
    fetch(f.action,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({name:d.name||"",email:d.email,topic:d.topic,message:d.message,_subject:"untakendomain.com contact: "+d.topic,_captcha:"false",_template:"table",_replyto:d.email})})
    .then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{ok:r.ok,j:j}})})
    .then(function(x){
      if(x.ok&&String(x.j.success)!=="false"){f.hidden=true;document.querySelector(".contact").hidden=true;document.getElementById("cf-done").hidden=false;window.scrollTo(0,0)}
      else{throw new Error(x.j.message||"failed")}
    })
    .catch(function(){msg.className="form-msg err";msg.textContent="Could not send right now. Please try again in a minute.";btn.disabled=false;btn.textContent="Send message"});
  });
})();
</script>`,
  ld: [{ "@context": "https://schema.org", "@type": "ContactPage", name: `Contact ${NAME}`, url: url("/contact") }] }));

// ---- crawler files ----
const staticPaths = ["/", "/domain-names", ...generated, "/research/short-com-availability", "/about", "/privacy", "/terms", "/disclaimer", "/contact"];
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${staticPaths.map((p) => `  <url><loc>${url(p)}</loc><lastmod>${today}</lastmod><changefreq>${p === "/" ? "hourly" : p.startsWith("/domain-names") ? "daily" : "monthly"}</changefreq><priority>${p === "/" ? "1.0" : p.startsWith("/domain-names") || p.startsWith("/research") ? "0.8" : "0.4"}</priority></url>`).join("\n")}\n</urlset>\n`);
write("robots.txt", `# ${NAME}: all crawlers, including AI search crawlers, are welcome.
User-agent: *
Allow: /

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

Sitemap: ${url("/sitemap.xml")}
`);
write("llms.txt", `# ${NAME}

> Free finder of .com domain names that are still unregistered. A miner checks candidate names against the live .com registry (Verisign RDAP) all day and publishes the free ones, grouped by topic. It also tracks short 2, 3 and 4 letter .com names that are close to expiring.

Key facts:
- Every listed name was unregistered when checked; availability can change at any moment, so confirm at a registrar.
- All 676 two-letter and all 17,576 three-letter .com names are already registered (checked November 2026). Descriptive 2-4 word names are free about 9 times in 10.
- We do not sell domains. Buy links open a registrar.

## Main pages
- [Finder](${url("/")}): search and filter all available names by topic, type, length and date found
- [Domain names by category](${url("/domain-names")}): hand-written guides with unregistered .com ideas
- [Are 2, 3 and 4 letter .com domains available?](${url("/research/short-com-availability")}): original availability data

## Categories
${CATS.filter((c) => generated.includes("/domain-names/" + c.slug)).map((c) => `- [${c.name} domain names](${url("/domain-names/" + c.slug)})`).join("\n")}

## Company
- [About](${url("/about")})
- [Privacy](${url("/privacy")})
- [Terms](${url("/terms")})
- [Disclaimer](${url("/disclaimer")})
- [Contact](${url("/contact")})
`);
write("site.webmanifest", JSON.stringify({ name: NAME, short_name: "untaken", start_url: "/", display: "standalone", background_color: "#f4f5f8", theme_color: "#673de6", icons: [{ src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }, { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" }] }));
write("seo.css", `:root{--bg:#f4f5f8;--surface:#fff;--ink:#14161c;--mut:#626878;--line:#e4e6ee;--press:#eceef3;--brand:#673de6;--brand-press:#5025d1;--brand-ink:#fff;--tint:#ebe4ff;--ok:#0b7a53;--err:#b42318;--r-surface:16px;--r-inner:10px}
@media (prefers-color-scheme:dark){:root{--bg:#0f1115;--surface:#171a21;--ink:#eceef3;--mut:#9aa1b2;--line:#262a35;--press:#1f232c;--brand:#8c6cff;--brand-press:#a18aff;--brand-ink:#0f1115;--tint:#2a2250;--ok:#38c795;--err:#f97066}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--brand);text-underline-offset:3px}a:hover{color:var(--brand-press)}
.ic{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
.skip{position:absolute;left:-999px;top:8px;background:var(--brand);color:var(--brand-ink);padding:8px 12px;border-radius:var(--r-inner);z-index:20}.skip:focus{left:8px}
.top{position:sticky;top:0;z-index:10;background:var(--surface);border-bottom:1px solid var(--line)}
.top-in{max-width:1120px;margin:0 auto;padding:0 20px;min-height:64px;display:flex;align-items:center;gap:24px}
.brand{display:inline-flex;align-items:center;gap:10px;font-weight:700;font-size:17px;color:var(--ink);text-decoration:none;letter-spacing:-.01em}.brand:hover{color:var(--ink)}.logo{width:32px;height:32px}
.top nav{display:flex;gap:4px;margin-left:auto}
.top nav a{padding:8px 12px;border-radius:var(--r-inner);color:var(--mut);text-decoration:none;font-weight:550;font-size:15px;transition:background .15s ease,color .15s ease}
.top nav a:hover{background:var(--press);color:var(--ink)}.top nav a[aria-current=page]{color:var(--brand);background:var(--tint)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:44px;padding:0 18px;border:0;border-radius:var(--r-inner);background:var(--brand);color:var(--brand-ink);font:600 15px/1 inherit;font-family:inherit;text-decoration:none;cursor:pointer;white-space:nowrap;transition:background .15s ease}
.btn:hover{background:var(--brand-press);color:var(--brand-ink)}.btn.sm{height:36px;padding:0 14px;font-size:14px}.btn[disabled]{opacity:.6;cursor:default}
.icon-btn{position:relative;width:36px;height:36px;display:inline-grid;place-items:center;border:1px solid var(--line);border-radius:var(--r-inner);background:var(--surface);color:var(--mut);cursor:pointer;transition:background .15s ease,color .15s ease}
.icon-btn:hover{background:var(--press);color:var(--ink)}.icon-btn .tick{position:absolute;inset:0;display:none;place-items:center;background:var(--ok);color:#fff;border-radius:calc(var(--r-inner) - 1px)}.icon-btn.done .tick{display:grid}
.page{max-width:1120px;margin:0 auto;padding:28px 20px 72px}.page.narrow{max-width:800px}
.crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:14px;color:var(--mut)}.crumbs a{color:var(--mut);text-decoration:none}.crumbs a:hover{color:var(--brand)}.crumbs b{font-weight:550;color:var(--ink)}
h1{font-size:clamp(28px,4.5vw,40px);line-height:1.15;margin:16px 0 12px;letter-spacing:-.02em}
h2{font-size:22px;line-height:1.3;margin:48px 0 12px;letter-spacing:-.01em}
.lead{font-size:18px;line-height:1.6;color:var(--mut);max-width:70ch;margin:0 0 8px}.lead b{color:var(--ink)}
.meta{color:var(--mut);font-size:14px;margin:8px 0 0}
p,li{max-width:75ch}
.note{margin:48px 0 0;padding:16px;border:1px solid var(--line);border-radius:var(--r-surface);background:var(--surface);color:var(--mut);font-size:14px}
.names{list-style:none;margin:24px 0;padding:0;display:grid;gap:12px;grid-template-columns:1fr}
.names li{max-width:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 12px 12px 16px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-surface);transition:border-color .15s ease}
.names li:hover{border-color:var(--brand)}
.nm{font-weight:650;font-size:18px;letter-spacing:-.01em;overflow-wrap:anywhere;min-width:0}.nm i{font-style:normal;color:var(--mut);font-weight:500;white-space:nowrap}
.acts{display:inline-flex;align-items:center;gap:8px;flex:none}
.ticks,.chips-links,.cards{list-style:none;margin:12px 0;padding:0}
.ticks li{position:relative;padding:0 0 0 30px;margin:0 0 12px}
.ticks li::before{content:"";position:absolute;left:0;top:4px;width:18px;height:18px;background:var(--brand);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center/contain no-repeat}
.chips-links{display:flex;flex-wrap:wrap;gap:8px}.chips-links li{max-width:none;margin:0}
.chips-links a{display:inline-flex;align-items:center;height:40px;padding:0 14px;border:1px solid var(--line);border-radius:var(--r-inner);background:var(--surface);color:var(--ink);text-decoration:none;font-weight:550;font-size:14.5px;transition:border-color .15s ease,color .15s ease}
.chips-links a:hover{border-color:var(--brand);color:var(--brand)}
.cards{display:grid;gap:12px;grid-template-columns:1fr}.cards li{max-width:none;margin:0}
.cards a{display:block;height:100%;padding:16px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-surface);color:var(--ink);text-decoration:none;transition:border-color .15s ease}
.cards a:hover{border-color:var(--brand)}.cards b{display:block;font-size:17px}.cards span{display:block;color:var(--mut);font-size:14px;margin-top:2px}.cards em{display:block;font-style:normal;color:var(--brand);font-size:14px;margin-top:8px;overflow-wrap:anywhere}
details{border:1px solid var(--line);border-radius:var(--r-inner);background:var(--surface);margin:8px 0;max-width:none}
summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;font-weight:600}summary::-webkit-details-marker{display:none}
summary .chev{color:var(--mut);transition:transform .2s ease}details[open] summary .chev{transform:rotate(180deg)}
details p{margin:0;padding:0 16px 16px;color:var(--mut)}
table{width:100%;border-collapse:collapse;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-surface);overflow:hidden;margin:24px 0;font-size:15px}
th,td{padding:12px 14px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--mut);font-weight:600;font-size:13px;background:var(--bg)}tr:last-child td{border-bottom:0}
.form{display:grid;gap:16px}.form label{display:grid;gap:6px;font-weight:600;font-size:14px}.opt{font-weight:400;font-style:normal;color:var(--mut)}
.row2{display:grid;gap:16px;grid-template-columns:1fr}
input[type=text],input[type=email],select,textarea{width:100%;font:inherit;font-weight:400;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-inner);padding:11px 12px;min-height:44px;transition:border-color .15s ease}
textarea{resize:vertical;min-height:140px}
input:focus,select:focus,textarea:focus{outline:2px solid var(--brand);outline-offset:1px;border-color:var(--brand)}
.hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.hint{margin:0;color:var(--mut);font-size:13.5px}.form .btn{justify-self:start}
.form-msg{margin:0;min-height:22px;font-size:14px;color:var(--ok)}.form-msg.err{color:var(--err)}
.contact{display:grid;gap:32px;grid-template-columns:1fr;margin-top:24px}
.aside{padding:0}.aside h2{margin:0 0 12px;font-size:17px}
.done-box{margin-top:24px;padding:32px 20px;text-align:center;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-surface)}
.done-box .big{width:40px;height:40px;color:var(--ok)}.done-box h2{margin:12px 0 8px}.done-box p{margin:0 auto 16px;color:var(--mut)}
.foot{background:var(--surface);border-top:1px solid var(--line)}
.foot-in{max-width:1120px;margin:0 auto;padding:40px 20px 32px;display:grid;gap:32px;grid-template-columns:1fr 1fr}
.f-brand{grid-column:1/-1}.f-brand p{margin:12px 0 0;color:var(--mut);font-size:14.5px;max-width:42ch}
.f-col{display:flex;flex-direction:column;gap:10px}.f-col h2{margin:0 0 4px;font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut)}
.f-col a{color:var(--ink);text-decoration:none;font-size:15px}.f-col a:hover{color:var(--brand)}
.foot-bar{max-width:1120px;margin:0 auto;padding:16px 20px 28px;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between;color:var(--mut);font-size:13.5px}.foot-bar p{margin:0;max-width:none}
@media (max-width:719px){.top-in{flex-wrap:wrap;gap:8px 12px;padding-top:10px;padding-bottom:6px}.top .btn{margin-left:auto}.top nav{order:3;width:100%;margin:0 -8px;overflow-x:auto;scrollbar-width:none}.top nav a{white-space:nowrap}.names li{flex-wrap:wrap}}
@media (min-width:720px){.names{grid-template-columns:1fr 1fr}.cards{grid-template-columns:1fr 1fr}.row2{grid-template-columns:1fr 1fr}.foot-in{grid-template-columns:1.4fr 1fr 1fr 1fr}.f-brand{grid-column:auto}}
@media (min-width:980px){.cards{grid-template-columns:repeat(3,1fr)}.contact{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
`);
console.log("pages:", generated.length, "category pages +", "hub, research, 5 legal, sitemap, robots, llms.txt");
