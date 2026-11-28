// 15 categories ke liye "matlab wale" lambe naam (12-20 letter, 2-4 asli English words), jaise weeklyshiftplanner, familybudgetbook.
// Har naam: [modifier] + [object] + [tool]. Modifier sirf aise rakhe hain jo us category ki har cheez ke saath sahi baithte hain
// (daily, weekly, family, team ...), taaki naam ka matlab bana rahe. Miner.mjs (DESC=1) aur review script isi file se naam banate hain.
export const DESC_CATS = [
  { id: "business", topic: "biz", name: "Business",
    mod: "daily weekly monthly team office client shop local",
    obj: "meeting invoice client order shift payroll expense inventory project task contract quote supplier sales booking staff deadline report lead stock delivery appointment",
    tool: "planner tracker log book notes board list checklist organizer calendar reminder manager ledger helper desk" },
  { id: "startup", topic: "biz", name: "Startup",
    mod: "founder seed weekly team product launch beta solo daily",
    obj: "idea pitch launch roadmap feedback customer investor milestone waitlist prototype metric hiring growth experiment feature demo interview budget",
    tool: "planner tracker journal board log checklist notes list playbook guide room lab book" },
  { id: "ai", topic: "ai", name: "AI & Automation",
    mod: "daily team workflow personal office",
    obj: "prompt chatbot agent automation workflow task script assistant model data report email reply template recipe idea",
    tool: "library planner board builder notes book tracker checklist helper maker desk studio" },
  { id: "marketing", topic: "sales", name: "Marketing",
    mod: "weekly monthly campaign brand social content email local launch client daily",
    obj: "post caption hashtag campaign audience lead newsletter content offer poster reel blog review follower coupon idea",
    tool: "planner calendar tracker ideabook log board notes checklist scheduler manager helper maker builder" },
  { id: "finance", topic: "finance", name: "Finance",
    mod: "monthly weekly family student personal household yearly daily",
    obj: "budget expense bill savings rent loan tax receipt allowance income debt spending salary subscription goal",
    tool: "tracker planner book log calculator reminder checklist ledger tally diary notes jar" },
  { id: "health", topic: "health", name: "Health",
    mod: "daily weekly family personal morning evening",
    obj: "habit sleep mood water symptom medicine checkup wellness stress diet energy pain doctor appointment vitamin",
    tool: "log tracker diary journal planner notes reminder checklist chart calendar" },
  { id: "fitness", topic: "fitness", name: "Fitness",
    mod: "daily weekly home morning beginner running gym personal",
    obj: "workout exercise step run lift stretch yoga cardio muscle protein calorie goal routine swim",
    tool: "planner tracker log diary journal calendar schedule chart notes builder timer" },
  { id: "food", topic: "food", name: "Food",
    mod: "weekly family home daily healthy seasonal",
    obj: "meal recipe grocery pantry menu kitchen snack lunch dinner spice breakfast leftover dessert cooking",
    tool: "planner book list tracker diary maker organizer calendar notes log box" },
  { id: "travel", topic: "travel", name: "Travel",
    mod: "weekend family road solo budget summer winter group city beach",
    obj: "trip packing route hotel flight visa itinerary journey passport luggage stay tour booking expense map",
    tool: "planner list log journal diary book tracker checklist folder notes organizer" },
  { id: "education", topic: "edu", name: "Education",
    mod: "student weekly daily school college exam class home language study",
    obj: "homework lesson exam quiz flashcard grade reading revision assignment notes timetable project vocabulary practice course",
    tool: "planner tracker log book journal notes calendar organizer checklist maker helper" },
  { id: "pets", topic: "pets", name: "Pets",
    mod: "daily weekly family home",
    obj: "dog cat pet vet vaccine feeding walk grooming training puppy kitten fish bird litter treat",
    tool: "diary log tracker planner schedule journal notes book calendar reminder checklist" },
  { id: "home", topic: "home", name: "Home",
    mod: "weekly family household monthly seasonal spring",
    obj: "chore repair cleaning garden plant laundry lease moving decor warranty furniture utility maintenance grocery storage",
    tool: "planner list log book schedule tracker checklist organizer calendar board notes folder" },
  { id: "music", topic: "music", name: "Music",
    mod: "daily weekly band guitar piano practice live studio",
    obj: "setlist chord song lyric rehearsal gig melody rhythm scale lesson playlist concert recording tune riff",
    tool: "planner log book notes journal pad tracker diary schedule sheet builder maker" },
  { id: "realestate", topic: "realestate", name: "Real estate",
    mod: "local family weekend city student budget",
    obj: "home house rental lease mortgage listing tenant landlord property apartment viewing deposit renovation neighborhood inspection",
    tool: "finder tracker planner checklist log book organizer calculator guide folder notes" },
  { id: "freelance", topic: "freelance", name: "Freelance",
    mod: "weekly solo client creative remote monthly",
    obj: "invoice project proposal deadline portfolio contract client rate gig timesheet brief payment pitch task hours",
    tool: "tracker planner log book notes board checklist organizer calendar reminder manager helper maker" },
];

const words = (s) => s.split(/\s+/).filter(Boolean);
const MIN = 10, MAX = 20;

// Har category ke zyada words (miner ko lambe samay tak naye naam dene ke liye). Sirf aise words jinse matlab banta rahe.
const EXTRA = {
  business: { obj: "vendor receipt refund warehouse shipment catalog customer coupon proposal agenda minutes policy audit tender rota roster complaint ticket", tool: "tally register pad sheet folder tool sheet hub app desk planner" },
  startup: { obj: "okr kpi cofounder equity runway pricing churn retention onboarding survey changelog sprint backlog wireframe", tool: "tracker template sheet kit map hub board" },
  ai: { obj: "dataset embedding pipeline training agentflow chatflow summary transcript captioner classifier annotation", tool: "kit toolbox tracker hub sheet gallery vault" },
  marketing: { obj: "seo keyword backlink funnel webinar podcast banner slogan testimonial survey giveaway influencer story thumbnail", tool: "tracker vault kit sheet hub board" },
  finance: { obj: "invoice paycheck mortgage insurance pension dividend portfolio credit overdraft expense cashflow petty", tool: "sheet vault wallet calculator register board" },
  health: { obj: "allergy migraine posture hydration screening prescription blood pressure weight heartbeat recovery mindfulness", tool: "sheet record chart tracker app guide" },
  fitness: { obj: "marathon pushup squat plank deadlift sprint hiking cycling pilates rowing bodyweight reps", tool: "sheet record tracker coach buddy" },
  food: { obj: "salad soup smoothie sandwich pasta curry noodle baking barbecue casserole mealprep shopping bento", tool: "sheet collection vault bookmark guide keeper" },
  travel: { obj: "camping hiking roadtrip honeymoon backpacking cruise hostel airport transit souvenir sightseeing lodging", tool: "sheet vault guide keeper bookmark scrapbook" },
  education: { obj: "essay thesis syllabus lecture seminar scholarship tutoring dictionary spelling algebra geometry chemistry biology", tool: "sheet vault guide keeper helper bookmark" },
  pets: { obj: "hamster rabbit parrot turtle aquarium kennel leash adoption checkup microchip", tool: "sheet record guide keeper album" },
  home: { obj: "mortgage recycling thermostat plumbing wiring paint curtain pantry attic garage basement lawn", tool: "sheet record guide keeper binder" },
  music: { obj: "ukulele drumbeat vocal chorus harmony tempo metronome songbook solo duet orchestra", tool: "sheet record keeper binder helper app" },
  realestate: { obj: "duplex condo townhouse floorplan closing escrow appraisal realtor commission sublet", tool: "sheet record keeper binder app" },
  freelance: { obj: "retainer upwork invoice milestone testimonial draft revision quote scope client", tool: "sheet record keeper binder app" },
};
const VERBS = "track plan manage organize share save check log find build keep";
const PRON = "my your";

// Saare candidates: { n, cat, p, topic }  (p = "weekly+shift+planner")
// Base words of one category (hand-written lists + EXTRA); expand-banks.mjs adds AI-found words on top of these.
export function baseBank(id) {
  const c = DESC_CATS.find((x) => x.id === id), x = EXTRA[id] || {};
  return { name: c.name, mod: words(c.mod), obj: [...new Set([...words(c.obj), ...words(x.obj || "")])], tool: [...new Set([...words(c.tool), ...words(x.tool || "")])] };
}
// learned = { <category id>: { mod: [], obj: [], tool: [] } }  (data/banks.json, grown by the Banks job every cycle)
export function descCandidates(learned = {}) {
  const out = new Map();
  const put = (c, parts) => { const n = parts.join(""); if (n.length < MIN || n.length > MAX || out.has(n) || new Set(parts).size !== parts.length) return; out.set(n, { n, cat: "Descriptive: " + c.name, topic: c.topic, p: parts.join("+") }); };
  for (const c of DESC_CATS) {
    const x = EXTRA[c.id] || {};
    const L = learned[c.id] || {};
    const M = [...new Set([...words(c.mod), ...(L.mod || [])])], O = [...new Set([...words(c.obj), ...words(x.obj || ""), ...(L.obj || [])])], T = [...new Set([...words(c.tool), ...words(x.tool || ""), ...(L.tool || [])])];
    for (const o of O) {
      for (const t of T) { put(c, [o, t]); for (const m of M) put(c, [m, o, t]); }
      for (const v of words(VERBS)) for (const pr of words(PRON)) put(c, [v, pr, o]); // jaise trackmyexpense, planyourmeal
    }
  }
  return [...out.values()];
}

// Short brand names: ONE real word + ONE easy syllable (walkru, swimra, mealpo). Words come from the category banks (so the topic is known).
// Syllables: consonant + a/o/u only (no -i, -e endings), easy to say. Tested live: about 1 in 10 such names is free.
const SYL = [];
for (const c of "bdfghjklmnprstvz") for (const v of "aou") SYL.push(c + v);
export function shortBrandCandidates(learned = {}, extraWords = []) {
  const out = new Map(), seenWord = new Map();
  for (const c of DESC_CATS) {
    const b = baseBank(c.id), L = learned[c.id] || {};
    for (const w of [...b.obj, ...b.tool.filter((t) => t.length <= 5), ...(L.obj || []), ...(L.tool || [])]) if (/^[a-z]{3,6}$/.test(w) && !seenWord.has(w)) seenWord.set(w, c.topic);
  }
  for (const w of extraWords) if (/^[a-z]{3,6}$/.test(w) && !seenWord.has(w)) seenWord.set(w, "");
  for (const [w, topic] of seenWord) for (const s of SYL) {
    const n = w + s; if (n.length < 6 || n.length > 9 || w.endsWith(s[0] + s[1]) || /[aou]{3}/.test(n)) continue;
    if (!out.has(n)) out.set(n, { n, cat: "Short brand (word + syllable)", topic, p: w + "+" + s });
  }
  return [...out.values()];
}
