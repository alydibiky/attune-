/* ---- v6.28 Ask your life — one question, answered from everything Attune keeps for you (Ali: "a feature that helps people,
   automates their lives or does a hard thing no one can do"). A cloud AI doesn't have your money, debts, medicines, lab results,
   meals and deadlines — and you wouldn't give them all to it. Attune has them, on this phone, in separate tools. Here CODE finds the
   right records and does the sums, dates and trends (exact); every answer says where it came from and opens that tool.
   No model is needed; a loaded model may only phrase a question that matched nothing (the page offers Chat).
   askLife(question, stores, { now }) → { kind, en, ar, rows?: [[label, value]], open?: tool id, sources: [tool ids] } | null
   stores = { ledger, life, care, radar, fit, reminders, memory } — the same objects each tool saves (loadStores() reads them).
   Tests: tests/unit/v731lifeask.test.mjs.                                                                                       */
import { stillOpen } from "./debts.js";   // REPAIR P3: one "is it still open?"
import { recallRaw, forgetRecallCache } from "./notecache.js";   // v10.6 one fetch shared
import { myMoneyIntent, catAsked, answerMyMoney, spanOf, spanWords, NEXT_PAY } from "./myledger.js";
import { payee } from "./askguard.js";   // v10.9.13 D3A
import { frontOf } from "./askwords.js";
import { subsList, SOURCE_LABEL, loadSubs } from "./subslist.js";   // v10.9.13 D6A
import { overpayCheck } from "./overpay.js";
import { isFirstName } from "./entities.js";
import { egyToEnglish } from "./egyask.js";   // v10.9.9 A2
import { tr, getLang } from "./i18n.js";
/** v9.9.38 (Ali: "are all the languages up to date?" — no: answers worked out by code came out in English in 18 languages): an answer
 *  carries its sentence as a template with its numbers ({t, v}); Egyptian Arabic keeps its hand-written sentence, every other language
 *  translates the template. Every screen that shows an answer uses this. */
export const sayAnswer = (a, ar = getLang() === "ar") => (!a ? "" : ar ? a.ar : a.t ? tr(a.t, a.v) : tr(a.en));
const pl = (n, one, many) => (n === 1 ? one : many);
import { lexSignals } from "./understand.js";
import { progressOf, dueSoon } from "./life.js";
import { nameKey as nKey } from "./entities.js";   // v10.9.8 «أحمد» = Ahmed
import { trendOf, labTestOf, dosesOn, activeOn, isoDay, mgdl } from "./care.js";
import { moneyTrend, chartOfRows } from "./lifecharts.js";
import { isLive, isScoreQuestion, fromNotes } from "./livefacts.js";

const AR_D = "٠١٢٣٤٥٦٧٨٩";
const fold = (s) => String(s || "").replace(/[٠-٩]/g, (d) => AR_D.indexOf(d)).replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة(?=\s|$)/g, "ه").toLowerCase();
const num = (v) => (Math.round(v * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
const DAY = 86400000;
const iso = (t) => isoDay(t);

// ---- what kind of question -------------------------------------------------------------------------------------------------------
const OWED_IN = /\b(owes? me|owe me|owed to me|am i owed|i'?m owed|what i'?m owed|lent|i lent|who owes|money (?:people|others) owe)\b|(?<![\u0621-\u064a])(?:ليا عند|لي عند|ليا فلوس عند|لي فلوس عند|فلوسي عند)|مين عليه|(?:عليه|عليها|عليهم)[^؟?]{0,20}(?:ليا|لي)(?![\u0621-\u064a])|مديون لي|مديونين لي|(?:^|\s)[ء-ي]{2,}(?:\s+[ء-ي]{2,})?\s+(?:عليه|عليها)\s+(?:لسه\s+)?كام|سلفت|سلّفت|اللي ليا|فلوسي عند|\b(?:3aleh|3aleha|3aleih)\s+(?:lessa\s+)?(?:kam|kaam|felos|flos)\b|\bmeen 3aleh\b|\b(?:leya|liya) (?:3and|3nd)\b/i;   // (v10.9.8 Franco: "Ahmed 3aleh kam?")
const OWED_OUT = /\b(i owe|do i owe|i still owe|do i still owe|my debts?|installments?|instalments?|i still pay|left to pay)\b|عليا|علي فلوس|ديوني|مديون|مديونة|سلفي|اقساط|أقساط|القسط|فاضل عليا|باقي عليا|جمعيه|جمعية/i;
// v10.9.8 (new-user walk-through: "what do I have tomorrow?" went to the model): a day asked about with "have / planned / on"
const DAY_Q = /\b(tomorrow|today|tonight)\b|بكر[هة]|النهارد[هة]|انهارد[هة]|\bbokra\b|\bel ?naharda\b|\bennaharda\b/i;
const DAY_HAVE = /\b(do i have|have i got|i have|i got|what'?s on|what is on|anything on|planned|plans?|schedule|agenda|due)\b|عندي|ورايا|ورايه|مواعيد|\b3andi\b|\b3ndi\b|\bwaraya\b/i;
const DUE = /\b(beyentehy|byentehy|hayentehy|haye?ntehi|beyentehi|due|deadline|deadlines|coming up|upcoming|expir\w*|renew\w*|what(?:'s| is) (?:on|next)|this week|next week|this month|to pay|bills? due|reminders?)\b|مواعيد|موعد|مستحق|هينتهي|ينتهي|تجديد|الاسبوع ده|الأسبوع ده|الجاي|ايه اللي عليا|المطلوب مني/i;
const MEDS = /\b(medicines?|medications?|meds|pills?|tablets?|doses?|insulin|take (?:my|her|his)|when do (?:i|we|they|she|he) take)\b|دوا|ادويه|أدوية|ادوية|العلاج|جرعه|جرعة|حبوب|انسولين|إنسولين/i;
const FOOD = /\b(calories|kcal|protein|carbs?|carbohydrates?|fat|fibre|fiber|did i eat|i ate|eaten|my meals?|diet)\b|سعرات|سعر حراري|بروتين|كربوهيدرات|كارب|دهون|اكلت|أكلت|اكلي|أكلي/i;
const LAB_Q = /\b(lab|labs|test results?|results?|level|levels|blood test|getting better|improv\w*|trend)\b|تحليل|تحاليل|نتيجه|نتيجة|نسبه|نسبة|اتحسن|اتحسنت/i;
const SUGAR_NOW = /\b(blood sugar|glucose|sugar (?:reading|level))\b|السكر|سكري/i;

/** Which family member a question is about ("mum's HbA1c", "ماما", a name in Family health), or null (= everyone / me). */
export function memberAsked(q, members) {
  const t = fold(q);
  // (a whole word: a member called "Me" is not inside "medicines")
  for (const m of members || []) { const n = fold(m.name).trim(); if (n.length >= 2 && new RegExp("(?<![\\p{L}])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}])", "u").test(t)) return m; }
  const REL = [[/\b(mum|mom|mother|mama)\b|ماما|امي|أمي|والدتي/i, /mum|mom|mother|mama|ماما|ام|والدت/i], [/\b(dad|father|papa|baba)\b|بابا|ابويا|أبي|والدي/i, /dad|father|papa|baba|بابا|اب|والد/i]];
  for (const [ask, name] of REL) if (ask.test(q)) { const m = (members || []).find((x) => name.test(fold(x.name))); if (m) return m; }
  return null;
}

// v6.28 (Ali: "when I ask how much I paid for that, or the history of X, it should understand I'm asking about my data")
const HISTORY = /\b(history of|everything (?:about|on)|all (?:about|records? (?:of|for))|timeline (?:of|for)|tell me about my|what do i know about my|what(?:'s| is) my (?=car|bike|flat|apartment|house|laptop|phone)\w+)\b|(?:^|\s)(?:تاريخ|سجل|كل حاجه عن|كل حاجة عن|كل اللي عن|كل شيء عن)\s/i;
const LAST = /\b(when did (?:i|we) last|last time (?:i|we)|when was the last time)\b|(?:امتى|إمتى|امتي)\s+(?:اخر|آخر)\s+(?:مره|مرة)|(?:اخر|آخر)\s+(?:مره|مرة)\s|\b(?:a5er|akher|a5r|a7'?er)\s+(?:mara|marra|mrra|mra)\b/i;
const PAID_FOR = /\b(?:pay|paid|spend|spent|cost|costs|charged)\b[^?]{0,12}\b(?:for|on)\b|(?:دفعت|صرفت|ادفع|اتكلف|كلفني|كلفتني)\s*(?:كام|قد ايه|اد ايه)?\s*(?:في|على|علي|ل|عشان)\s/i;
/** The thing a question is about: "how much did I pay for the car service this year?" → "car service". */
export function termOf(q) {
  let t = latinQ(q).replace(/[\u200e\u200f\u061c]/g, "").replace(/\s+/g, " ").replace(/[?؟!.]+\s*$/, "").trim();   // (v10.9.9: a line break / direction mark inside)
  const pick = [
    /\b(?:pay|paid|spend|spent|cost|costs|charged)\b[^?]{0,12}?\b(?:for|on)\s+(.+)$/i, /\b(?:history of|everything (?:about|on)|all about|timeline (?:of|for)|tell me about my|what do i know about my|what(?:'s| is) my)\s+(.+)$/i,
    /\b(?:when did (?:i|we) last|last time (?:i|we)|when was the last time (?:i|we))\s+(?:\w+\s+)?(.+)$/i,
    /(?:دفعت|صرفت|ادفع|اتكلف|كلفني|كلفتني)\s*(?:كام|قد ايه|اد ايه)?\s*(?:في|على|علي|ل|عشان)\s+(.+)$/, /(?:تاريخ|سجل|كل حاجه عن|كل حاجة عن|كل اللي عن|كل شيء عن)\s+(.+)$/,
    /(?:اخر|آخر)\s+(?:مره|مرة)\s+(?:\S+\s+)?(.+)$/, /\b(?:a5er|akher|a5r|a7'?er)\s+(?:mara|marra|mrra|mra)\s+(?:\S+\s+)?(.+)$/i];
  for (const re of pick) { const m = re.exec(t); if (m) { t = m[1]; break; } }
  return t.replace(/,?\s*how much\b.*$/i, "").replace(/\s+\b(?:in|for|during)\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b.*$/i, "").replace(/^total (?:i|we) (?:paid|spent) (?:for|on)\s+/i, "").replace(/\s+\b(?:in total|so far|altogether|ever)\b.*$/i, "").replace(/\b(this|last|in|since|over|during|so far)\s+(week|month|year|\d{4}).*$/i, "").replace(/(?:الشهر|السنه|السنة|الاسبوع|الأسبوع|السنادي)\s*(?:ده|دي|اللي فات|الماضي)?.*$/, "")
    .replace(/^(?:the|my|a|an|our)\s+/i, "").replace(/\b(?:did|do|have|has|was|were)\b/gi, " ")
    // v10.9.9 (Ali: «اخر مرة روحت الحلاق امتى» / "When is the last time I went"): the question words and a bare "went" are not the thing
    .replace(/(?:[\s,.!:;)(]|\p{Extended_Pictographic}|\uFE0F|\b(?:thanks|thank you|thx|ok|okay|pls|please)\b|تمام|شكرا|شكراً|لو سمحت)+$/iu, "").replace(/[?؟!]+/g, " ")
    .replace(/(?<![\p{L}])(?:امتى|إمتى|امتي|فين|كام|ايه|إيه|كان|كانت|emta|imta|fein|kam|kan)(?![\p{L}])/giu, " ")
    .replace(/(?:[\s,.!:;)(]|\p{Extended_Pictographic}|\uFE0F|\b(?:thanks|thank you|thx|ok|okay|pls|please)\b|تمام|شكرا|شكراً|لو سمحت)+$/iu, "")
    .replace(/^(?:(?:i|we)\s+)?(?:went|go|gone|visited|got|had|did|been)(?:\s+(?:to|at|for))?(?:\s+(?:the|my|a))?\b\s*/i, "")
    .replace(/^(?:to|at|for)\s+(?:the|my|a)?\s*/i, "").replace(/^(?:the|my|a|an)\s+/i, "").replace(/^(?:ro7t|ro7na|rou7t)\s+/i, "").replace(/^(?:get|got|have|do|make)\s+(?:a|an|my|the)?\s*/i, "").replace(/(^|\s)el\s+/gi, "$1")
    .replace(/\s+/g, " ").trim().slice(0, 60);
}
const latinQ = (s) => String(s || "").replace(/[٠-٩]/g, (d) => AR_D.indexOf(d));
const STOP = /^(the|my|our|for|and|with|from|that|this|ال|في|على|من|عن|ده|دي)$/;
const words = (s) => fold(s).replace(/(^|\s)ال(?=\S{3})/g, "$1").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3 && !STOP.test(w));
/** v10.9.9 B1 (Ali OK'd: "tap where an answer came from"): the exact things an answer used → chips that open them.
 *  { src: money | life | radar | memory | reminders, id, what, date } — newest / closest first, at most 6. */
export function refsOf(list) {
  const out = [], seen = new Set();
  const put = (x) => { if (!x || x.ref == null || !x.src) return; const k = x.src + ":" + x.ref; if (seen.has(k) || out.length >= 6) return; seen.add(k);
    out.push({ src: x.src, id: String(x.ref), what: String(x.what || x.title || ""), date: String(x.date || ""), ...(x.isVia ? { via: true } : {}) }); };
  for (const x of list || []) { put(x); if (x && x.via) put({ ...x.via, isVia: true }); }   // (the note that linked it, right after it)
  return out;
}
/** v10.9.9 (Ali's screenshot: "The last time: today — Last time I went to the barber" = his own question, read back as a visit):
 *  is this text a QUESTION / an ask rather than a fact? Used to keep past questions out of "your data". */
const ASK_START = /^(?:who|what|whats|what's|when|where|why|how|which|whose|is|are|was|were|do|does|did|can|could|should|would|will|tell me|show me|give me|find|search|explain|last time|the last time|any idea|is there|are there)\b/i;
const ASK_START_AR = /^(?:مين|ايه|إيه|امتى|إمتى|امتي|إمتي|فين|ليه|ازاي|إزاي|كام|هل|قولي|قول لي|احكيلي|فكرني امتى|اخر مره|آخر مرة|آخر مره|اخر مرة|ما هو|ما هي|من هو|متى|أين|لماذا|كيف|kam|emta|fein|meen|eh)(?:\s|$)/i;
const ASK_LEAD = /^(?:(?:hey|hi|hello|ok(?:ay)?|so|and|btw|by the way|quick (?:one|q|question)|question|attune|please|pls|yo|ya attune|يا [أاإ]تيون|بقولك|طب|طيب|معلش|سؤال|[\d٠-٩]+[.)-])[\s,،:;.!—–-]*)+/i;
const ASK_TAIL = /(?:[\s,.!:;)(]|\p{Extended_Pictographic}|\uFE0F|thanks|thank you|thx|ok|okay|pls|please|:\)|تمام|شكرا|شكراً|لو سمحت|\(1\/2\))+$/iu;
const Q_END_AR = /(?:^|\s)(?:امتى|إمتى|امتي|فين|كام|مين|ايه|إيه|ليه|ازاي|إزاي|emta|fein|kam|meen|eh)$/i;
export function isAskedText(text) {
  const raw = String(text || "").replace(/[\u200e\u200f\u061c\u202a-\u202e]/g, "").trim();
  const lines = raw.split(/\n/).filter((l) => l.trim());
  if (!raw || raw.length > 220 || lines.length > 3 || lines.slice(1).some((l) => /^\s*(?:[-•*]|\d+[.)])\s+\S/.test(l))) return false;   // a list is a note
  const t = raw.replace(/\s+/g, " ").replace(ASK_TAIL, "").replace(ASK_LEAD, "").trim();
  if (!t) return false;
  if (/[?؟]$/.test(t)) return true;
  if (/[?؟]/.test(raw) === false && /(?<![\d٠-٩]):(?![\d٠-٩])\s*\S/.test(t)) return false;   // "What I need: passport, 2 photos" is a note, not a question
  if (t.split(" ").length > 16) return false;
  return ASK_START.test(t) || ASK_START_AR.test(t) || Q_END_AR.test(t) || /\s[—–-]\s*when$/i.test(t);
}
// what Attune itself saved (chat answers, questions, web looks) is not something YOU wrote or did
const NOT_OWN = new Set(["chat", "ask", "instant", "copilot", "money", "web", "research"]);
/** Every record in every tool that mentions the term: [{ date, what, src, amount?, type? }], newest first. */
// v10.9.9 (Ali: "last time I went to the barber should look in notes, money, everything — I saved it as a note in Money"): the same
// thing written other ways — "haircut", «حلاق», «حلاقة», "7ala2" all mean the barber; each word asked matches its whole group
const GROUPS = [
  "barber barbers barbershop haircut haircuts hair shave salon coiffeur حلاق حلاقه حلاقين حلقت احلق شعر 7ala2 7la2 halla2 a7la2",
  "dentist dentists dental teeth tooth اسنان سنان ضرس دكتور_اسنان asnan",
  "doctor doctors clinic dr checkup دكتور دكتوره كشف عياده 2ashf kashf",
  "gym workout training جيم تمرين gim",
  "mechanic garage workshop ميكانيكي ورشه عربيه_صيانه mekaneeky mekaniky mikaneeky wer4a",
  "fuel petrol gas benzine بنزين",
  "pharmacy pharmacies chemist صيدليه اجزاخانه saydaleya saydalya agzakhana",
  "laundry ironing cleaners مكوجي مغسله",
  "supermarket groceries grocery سوبرماركت بقاله",
  "carwash wash غسيل",
].map((g) => g.split(" ").map((w) => w.replace(/_/g, " ")));
const COMMON = new Set("about after again also always back been before being best better came come could daily days every first from going good have here just keep last like little long made make many month more most much never next only other over really same some still take than that them then there they thing this time today told very want week well went were what when where which while will with work would year your every usual usually near street".split(" "));
// (v10.9.9 A3: a lookup table made once — it was rebuilt for every word of every note: 25 s on a full phone at each Send)
let GROUP_MAP = null;
function groupOf(w) {
  if (!GROUP_MAP) { GROUP_MAP = new Map(); for (const g of GROUPS) { const f = g.map((x) => fold(x).replace(/^ال/, "")); for (const x of f) if (!GROUP_MAP.has(x)) GROUP_MAP.set(x, f); } }
  return GROUP_MAP.get(w) || null;
}
/** Names your OWN notes give a thing: "the barber I go to is hany rabee3" → "hany rabee3" — a Money entry that says only that counts. */
const ALIAS_CACHE = new WeakMap();   // memory array → Map(want → names)   (v10.9.9 A3: the same notes are read once per question, not per record kind)
function aliasesOf(want, s) {
  const mem = s.memory || [], key = want.join(" ");
  let byWant = ALIAS_CACHE.get(mem); if (byWant && byWant.has(key)) return byWant.get(key);
  const out = new Set(), via = new Map(), all = new Set(want.flatMap((x) => groupOf(x) || [x])), inWant = (w) => all.has(w);
  // (a quick look first: a note that has none of the words is skipped before it is split into words)
  const quick = [...all].filter((x) => x.length >= 3);
  for (const r of mem) {
    if (!r || NOT_OWN.has(r.kind)) continue;
    const raw = fold([r.title, r.text].join(" ")); if (!quick.some((x) => raw.includes(x))) continue;
    if (isAskedText(r.text || r.title)) continue;
    const w = words([r.title, r.text].join(" ")); if (!want.every((x) => { const g = groupOf(x); return w.some((h) => h === x || (g && g.includes(h))); })) continue;
    for (const a of w) if (/\d/.test(a) && /\p{L}/u.test(a) && a.length >= 4 && !inWant(a)) { out.add(a); if (!via.has(a)) via.set(a, r); }   // a Franco name in one word: "ezaby3"
    for (let i = 0; i + 1 < w.length; i++) { const a = w[i], b = w[i + 1];
      if (inWant(a) || inWant(b) || (COMMON.has(a) && COMMON.has(b))) continue;
      if (/\d/.test(a + b) || !(COMMON.has(a) || COMMON.has(b))) { out.add(a + " " + b); if (!via.has(a + " " + b)) via.set(a + " " + b, r); } }
  }
  const names = [...out].slice(0, 12); names.via = via;   // (v10.9.9 B1: which note gave each name — shown as a chip)
  if (!byWant) { byWant = new Map(); ALIAS_CACHE.set(mem, byWant); } byWant.set(key, names);
  return names;
}
export function recordsAbout(term, s) {
  let want = words(term); if (!want.length) return [];
  // ("dental clinic", "doctor el asnan", «دكتور الاسنان»: the word that names the place decides — "clinic" / "doctor" only help it)
  const HELP = new Set(["doctor", "doctors", "clinic", "center", "centre", "shop", "place", "دكتور", "عياده", "مركز", "محل"].map(fold));
  if (want.length > 1 && want.some((w) => !HELP.has(w) && groupOf(w))) want = want.filter((w) => !HELP.has(w));
  // (v10.9.13: a word and the same word + ة are two things — «المدرس» the tutor, «المدرسة» the school)
  // (longer words say more: "service" counts more than "car" — a "Toyota service" matches “car service”, a "car wash" doesn't)
  const total = want.reduce((a, w) => a + w.length, 0);
  const alts = want.map((w) => groupOf(w) || [w]);
  const aliases = aliasesOf(want, s);
  // (v10.9.9 A3: a record that holds none of the words — nor the names — is passed over before it is split into words)
  const needles = [...new Set([...alts.flat(), ...aliases.flatMap((a) => a.split(" "))].map((x) => x.slice(0, 4)).filter((x) => x.length >= 3))];
  const hit = (txt) => { const ft0 = fold(txt); if (needles.length && !needles.some((x) => ft0.includes(x))) return false; const have = words(txt);
    const got = want.filter((w, i) => alts[i].some((x) => have.some((h) => h === x || (x.length >= 4 && !x.includes(" ") && (h.startsWith(x) || x.startsWith(h) && h.length >= 4) && x !== h + "ه" && h !== x + "ه")))
      || alts[i].some((x) => x.includes(" ") && fold(txt).includes(x))).reduce((a, w) => a + w.length, 0);
    if (got >= total * 0.6) return true;
    const ft = " " + have.join(" ") + " ", a = aliases.find((x) => ft.includes(" " + x + " ")); if (!a) return false;
    const n = aliases.via && aliases.via.get(a); return n ? { via: n } : true; };
  const out = [];
  for (const t of ((s.ledger && s.ledger.txns) || [])) { const h = hit(t.note + " " + (t.cat || "")); if (h) out.push({ via: h.via ? { src: "memory", ref: h.via.id, what: h.via.title || String(h.via.text || "").slice(0, 60) } : null, date: t.date, what: `${t.type === "income" ? "+" : "−"}${num(t.amount)} · ${t.note || t.cat}`, src: "money", ref: t.id, amount: t.amount, type: t.type }); }
  for (const c of ((s.life && s.life.items) || [])) if (hit([c.person, c.title, c.kind].join(" "))) out.push({ date: c.start || iso(c.created || Date.now()), what: [c.person, c.title || c.kind, c.amount ? num(c.amount) + " " + (c.currency || "") : ""].filter(Boolean).join(" · "), src: "life", ref: c.id });
  for (const x of ((s.radar && s.radar.items) || [])) if (hit(x.title + " " + (x.note || ""))) out.push({ date: x.date, what: `${x.title}${x.amount ? " · " + num(x.amount) + " " + (x.currency || "") : ""} (${x.kind})`, src: "radar", ref: x.id });
  const care = s.care || {};
  for (const m of care.meds || []) if (hit(m.name)) out.push({ date: m.start || "", what: `${m.name} ${m.strength || ""} · ${m.dose || ""}${m.stopped ? " (stopped)" : ""}`.trim(), src: "care" });
  for (const l of care.labs || []) if (hit(l.test)) out.push({ date: l.date, what: `${l.test} ${l.value} ${l.unit || ""}${l.flag ? " (" + l.flag + ")" : ""}`, src: "care" });
  for (const [d, day] of Object.entries((s.fit && s.fit.days) || {})) for (const [meal, items] of Object.entries((day && day.meals) || {})) for (const x of items || []) if (hit((x.name || "") + " " + (x.ar || ""))) out.push({ date: d, what: `${x.name} · ${meal}${x.kcal != null ? " · " + Math.round(x.kcal) + " kcal" : ""}`, src: "fit" });
  for (const r of s.memory || []) if (r && !NOT_OWN.has(r.kind) && !(isAskedText(r.text || r.title) && !String(r.output || "").trim()) && hit([r.title, r.text].join(" "))) out.push({ date: r.ts ? iso(r.ts) : "", what: r.title || String(r.text || "").slice(0, 80), src: "memory", ref: r.id });
  for (const r of s.reminders || []) if (r.at && hit(r.title)) out.push({ date: iso(r.at), what: r.title, src: "reminders", ref: r.id });
  return out.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
function paidFor(q, s, now, term0 = "") {
  const term = term0 || termOf(q); const recs = recordsAbout(term, s).filter((r) => r.src === "money");
  if (!recs.length) return null;
  const span = /\b(this|last)\s+(week|month|year)\b|الشهر|السنه|السنة|الاسبوع|الأسبوع|امبارح|yesterday|today|النهارده/i.test(q) ? spanOf(q, now) : null;
  const inSpan = span ? recs.filter((r) => r.date >= span.from && r.date <= span.to) : recs;
  const out = inSpan.filter((r) => r.type !== "income"), sum = out.reduce((a, r) => a + r.amount, 0), cur = (s.ledger && s.ledger.currency) || "";
  const when = span ? span.label : ["in all", "إجمالًا"];
  return { kind: "paid-for", t: pl(out.length, "You paid {a} for “{x}” {p} — 1 payment, on {d}.", "You paid {a} for “{x}” {p} — {n} payments, the last on {d}."), v: { a: num(sum) + " " + cur, x: term, p: span ? spanWords(span) : tr("in all"), n: out.length, d: out[0] ? out[0].date : "" },
    en: `You paid ${num(sum)} ${cur} for “${term}” ${when[0]} — ${out.length} payment${out.length === 1 ? "" : "s"}${out.length ? `, the last on ${out[0].date}` : ""}.`,
    ar: `دفعت ${num(sum)} ${cur} على «${term}» ${when[1]} — ${out.length} دفعة${out.length ? `، آخرها يوم ${out[0].date}` : ""}.`,
    refs: refsOf(out), rows: out.slice(0, 12).map((r) => [r.date, r.what]), open: "money", sources: ["money"] };
}
function history(q, s) {
  const term = termOf(q); const recs = recordsAbout(term, s);
  if (!recs.length) return null;
  // (v10.9.9: only notes → Mind's own answer says what they SAY — "that in the barber I go to hany rabee3…" — not "1 record: Barber")
  if (recs.every((r) => r.src === "memory")) return null;
  const src = [...new Set(recs.map((r) => r.src))];
  return { kind: "history", t: pl(recs.length, "“{x}”: 1 record in your data, on {b}.", "“{x}”: {n} records in your data, from {a} to {b}."), v: { x: term, n: recs.length, a: recs[recs.length - 1].date || "—", b: recs[0].date || "—" },
    en: `“${term}”: ${recs.length} record${recs.length === 1 ? "" : "s"} in your data, from ${recs[recs.length - 1].date || "—"} to ${recs[0].date || "—"}.`,
    ar: `«${term}»: ${recs.length} سجل في بياناتك، من ${recs[recs.length - 1].date || "—"} إلى ${recs[0].date || "—"}.`,
    refs: refsOf(recs), rows: recs.slice(0, 14).map((r) => [r.date || "—", r.what]), open: recs[0].src, sources: src };
}
const DONE_WORD = /\b(?:went|visited|did|had|got|bought|paid|was at|were at|today i|yesterday i|changed|fixed|renewed|saw)\b|روحت|رحت|زرت|عملت|اتعمل|حلقت|اشتريت|دفعت|غيرت|غيّرت|جددت|كشفت|النهارده|امبارح|ro7t|3amalt|7ala2t/i;
function lastTime(q, s, now, prev) {
  // v10.9.9: a note's date is when it was WRITTEN — it is a "last time" only when it tells of something done ("went to the barber")
  // (v10.9.9: "When is the last time I went" right after "tell me about my barber" — the thing comes from the question before)
  const term = termOf(q) || (prev ? termOf(prev) : ""), today = iso(now || Date.now());
  // (a reminder for Saturday is not "the last time" — only what already happened)
  const recs = recordsAbout(term, s).filter((r) => r.date && String(r.date).slice(0, 10) <= today && (r.src !== "memory" || DONE_WORD.test(r.what)));
  if (!recs.length) return null;
  const r = recs[0], days = Math.round((Date.parse(today + "T12:00:00") - Date.parse(r.date + "T12:00:00")) / DAY);
  return { kind: "last", t: days === 0 ? "The last time: {d} (today) — {w}." : days === 1 ? "The last time: {d} (yesterday) — {w}." : days > 1 ? "The last time: {d} ({n} days ago) — {w}." : "The last time: {d} — {w}.", v: { d: r.date, n: days, w: r.what },
    en: `The last time: ${r.date}${days >= 0 ? ` (${days === 0 ? "today" : days === 1 ? "yesterday" : days + " days ago"})` : ""} — ${r.what}.`,
    ar: `آخر مرة: ${r.date}${days >= 0 ? ` (${days === 0 ? "اليوم" : days === 1 ? "أمس" : "منذ " + days + " يوم"})` : ""} — ${r.what}.`,
    refs: refsOf(recs), rows: recs.slice(0, 6).map((x) => [x.date, x.what]), open: r.src, sources: [...new Set(recs.map((x) => x.src))] };
}

// v9.9.38 (the 1M test: "what are my subscriptions?" went to the AI): the subscriptions you pay, from People & plans and from Money
const SUBS_Q = /\b(?:my|the|all)\s+(?:monthly\s+)?subscriptions\b|\bwhat (?:am i|do i) (?:subscribed to|pay for every month)\b|\bsubscriptions? (?:do|am) i\b|اشتراكاتي|الاشتراكات (?:اللي|بتاعتي)|انا مشترك في ايه|بدفع اشتراك في ايه/i;
const SUB_CAT = /^(?:subs|subscriptions?|اشتراكات)$/i;
// (v10.9.9 A2: "NETFLIX.COM" in Money and "Netflix" in People & plans were two subscriptions — one key per brand)
const brandKey = (x) => fold(String(x || "")).replace(/\.(?:com|net|eg|io|co)\b/g, " ").replace(/[^\p{L}\p{N} ]+/gu, " ").trim().split(/\s+/)[0] || "";
// v10.9.13 D6A: the ONE subscriptions list (subslist.js) — what you told Attune + Money + receipts + messages, one line each, per currency
function subs(q, s, now) {
  let list = null;
  try { list = s.subs || subsList({ life: s.life, R: overpayCheck({ ledger: s.ledger, now }), ledger: s.ledger, cancelled: s.cancelled || {}, now }); } catch (e) { list = { lines: [], perMonth: {} }; }
  const out = list.lines;
  if (!out.length) return { kind: "subs", t: "I don't see any subscriptions yet — add one in People & plans (“Netflix 200 a month”) and I'll keep track.", en: "I don't see any subscriptions yet — add one in People & plans (“Netflix 200 a month”) and I'll keep track.", ar: "مش شايف اشتراكات لسه — ضيف واحد في الناس والالتزامات («نتفليكس 200 كل شهر») وأنا أتابعه.", open: "life", sources: ["life", "money"] };
  const per = Object.entries(list.perMonth), m = per.map(([c, v]) => num(Math.round(v)) + " " + c).join(" + "), y = per.map(([c, v]) => num(Math.round(v * 12)) + " " + c).join(" + ");
  const SRC = { told: "life", money: "money", receipt: "guardian", message: "guardian" };
  return { kind: "subs", t: pl(out.length, "1 subscription · about {m} a month ({y} a year). Biggest: {b}.", "{n} subscriptions · about {m} a month ({y} a year). Biggest: {b}."), v: { n: out.length, m, y, b: out[0].name },
    en: `${out.length} subscription${out.length === 1 ? "" : "s"} · about ${m} a month (${y} a year). Biggest: ${out[0].name}.`,
    ar: `${out.length === 1 ? "اشتراك واحد" : out.length === 2 ? "اشتراكين" : out.length <= 10 ? out.length + " اشتراكات" : out.length + " اشتراك"} · حوالي ${m} في الشهر (${y} في السنة). أكبرهم: ${out[0].name}.`,
    rows: out.slice(0, 12).map((x) => [x.name, num(Math.round(x.perMonth)) + " " + x.currency + " / month · " + tr(SOURCE_LABEL[x.from])]), open: "guardian", sources: [...new Set(out.flatMap((x) => x.sources.map((k) => SRC[k])))] };
}
// v10.9.8 (the walk-through's HARD run): direction marks a phone adds and doubled spaces never change the question ("owes  me")
const clean = (q) => String(q || "").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c]/g, "").replace(/[ \t]+/g, " ").trim()
  // (v10.9.9 A2: what people put after the question — "(roughly)", "— thanks", "?!", an emoji — is not part of it)
  .replace(/(?:[\s\n]*(?:[—–-]+\s*)?(?:\((?:roughly|approx\.?|approximately|about|more or less|تقريبا|تقريبًا|ta2reeban)\)|thanks|thank you|thx|pls|please|ok|okay|تمام|شكرا|شكرًا|\p{Extended_Pictographic}|\uFE0F|!+))+\s*$/giu, "")
  .replace(/([?؟])[?؟!]+\s*$/u, "$1")
  // (v10.9.9 A2: "btw …", "quick q: …", "hey attune, …" in front — the question is what comes after)
  .replace(/^(?:(?:hey|hi|ok so|okay so|btw|by the way|quick q|quick question|question|hey attune|attune|ya attune)[\s,:;!—-]+)+/i, "")
  // ("remind me, what do I have today?" / "tell me, …" asks — the comma and the question after it say so; "remind me to …" is untouched)
  // (a numbered question — "2 questions:", "1)", "Q2:", «سؤال ٢:» — is still the question)
  .replace(/^(?:\d+\)|[١-٩]\)|#\d+|q\d+\s*:|\d+\s+questions?\s*:|one more(?:\s*\([\d٠-٩]+\/[\d٠-٩]+\))?\s*:|سؤالين\s*:|سؤال\s*[\d٠-٩]+\s*:|تاني مرة\s*:|so2al\s*:|\d+\s+so2alat\s*:)\s*/iu, "")
  .replace(/(?<![\p{L}])(?:remind me|tell me|fakarny|fakarni|فكرني|قولي)\s*[,،:—\-|.…]+\s*(?:(?:يا [أإا]تيون|معلش|بص|please|ok|sorry)\s*[,،:—\-|.…]*\s*)?(?=(?:what|when|do|does|did|how|anything|who|which|is|are)\b|(?:عندي|ورايا|امت[يى]|كام|ايه|مين)(?![\p{L}]))/iu, "");
// v10.9.9 A2: questions the readers sent the wrong way (tests/mydata/gen.mjs)
const TOTAL_Q = /\b(?:in total|so far|altogether|all (?:in all|together)|total (?:i|we) (?:paid|spent)|ever)\b/i;
const CAT_NAME = /^(?:my |the )?(?:food|eating out|groceries|transport|transportation|bills|shopping|health|fun|coffee|gifts|other)$/i;   // ("rent" is paid to someone — a thing, not only a category)
const WHEN_IS = /^(?:when(?:'s| is| was| do i have| am i| are) (?:my|the|our)|what time is (?:my|the)|what day is (?:my|the))\b/i;
export function kindOf(q, stores = {}) {
  const t = clean(q);
  if (TOP_Q.test(t)) return "money";
  if (NEXT_PAY.test(t) || /^(?:balance|next-income)$/.test(myMoneyIntent(t))) return "money";   // (REPAIR P2: "when is my next salary?", "balance" are Money's — never the due list / the web)
  if (WHEN_IS.test(t.trim()) && !/\b(last|paid|pay|spend|spent)\b/i.test(t)) return "due";
  const MONTH_SPAN = /\b(?:this|last) (?:week|month|year)\b|\b(?:in|for|during) (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;
  if (TOTAL_Q.test(t) && !MONTH_SPAN.test(t) && (PAID_FOR.test(t) || /\btotal (?:i|we) (?:paid|spent)\b/i.test(t)) && !CAT_NAME.test(termOf(t).replace(TOTAL_Q, "").trim())) return "paid-for";
  // (a paper's expiry is a date question even when the paper is the rent contract — never "money on rent")
  if (/\b(expir\w*|renew\w*)\b|هينتهي|بينتهي|ينتهي|تنتهي|تجديد|beyentehy|byentehy|hayentehy/i.test(t) && DUE.test(t)) return "due";
  if (HISTORY.test(t)) return "history";
  if (LAST.test(t)) return "last";
  // (v10.9.9 A2: "what did I spend in total for November?" — November is WHEN, not what it was paid for)
  if (PAID_FOR.test(t) && !catAsked(termOf(t)) && !AR_CAT.test(termOf(t).replace(SPAN_WORDS, " ").replace(/[?؟!.,]+/g, " ").trim().split(/\s+/)[0] || "") && !/^(?:(?:in total|total)\s+)?(?:for|in|during)?\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$|^(?:this|last) (?:week|month|year)$/i.test(termOf(t).trim()) && !/\b(?:spend|spent) in total (?:for|in|during) (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(t)) return "paid-for";
  if (OWED_IN.test(t)) return "owed-in";
  if (/\b(installments?|instalments?|debts?|loans?)\b|اقساط|أقساط|القسط|ديوني|جمعيه|جمعية/i.test(t) || (OWED_OUT.test(t) && !myMoneyIntent(t))) return "owed-out";
  if (labTestOf(t) && (LAB_Q.test(t) || /\b(my|mum|mom|dad|her|his)\b|بتاع|بتاعت|بتاعي|عندي|ماما|بابا/i.test(t) || /\?|؟/.test(t)) && !SUGAR_NOW.test(t.replace(/hba1c|a1c|السكر التراكمي|التراكمي/gi, ""))) return "lab";
  if (SUGAR_NOW.test(t) && !/hba1c|a1c|التراكمي/i.test(t)) return "sugar";
  if (MEDS.test(t)) return "meds";
  if (FOOD.test(t)) return "food";
  // v9.0: "remind me to pay…" (in any of the 20 languages) is something to set, not a money question
  if (lexSignals(t).has("action") && !/[?؟]\s*$/.test(t)) return "search";
  if (SUBS_Q.test(t) && (/[?؟]\s*$/.test(t) || /^(?:what|which|list|show|how many|tell me|كام|ايه|إيه|وريني|قولي)\b/i.test(t.trim()))) return "subs";   // v9.9.38
  if (myMoneyIntent(t) || catAsked(t) || /\b(spend|spent|spending|earn|earned|income|expenses?|balance|went on|go on|goes on)\b|صرفت|مصاريف|دخل|رصيد/i.test(t)) return "money";
  if (DUE.test(t)) return "due";
  if (DAY_Q.test(t) && DAY_HAVE.test(t)) return "due";   // v10.9.8 "what do I have tomorrow?"
  return "search";
}

// ---- the answers -------------------------------------------------------------------------------------------------------------------
// v9.9.38 (the 1M test, part D: "2 people owe you 10,000" — Sara's open 2,500 counted as 0): an open loan or debt (no instalments, no
// total) still owes its amount, less what was paid of it; a plan that repeats (rent, Netflix) has no "left"
const prog = (c, now) => { const p = progressOf(c, now); if (p.left == null && !c.every && +c.amount > 0) return { ...p, left: Math.max(0, +c.amount - (p.paidAmount || 0)) }; return p; };
function owedIn(q, s, now) {
  const items = ((s.life && s.life.items) || []).filter((c) => c.dir === "in" && stillOpen(c));   // (REPAIR P3: an ended / deleted debt is no debt)
  let who = items.map((c) => c.person).filter(Boolean).find((p) => fold(q).includes(fold(p)));
  // v10.9.8 (new-user walk-through: «أحمد عليه كام؟» → "أحمد owes you nothing" with "Ahmed" saved): the same name in the other script
  // (v10.9.9 A2: «ليلى» lost its «ل» as if it were «ل» = "to" — a name that starts with ل / و / ب is tried whole too: Laila, Walid, Basma)
  if (!who) { const qk = new Set(fold(q).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2).flatMap((w) => [nKey(w), nKey(w.replace(/^(?:ول|وب|ل|و|ب)(?=[\u0621-\u064a]{3})/, ""))])); who = items.map((c) => c.person).filter(Boolean).find((p) => fold(p).split(/\s+/).every((w) => qk.has(nKey(w)))); }
  // v9.9.38 (the 1M test, part D: "how much does Hany owe me?" answered with EVERYONE's total when Hany owed nothing): a person named in
  // the question who has nothing in People & plans owes nothing — never the others' total
  if (!who) { const m = /\b(?:does|did|is|has)\s+([\p{L}][\p{L}'’-]{1,24})\s+(?:still\s+)?(?:owe|owes|have to pay|need to pay)\b|\bhow much (?:does|do)\s+([\p{L}][\p{L}'’-]{1,24})\s+owe\b/iu.exec(q)
      || /(?:^|\s)([ء-ي]{2,})\s+(?:عليه|عليها)\s+(?:لسه\s+)?(?:كام|حاجة|فلوس)/u.exec(q);
    const nm = m && (m[1] || m[2]); if (nm && !/^(?:anyone|anybody|someone|somebody|everyone|people|others|folks|guys|friends|he|she|they|it|who|that|this|مين|حد|محدش|اي|أي|كل|هو|هي|هما|الناس)$/i.test(nm)) return { kind: "owed-in", t: "{w} owes you nothing in People & plans.", v: { w: nm }, en: `${nm} owes you nothing in People & plans.`, ar: `مفيش على ${nm} حاجة في الناس والالتزامات.`, open: "life", sources: ["life"] }; }
  const list = (who ? items.filter((c) => c.person === who) : items).map((c) => ({ c, p: prog(c, now) })).filter((x) => x.p.left == null || x.p.left > 0);
  if (!list.length) return { kind: "owed-in", t: who ? "{w} owes you nothing in People & plans." : "Nobody owes you anything in People & plans.", v: { w: who }, en: who ? `${who} owes you nothing in People & plans.` : "Nobody owes you anything in People & plans.", ar: who ? `مفيش على ${who} حاجة في الناس والالتزامات.` : "محدش عليه فلوس ليك في الناس والالتزامات.", open: "life", sources: ["life"] };
  const cur = list[0].c.currency || "";
  const total = list.reduce((a, x) => a + (x.p.left || 0), 0);
  // persona 9 (a year of use: Sara borrowed four times): one row per PERSON with all they still owe — "9 people" was 4 people, 9 loans
  const byWho = new Map();
  for (const { c, p } of list) { const k = fold(c.person || c.title || c.kind); const g = byWho.get(k) || { name: c.person || c.title || c.kind, left: 0, n: 0, next: "", cur: c.currency || cur }; g.left += p.left || 0; g.n++; if (p.next && (!g.next || p.next.date < g.next)) g.next = p.next.date; byWho.set(k, g); }
  const people = [...byWho.values()].sort((a, b) => b.left - a.left), arQ = /[\u0600-\u06FF]/.test(q);
  const rows = people.map((g) => [g.name + (g.n > 1 ? (arQ ? (g.n === 2 ? " (مرتين)" : ` (${g.n} مرات)`) : ` (${g.n} loans)`) : ""), `${num(g.left)} ${g.cur}${g.next ? " → " + g.next : ""}`]);
  const np = people.length;
  return { kind: "owed-in", t: who ? pl(list[0].p.paidCount, "{w} still owes you {a} (1 payment received so far).", "{w} still owes you {a} ({n} payments received so far).") : pl(np, "1 person owes you {a} in all.", "{n} people owe you {a} in all."),
    v: { w: who, a: num(total) + " " + cur, n: who ? list[0].p.paidCount : np },
    en: who ? `${who} still owes you ${num(total)} ${cur} (${list[0].p.paidCount} payment${list[0].p.paidCount === 1 ? "" : "s"} received so far).` : `${np} ${np === 1 ? "person owes" : "people owe"} you ${num(total)} ${cur} in all.`,
    ar: who ? `لسه على ${who} ليك ${num(total)} ${cur} (استلمت ${list[0].p.paidCount} دفعة لحد دلوقتي).` : np === 1 ? `شخص واحد عليه ليك ${num(total)} ${cur}.` : `${np} أشخاص عليهم ليك ${num(total)} ${cur} في المجموع.`, rows, open: "life", sources: ["life"] };
}
function owedOut(q, s, now) {
  // v10.9.9 A2 ("how much do I owe Sara?" was answered with the total of every commitment, Netflix included): a person named → that person
  { const ppl = ((s.life && s.life.items) || []).filter((c) => c.dir !== "in" && c.person && stillOpen(c));
    const qk = new Set(fold(q).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2).flatMap((w) => [nKey(w), nKey(w.replace(/^(?:ول|وب|ل|و|ب)(?=[\u0621-\u064a]{3})/, ""))]));
    const who = ppl.map((c) => c.person).find((p) => fold(p).split(/\s+/).every((w) => qk.has(nKey(w))));
    const named = /\b(?:owe|pay)\s+([\p{L}][\p{L}'’-]{1,24})\b/iu.exec(q), nm = who || (named && !/^(?:anyone|anybody|someone|everyone|nobody|them|him|her|the|my|for|back|money|it|this|that|in|on|at|to|a|an|all|any|anything|in total|total|you|me|us|so|much|more|less|now|still|today|monthly|each|every|roughly|exactly|currently|approx|approximately|about|around|altogether|overall|now|right|still|pls|please|plz|thanks|thx|ok|okay)$/i.test(named[1]) && (isFirstName(named[1]) || (/^\p{Lu}/u.test(named[1]) && q !== q.toUpperCase())) ? named[1] : "");   // (an ALL-CAPS sentence says nothing about names)   // (REPAIR P2: "how much do I owe in total?" — «in» is never a person)
    if (nm) { const mine = ppl.filter((c) => c.person === who).map((c) => ({ c, p: prog(c, now) })).filter((x) => x.p.left == null || x.p.left > 0);
      const left = mine.reduce((a, x) => a + (x.p.left != null ? x.p.left : +x.c.amount || 0), 0), cur = (mine[0] && mine[0].c.currency) || "";
      if (!mine.length) return { kind: "owed-out", t: "You owe {w} nothing in People & plans.", v: { w: nm }, en: `You owe ${nm} nothing in People & plans.`, ar: `مش عليك حاجة ل${nm} في الناس والالتزامات.`, open: "life", sources: ["life"] };
      return { kind: "owed-out", t: "You still owe {w} {a}.", v: { w: who, a: num(left) + " " + cur }, en: `You still owe ${who} ${num(left)} ${cur}.`, ar: `لسه عليك ل${who} ${num(left)} ${cur}.`,
        refs: mine.map((x) => ({ src: "life", ref: x.c.id, what: x.c.person + " · " + num(x.c.amount) + " " + cur, date: x.c.start || "" })).length ? refsOf(mine.map((x) => ({ src: "life", ref: x.c.id, what: x.c.person + " · " + num(x.c.amount) + " " + cur, date: x.c.start || "" }))) : [],
        rows: mine.map(({ c, p }) => [c.title || c.person, `${num(p.left != null ? p.left : c.amount)} ${c.currency || cur}`]), open: "life", sources: ["life"] }; } }
  // (REPAIR P2: "do I owe anyone?" listed Netflix — a question about owing / debts is about what you owe, never a subscription)
  const owing = /\b(?:owe|owing|debts?|loans?|borrow\w*)\b|ديون|ديوني|عليا|عليّا|مديون|سلف/i.test(q);
  const items = ((s.life && s.life.items) || []).filter((c) => c.dir !== "in" && stillOpen(c) && !(owing && c.kind === "subscription")).map((c) => ({ c, p: prog(c, now) })).filter((x) => x.p.left == null || x.p.left > 0);
  if (!items.length) return { kind: "owed-out", t: "You have no installments or debts in People & plans.", en: "You have no installments or debts in People & plans.", ar: "مش عليك أقساط أو ديون في الناس والالتزامات.", open: "life", sources: ["life"] };
  const cur = items[0].c.currency || "", left = items.reduce((a, x) => a + (x.p.left || 0), 0);
  const next = items.map((x) => x.p.next).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date))[0];
  return { kind: "owed-out", t: next ? pl(items.length, "You still have {a} to pay on 1 commitment; the next is {b} on {d}.", "You still have {a} to pay across {n} commitments; the next is {b} on {d}.") : pl(items.length, "You still have {a} to pay on 1 commitment.", "You still have {a} to pay across {n} commitments."),
    v: { a: num(left) + " " + cur, n: items.length, b: next ? num(next.amount) + " " + cur : "", d: next ? next.date : "" },
    en: `You still have ${num(left)} ${cur} to pay across ${items.length} commitment${items.length === 1 ? "" : "s"}${next ? `; the next is ${num(next.amount)} ${cur} on ${next.date}` : ""}.`,
    ar: `لسه عليك ${num(left)} ${cur} في ${items.length} التزام${next ? `؛ القادم ${num(next.amount)} ${cur} يوم ${next.date}` : ""}.`,
    // v8.6 (the 2-month test showed "netflix · 0 EGP · 0/?"): an open-ended one (a subscription) says what it costs each time
    rows: items.map(({ c, p }) => [c.title || c.person || c.kind, (c.count > 0 || c.kind === "debt" ? `${num(p.left || 0)} ${c.currency || cur} · ${p.paidCount}/${c.count || 1}` : `${num(c.amount || 0)} ${c.currency || cur} ${c.every === "week" ? "a week" : c.every === "year" ? "a year" : "a month"}`) + (p.next ? " → " + p.next.date : "")]), open: "life", sources: ["life"] };
}
function lab(q, s) {
  const care = s.care || {}, test = labTestOf(q), m = memberAsked(q, care.members);
  const labs = (care.labs || []).filter((x) => !m || x.member === m.id);
  const tr0 = trendOf(labs, test);
  const who = m ? m.name : "";
  if (!tr0.length) return { kind: "lab", en: `No ${test} result${who ? " for " + who : ""} in Family health yet. Add a lab report there.`, ar: `لا توجد نتيجة ${test}${who ? " لـ" + who : ""} في صحة العائلة بعد. أضف تقرير التحليل هناك.`, open: "care", sources: ["care"] };
  const L = tr0[tr0.length - 1], P = tr0.length > 1 ? tr0[tr0.length - 2] : null;
  const range = L.low != null || L.high != null ? ` (the report's range: ${[L.low, L.high].filter((x) => x != null).join("–")})` : "";
  const dir = P ? (L.value < P.value ? "down" : L.value > P.value ? "up" : "the same") : "";
  const verdict = L.flag === "in range" ? "in range" : L.flag ? L.flag : "";
  const en = `${who ? who + "'s" : "Your"} latest ${test} is ${L.value} ${L.unit || ""} on ${L.date}${range}${verdict ? " — " + verdict : ""}.` + (P ? ` It went ${dir} from ${P.value} on ${P.date}.` : "");
  const ar = `آخر ${test}${who ? " لـ" + who : ""}: ${L.value} ${L.unit || ""} يوم ${L.date}${verdict ? " — " + (verdict === "in range" ? "ضمن المعدل" : verdict === "high" ? "مرتفع" : "منخفض") : ""}.` + (P ? ` ${dir === "down" ? "انخفض" : dir === "up" ? "ارتفع" : "لم يتغير"} من ${P.value} يوم ${P.date}.` : "");
  return { kind: "lab", en: en + " Ask your doctor what it means for you.", ar: ar + " اسأل طبيبك عن معناها لك.", rows: tr0.slice(-6).map((x) => [x.date, `${x.value} ${x.unit || ""}`]), open: "care", sources: ["care"] };
}
function sugar(q, s, now) {
  const g = ((s.care && s.care.labs) || []).filter((x) => /glucose/i.test(x.test) && x.at).sort((a, b) => a.at - b.at);
  if (!g.length) return { kind: "sugar", t: "No blood sugar readings yet. Save one on Family health → Today.", en: "No blood sugar readings yet. Save one on Family health → Today.", ar: "لا توجد قراءات للسكر بعد. سجّل قراءة في صحة العائلة ← اليوم.", open: "care", sources: ["care"] };
  const L = g[g.length - 1], week = g.filter((x) => x.at > now - 7 * DAY), lows = week.filter((x) => mgdl(x.value, x.unit) < 70).length;
  const avg = week.length ? Math.round(week.reduce((a, x) => a + mgdl(x.value, x.unit), 0) / week.length) : null;
  return { kind: "sugar", en: `Last reading: ${L.value} ${L.unit} at ${new Date(L.at).toTimeString().slice(0, 5)} on ${iso(L.at)}.${avg != null ? ` This week: ${week.length} readings, average ${avg} mg/dL, ${lows} low.` : ""}`,
    ar: `آخر قراءة: ${L.value} ${L.unit} الساعة ${new Date(L.at).toTimeString().slice(0, 5)} يوم ${iso(L.at)}.${avg != null ? ` هذا الأسبوع: ${week.length} قراءات، المتوسط ${avg} ملجم/دل، ${lows} منخفضة.` : ""}`,
    rows: g.slice(-6).map((x) => [iso(x.at) + " " + new Date(x.at).toTimeString().slice(0, 5), `${x.value} ${x.unit}`]), open: "care", sources: ["care"] };
}
function meds(q, s, now) {
  const care = s.care || {}, m = memberAsked(q, care.members), day = iso(now);
  const list = (care.meds || []).filter((x) => !x.stopped && activeOn(x, day) && (!m || x.member === m.id));
  if (!list.length) return { kind: "meds", en: `No medicines${m ? " for " + m.name : ""} in Family health.`, ar: `لا توجد أدوية${m ? " لـ" + m.name : ""} في صحة العائلة.`, open: "care", sources: ["care"] };
  const doses = dosesOn(care, now).filter((d) => !m || d.med.member === m.id);
  const left = doses.filter((d) => !d.taken);
  return { kind: "meds", en: `${m ? m.name + " takes" : "Taking"} ${list.length} medicine${list.length === 1 ? "" : "s"}. Today: ${doses.length - left.length} of ${doses.length} doses taken${left.length ? `; next ${left[0].med.name} at ${left[0].time}` : ""}.`,
    ar: `${m ? m.name + " يأخذ" : "تأخذ"} ${list.length} دواء. اليوم: أُخذت ${doses.length - left.length} من ${doses.length} جرعات${left.length ? `؛ التالي ${left[0].med.name} الساعة ${left[0].time}` : ""}.`,
    rows: list.map((x) => [`${x.name} ${x.strength || ""}`.trim(), [x.dose, (x.times || []).join(", "), x.food].filter(Boolean).join(" · ")]), open: "care", sources: ["care"] };
}
function food(q, s, now) {
  const days = (s.fit && s.fit.days) || {}, span = spanOf(q, now);
  const keys = Object.keys(days).filter((k) => k >= span.from && k <= span.to).sort();
  const sumDay = (d) => Object.values(d.meals || {}).flat().filter((x) => x && x.kcal != null).reduce((a, x) => ({ kcal: a.kcal + (x.kcal || 0), p: a.p + (x.p || 0), c: a.c + (x.c || 0), f: a.f + (x.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
  const per = keys.map((k) => [k, sumDay(days[k])]).filter(([, v]) => v.kcal > 0);
  if (!per.length) return { kind: "food", en: `Nothing is logged in Fit & Food for ${span.label[0]}.`, ar: `لا شيء مسجل في اللياقة والطعام لـ${span.label[1]}.`, open: "fit", sources: ["fit"] };
  const tot = per.reduce((a, [, v]) => ({ kcal: a.kcal + v.kcal, p: a.p + v.p, c: a.c + v.c, f: a.f + v.f }), { kcal: 0, p: 0, c: 0, f: 0 });
  const n = per.length, one = n === 1, r = (x) => Math.round(one ? x : x / n);
  const what = /protein|بروتين/i.test(q) ? "p" : /carb|كربوهيدرات|كارب/i.test(q) ? "c" : /\bfat\b|دهون/i.test(q) ? "f" : "kcal";
  const name = { kcal: ["calories", "سعرات"], p: ["protein", "بروتين"], c: ["carbohydrates", "كربوهيدرات"], f: ["fat", "دهون"] }[what], unit = what === "kcal" ? ["kcal", "سعر"] : ["g", "جم"];
  return { kind: "food", en: `${one ? "" : "On average, "}${r(tot[what])} ${unit[0]} of ${name[0]} ${one ? "on " + per[0][0] : `a day over ${n} logged days (${span.label[0]})`}. Calories ${r(tot.kcal)} · protein ${r(tot.p)} g · carbohydrates ${r(tot.c)} g · fat ${r(tot.f)} g${one ? "" : " a day"}.`,
    ar: `${one ? "" : "في المتوسط "}${r(tot[what])} ${unit[1]} ${name[1]} ${one ? "يوم " + per[0][0] : `يوميًا خلال ${n} أيام مسجلة (${span.label[1]})`}. السعرات ${r(tot.kcal)} · بروتين ${r(tot.p)} جم · كربوهيدرات ${r(tot.c)} جم · دهون ${r(tot.f)} جم.`,
    rows: per.slice(-7).map(([k, v]) => [k, `${Math.round(v.kcal)} kcal · P ${Math.round(v.p)} · C ${Math.round(v.c)} · F ${Math.round(v.f)}`]), open: "fit", sources: ["fit"] };
}
function due(q, s, now) {
  // "what do I have tomorrow / today?" → that day only
  if (DAY_Q.test(q) && DAY_HAVE.test(q)) {
    const tmr = /\b(tomorrow)\b|بكر[هة]|\bbokra\b/i.test(q), day = iso(now + (tmr ? DAY : 0)), list = [];
    const hm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
    for (const r of s.reminders || []) if (r.at && iso(r.at) === day) list.push({ k: hm(r.at), what: `${hm(r.at)} ${r.title}`, src: "reminders", ref: r.id });
    for (const x of ((s.radar && s.radar.items) || [])) if (x.status !== "done" && x.date === day) list.push({ k: "", what: x.title, src: "radar", ref: x.id });
    for (const d of dueSoon(s.life || { items: [] }, now, 2)) if (d.date === day) list.push({ k: "", what: `${d.c.dir === "in" ? "+" : "−"}${num(d.amount)} ${d.c.currency || ""} · ${d.c.person || d.c.title || d.c.kind}`, src: "life", ref: d.c.id });
    list.sort((a, b) => a.k.localeCompare(b.k));
    const w = list.map((x) => x.what).join("; ");
    const t = list.length ? (tmr ? "Tomorrow ({d}): {w}." : "Today ({d}): {w}.") : (tmr ? "Nothing planned for tomorrow ({d})." : "Nothing planned for today ({d}).");
    return { kind: "due", t, v: { d: day, w }, en: t.replace("{d}", day).replace("{w}", w),
      ar: list.length ? `${tmr ? "بكره" : "النهارده"} (${day}): ${w}.` : `مفيش حاجة ${tmr ? "بكره" : "النهارده"} (${day}).`,
      refs: refsOf(list), rows: list.map((x) => [day, x.what]), open: list.length ? list[0].src : "reminders", sources: [...new Set(list.map((x) => x.src))] };
  }
  // v10.9.8 (new-user walk-through: "when does my passport expire?" → "call the bank on 25 Nov"): a thing NAMED in the question is
  // answered by itself, whatever its date
  const STOPW = /^(when|what|which|does|did|do|will|my|the|is|are|expire|expires|expiry|expiring|expired|due|renew|renewal|renews|end|ends|date|next|have|got|anything|planned|plans|tomorrow|today|tonight|this|week|month|year|امتي|إمتى|امتى|ميعاد|معاد|هينتهي|ينتهي|بينتهي|تنتهي|تجديد|بتاع|بتاعي|بتاعتي|عندي|ايه|إيه|بكره|بكرة|النهارده|emta|emte|el|bta3|bta3i|beyentehy|hayentehy|byentehy|3andi|3ndi|eh|bokra|naharda|ennaharda)$/i;
  // (the paper's name in the other language: «جواز السفر» asks about the "Passport" saved in English, "licence" about «رخصة»)
  const SYN = [["barber", "haircut", "حلاق", "7ala2"], ["dentist", "اسنان", "asnan"], ["passport", "جواز", "باسبور", "basbor", "gawaz"], ["licence", "license", "رخصه", "رخصة", "rokhsa"], ["visa", "فيزا", "تاشيره", "تأشيرة"], ["insurance", "تامين", "تأمين", "ta2meen"], ["id", "بطاقه", "بطاقة", "beta2a", "national"], ["contract", "عقد"], ["rent", "ايجار", "إيجار", "egar"], ["subscription", "اشتراك", "eshtrak"]].map((g) => g.map(fold));
  const qw0 = fold(q).split(/[^\p{L}\p{N}]+/u).filter((w) => (w.length >= 3 || w === "id") && !STOPW.test(w));
  const qw = [...new Set(qw0.flatMap((w) => [w, ...(SYN.find((g) => g.some((x) => x === w || w === "ال" + x || (x.length >= 4 && w.startsWith(x)))) || [])]))];
  const today0 = iso(now), daysTo = (d) => Math.round((Date.parse(d + "T12:00:00") - Date.parse(today0 + "T12:00:00")) / DAY);
  if (qw.length) {
    const cand = [];
    for (const x of ((s.radar && s.radar.items) || [])) if (x.status !== "done" && x.date && x.title) cand.push({ date: x.date, title: x.title, src: "radar", ref: x.id });
    // (a reminder doesn't expire: "when does the rent contract expire?" is never answered with "pay the rent")
    const expiryQ = /\b(expir\w*|renew\w*)\b|هينتهي|بينتهي|ينتهي|تنتهي|تجديد|beyentehy|byentehy|hayentehy/i.test(q);
    if (!expiryQ) for (const r of s.reminders || []) if (r.at && r.title) cand.push({ date: iso(r.at), title: r.title, src: "reminders", ref: r.id });
    // (a word's «ال» / "el" in front never decides — «الفيزا» is «فيزا»; a prefix counts only from 4 letters — "car" is not "card")
    const bare = (w) => (w.length > 4 ? w.replace(/^ال/, "") : w);
    const same = (w, t) => t === w || (t.length >= 4 && w.length >= 4 && (t.startsWith(w) || w.startsWith(t)));
    // each word asked counts once (with its other-language names); "car" / «العربية» alone never picks a paper ("car licence" is not
    // "Car insurance") — the paper with the most of the asked words wins
    const GENERIC = /^(car|cars|my|el|عربيه|العربيه|3arabeya|3arabiya|el3arabeya)$/;
    const groups = qw0.map((w) => ({ g: GENERIC.test(w) ? 0 : 1, ws: [w, ...(SYN.find((g) => g.some((x) => x === w || w === "ال" + x || (x.length >= 4 && w.startsWith(x)))) || [])].map(bare) }));
    const score = (c) => { const tw = fold(c.title).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(bare); return groups.reduce((a, gr) => a + (gr.ws.some((w) => tw.some((t) => same(w, t))) ? gr.g : 0), 0); };
    const best = Math.max(0, ...cand.map(score));
    const hit = cand.filter((c) => best > 0 && score(c) === best)
      .sort((a, b) => (a.date >= today0) - (b.date >= today0) || a.date.localeCompare(b.date)).reverse();
    const up = hit.filter((c) => c.date >= today0).sort((a, b) => a.date.localeCompare(b.date)), one = up[0] || hit[0];
    if (one) {
      const n = daysTo(one.date), a = Math.abs(n);
      const t = n === 0 ? "{w}: today ({d})." : n > 0 ? pl(a, "{w}: {d} — in 1 day.", "{w}: {d} — in {n} days.") : pl(a, "{w}: {d} — 1 day ago.", "{w}: {d} — {n} days ago.");
      const en = t.replace("{w}", one.title).replace("{d}", one.date).replace("{n}", a);
      return { kind: "due", t, v: { w: one.title, d: one.date, n: a }, en, ar: n === 0 ? `${one.title}: النهارده (${one.date}).` : n > 0 ? `${one.title}: ${one.date} — كمان ${a} يوم.` : `${one.title}: ${one.date} — من ${a} يوم.`,
        refs: refsOf([one]), rows: [...up, ...hit.filter((c) => c.date < today0)].slice(0, 6).map((c) => [c.date, c.title]), open: one.src, sources: [one.src] };
    }    // a paper asked about by name that has no date saved: say so — never answer with something else ("call the bank on 25 Nov")
    if (/expir|renew|امت[يى]|هينتهي|ينتهي|بينتهي|تنتهي|تجديد|beyentehy|byentehy|hayentehy|\bemta\b/i.test(q) && !DAY_Q.test(q)) {
      const w = qw0.join(" ");
      return { kind: "due", t: "Nothing saved for “{w}” yet — add its date and Attune will remind you.", v: { w }, en: `Nothing saved for “${w}” yet — add its date and Attune will remind you.`,
        ar: `مفيش حاجة متسجلة لـ«${w}» — ضيف تاريخها و Attune هيفكرك.`, open: "radar", sources: ["radar"] };
    }
  }
  const span = /\bmonth\b|الشهر/i.test(q) ? 31 : /\bweek\b|الاسبوع|الأسبوع/i.test(q) ? 7 : 30;
  const today = iso(now), until = iso(now + span * DAY), out = [];
  for (const x of ((s.radar && s.radar.items) || [])) if (x.status !== "done" && x.date && x.date <= until) out.push({ date: x.date, what: x.title + (x.amount ? ` · ${num(x.amount)} ${x.currency || ""}` : ""), src: "radar", ref: x.id });
  for (const d of dueSoon(s.life || { items: [] }, now, span)) out.push({ date: d.date, what: `${d.c.dir === "in" ? "+" : "−"}${num(d.amount)} ${d.c.currency || ""} · ${d.c.person || d.c.title || d.c.kind}`, src: "life", ref: d.c.id });
  for (const r of s.reminders || []) if (r.at && r.at >= now && r.at <= now + span * DAY) out.push({ date: iso(r.at), what: r.title, src: "reminders", ref: r.id });
  out.sort((a, b) => a.date.localeCompare(b.date));
  const late = out.filter((x) => x.date < today).length;
  if (!out.length) return { kind: "due", t: "Nothing is due in the next {n} days.", v: { n: span }, en: `Nothing is due in the next ${span} days.`, ar: `لا شيء مستحق خلال ${span} يومًا القادمة.`, sources: ["radar", "life", "reminders"] };
  return { kind: "due", t: late ? pl(out.length, "1 thing in the next {s} days, already late. First: {w} on {d}.", "{n} things in the next {s} days, {l} already late. First: {w} on {d}.") : pl(out.length, "1 thing in the next {s} days. First: {w} on {d}.", "{n} things in the next {s} days. First: {w} on {d}."),
    v: { n: out.length, s: span, l: late, w: out[0].what, d: out[0].date },
    en: `${out.length} thing${out.length === 1 ? "" : "s"} in the next ${span} days${late ? `, ${late} already late` : ""}. First: ${out[0].what} on ${out[0].date}.`,
    ar: `${out.length} أشياء خلال ${span} يومًا القادمة${late ? `، منها ${late} متأخرة` : ""}. أولها: ${out[0].what} يوم ${out[0].date}.`,
    refs: refsOf(out), rows: out.slice(0, 12).map((x) => [x.date + (x.date < today ? " ⚠" : ""), x.what]), open: out[0].src, sources: [...new Set(out.map((x) => x.src))] };
}
function search(q, s) {
  const words = fold(q).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3 && !/^(what|when|where|which|how|the|and|did|does|about|my|have|that|with|for|اللي|ايه|امتي|فين|ازاي|هل|كام|عن|في|من)$/.test(w));
  if (!words.length) return null;
  const hit = (txt) => { const t = fold(txt); return words.filter((w) => t.includes(w)).length; };
  const found = [];
  for (const r of s.memory || []) { const n = hit([r.title, r.text, r.output].join(" ")); if (n) found.push({ n, date: r.ts ? iso(r.ts) : "", what: r.title || String(r.text || "").slice(0, 80), src: "memory", ref: r.id }); }
  for (const t of ((s.ledger && s.ledger.txns) || [])) { const n = hit(t.note); if (n) found.push({ n, date: t.date, what: `${t.type === "income" ? "+" : "−"}${num(t.amount)} · ${t.note}`, src: "money", ref: t.id }); }
  for (const x of ((s.radar && s.radar.items) || [])) { const n = hit(x.title + " " + (x.note || "")); if (n) found.push({ n, date: x.date, what: x.title, src: "radar", ref: x.id }); }
  for (const c of ((s.life && s.life.items) || [])) { const n = hit([c.person, c.title, c.kind].join(" ")); if (n) found.push({ n, date: c.start || "", what: [c.person, c.title || c.kind, c.amount ? num(c.amount) + " " + (c.currency || "") : ""].filter(Boolean).join(" · "), src: "life", ref: c.id }); }
  for (const m of ((s.care && s.care.meds) || [])) { const n = hit(m.name); if (n) found.push({ n, date: m.start || "", what: `${m.name} ${m.strength || ""} · ${m.dose || ""}`, src: "care" }); }
  // v8.7 (Ali: "score of Chelsea and Liverpool" → "Found 10 things… the closest: Turkey"): a thing counts only when it has at least
  // half of the question's words — one shared word is not "about this"
  const need = Math.max(1, Math.ceil(words.length / 2));
  for (let i = found.length - 1; i >= 0; i--) if (found[i].n < need) found.splice(i, 1);
  if (!found.length) return null;
  found.sort((a, b) => b.n - a.n || String(b.date).localeCompare(String(a.date)));
  const top = found.slice(0, 10);
  return { kind: "search", t: pl(found.length, "Found 1 thing about this in your data: {w}{d}.", "Found {n} things about this in your data. The closest: {w}{d}."), v: { n: found.length, w: top[0].what, d: top[0].date ? " (" + top[0].date + ")" : "" },
    en: `Found ${found.length} thing${found.length === 1 ? "" : "s"} about this in your data. The closest: ${top[0].what}${top[0].date ? " (" + top[0].date + ")" : ""}.`,
    ar: `لقيت ${found.length} حاجة عن ده في بياناتك. الأقرب: ${top[0].what}${top[0].date ? " (" + top[0].date + ")" : ""}.`,
    refs: refsOf(top), rows: top.map((x) => [x.date || "—", x.what]), open: top[0].src, sources: [...new Set(top.map((x) => x.src))] };
}

/* v8.7 (persona 4, idea 5 — "ask anything over your own life", numbers by code): three questions the readers above got wrong —
   "what did I spend most on this year?" (a ranking), "how much did I spend on uber in September?" (a word in the notes, not its
   whole category), "how much did I give Sara this year?" (People & plans, not only Money). → an answer or null. */
// v10.9.9 A2: "where did most of my money go?", "what took most of my money?", "my biggest expense?" — a ranking of categories
const TOP_Q = /\b(?:where did (?:most of |all )?(?:my|the) money go|most of my money|took (?:the )?most of my money|biggest expenses?|top (?:spending|categor\w*)|spent the most on|spend the most on)\b/i;
function moneyExtra(q, s, now) {
  const t = latinQ(q), ar = /[\u0600-\u06FF]/.test(q), L = s.ledger, cur = (L && L.currency) || "", span = spanOf(q, now);
  const tx = ((L && L.txns) || []).filter((x) => x.type === "expense" && x.date >= span.from && x.date <= span.to);
  if (TOP_Q.test(t) || /\b(spend|spent|spending)\b.*\b(most|biggest|the most)\b|\b(most|biggest)\b.*\b(spend|spent|spending|expense)/i.test(t) || /(صرفت|بصرف|مصاريفي)\s*(أكتر|اكتر|اكثر|أكثر)|(أكتر|اكتر)\s*حاجة\s*(صرفت|بصرف)/.test(t)) {
    if (!tx.length) return null;
    const by = {}; for (const x of tx) by[x.cat || "other"] = (by[x.cat || "other"] || 0) + (+x.amount || 0);
    const rows = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6), tot = tx.reduce((a, x) => a + (+x.amount || 0), 0);
    const CA = { food: "الأكل", groceries: "البقالة", transport: "المواصلات", bills: "الفواتير", rent: "الإيجار", shopping: "التسوق", health: "الصحة", fun: "الخروج", coffee: "القهوة", gifts: "الهدايا", other: "حاجات تانية" };
    return { kind: "money", t: "Most went on {c} {p}: {a} ({r}% of {t}).", v: { c: tr(rows[0][0]), p: spanWords(span), a: num(rows[0][1]) + " " + cur, r: Math.round((rows[0][1] / tot) * 100), t: num(tot) },
      en: `Most went on ${rows[0][0]} ${span.label[0]}: ${num(rows[0][1])} ${cur} (${Math.round((rows[0][1] / tot) * 100)}% of ${num(tot)}).`,
      ar: `أكتر حاجة صرفت عليها ${span.label[1]}: ${CA[rows[0][0]] || rows[0][0]} — ${num(rows[0][1])} ${cur} (${Math.round((rows[0][1] / tot) * 100)}% من ${num(tot)}).`,
      rows: rows.map(([c, a]) => [ar ? CA[c] || c : c, `${num(a)} ${cur} · ${Math.round((a / tot) * 100)}%`]), open: "money", sources: ["money"] };
  }
  const term = askedThing(q) || termOf(q).replace(/\b(in|on|for|during)\s+\w+$/i, "").replace(/\s*(?:في|ف)\s+\S+$/, "").trim();   // (v10.9.13: the thing asked about first)
  if (!term || term.length < 2 || /^(food|groceries|transport|bills|rent|shopping|health|fun|coffee|gifts|other|everything|all|money)$/i.test(term) || /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$/i.test(term)) return null;   // (a month is WHEN — v10.9.9)
  const f = fold(term);
  // a person in People & plans: what was lent / paid to them in the span
  const ppl = ((s.life && s.life.items) || []).filter((c) => c.person && fold(c.person).split(/\s+/)[0] === f.split(/\s+/)[0]);
  if (ppl.length) {
    const made = ppl.filter((c) => { const d = new Date(c.created || 0); const iso0 = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; return iso0 >= span.from && iso0 <= span.to; });
    const lent = made.filter((c) => c.dir === "in").reduce((a, c) => a + (+c.total || +c.amount || 0), 0), left = ppl.filter((c) => c.dir === "in").reduce((a, c) => a + (prog(c, now).left || 0), 0);
    const who = ppl[0].person;
    return { kind: "paid-for", t: pl(made.length, "You lent {w} {a} {p} (once) — {l} still owed.", "You lent {w} {a} {p} ({n} times) — {l} still owed."), v: { w: who, a: num(lent) + " " + cur, p: spanWords(span), n: made.length, l: num(left) },
      en: `You lent ${who} ${num(lent)} ${cur} ${span.label[0]} (${made.length} time${made.length === 1 ? "" : "s"}) — ${num(left)} still owed.`,
      ar: `سلّفت ${who} ${num(lent)} ${cur} ${span.label[1]} (${made.length === 1 ? "مرة واحدة" : made.length === 2 ? "مرتين" : made.length + " مرات"}) — لسه عليه ${num(left)}.`, open: "life", sources: ["life"] };
  }
  // a word in the notes ("uber", «البنزين») — "in total" / "so far" is paid-for's, over all time (v10.9.9 A2)
  if (TOTAL_Q.test(q)) return null;
  // (v10.9.9 A2: "fuel" counts "benzine 92" too — the same thing's other words)
  const alts = [f, ...((f.split(/\s+/).length === 1 && groupOf(f.replace(/^ال/, ""))) || [])].filter((x) => x.length >= 3);
  const hit = tx.filter((x) => { const n = fold(`${x.note || ""} ${x.src || ""}`); return alts.some((a) => n.includes(a)); });
  if (hit.length) { const sum = hit.reduce((a, x) => a + (+x.amount || 0), 0);
    return { kind: "paid-for", t: pl(hit.length, "You spent {a} on “{x}” {p} — 1 payment.", "You spent {a} on “{x}” {p} — {n} payments."), v: { a: num(sum) + " " + cur, x: term, p: spanWords(span), n: hit.length },
      en: `You spent ${num(sum)} ${cur} on “${term}” ${span.label[0]} — ${hit.length} payment${hit.length === 1 ? "" : "s"}.`,
      ar: `صرفت ${num(sum)} ${cur} على «${term}» ${span.label[1]} — ${hit.length} دفعة.`, refs: refsOf(hit.slice(-12).reverse().map((x) => ({ src: "money", ref: x.id, date: x.date, what: `−${num(x.amount)} · ${x.note || x.cat}` }))), rows: hit.slice(-12).reverse().map((x) => [x.date, `${num(x.amount)} · ${x.note || x.cat}`]), open: "money", sources: ["money"] }; }
  return null;
}
/** The answer, or null when nothing in your data fits (the page then offers Chat). */
/* ---- v10.9.13 REPAIR D3A (Ali OK'd 28 Nov): a question about your own money that NAMES a thing ("the dentist", "electricity", «الدكتور»)
   is answered about that thing — or says plainly there is nothing, with two buttons (Add a payment · Search Mind). Never the nearest
   category ("how much did I spend on the dentist?" was answered with all of Health). Only a category's own name ("food", «الأكل») sums
   the category. */
const SPAN_WORDS = /\b(?:in|over|during|for)\s+the\s+(?:last|past)\s+\d+\s+(?:days?|weeks?|months?)\b|\bsince\s+(?:the\s+)?\d+(?:st|nd|rd|th)?\b|(?:في\s+)?(?:آخر|اخر)\s+\d+\s+(?:يوم|أيام|ايام|اسبوع|أسبوع|أسابيع|اسابيع|شهر|شهور)|\b(?:this|last|next|past)\s+(?:week|month|year)\b|\b(?:today|yesterday|so far|in total|altogether|ever|until now)\b|\b(?:in|for|during)\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:the\s+)?last\s+\d+\s+(?:days?|weeks?|months?)\b|(?:الشهر|الاسبوع|الأسبوع|السنة|السنه)\s*(?:ده|دي|اللي فات|الماضي|الجاي)|النهارده|النهاردة|امبارح|إمبارح|اليوم|لحد دلوقتي|(?:ال)?شهر\s+\S+$/gi;
const AR_CAT = /^(?:ال)?(?:أكل|اكل|إكل|طعام|بقالة|بقاله|مواصلات|فواتير|تسوق|صحة|صحه|قهوة|قهوه|هدايا|خروج|ترفيه)$/;
/** The thing a money question names ("how much did I spend on the dentist this month?" → "dentist"), or "" when it names none (a
 *  span, a category's own name, "everything"). */
/** The thing asked about is a person's first name ("Ahmed", «لأحمد» = to Ahmed) → that name, else "". */
export function personIn(thing) {
  const w0 = String(thing || "").split(" ")[0]; if (!w0) return "";
  if (isFirstName(w0)) return w0;
  const w1 = /^لـ?[\u0621-\u064a]{2,}/.test(w0) ? w0.replace(/^لـ?/, "").replace(/^ا(?=[\u0621-\u064a]{2})/, "أ") : "";
  return w1 && isFirstName(w1) ? w1 : "";
}
export function askedThing(q) {
  const t = latinQ(q).replace(/[\u200e\u200f\u061c]/g, "").replace(/["“”«»‘’]|(?<![a-z])'|'(?![a-z])/gi, " ").replace(/\s+/g, " ").trim();
  const m = /\bhow much (?:did|has|have|does) (?:the |my |our )?([A-Za-z][\w' -]{1,28}?) cost (?:me|us)\b/i.exec(t) || /(?:كلفني|كلفتني|كلفنا)\s+(\S+)\s+(?:كام|قد ايه|اد ايه)/.exec(t)
    || /\b(?:spen[dt]|spending|pa(?:y|id)|cost|costs|charged|gave|give)\b[^?]{0,16}?\b(?:on|for|at|to|with)\s+(.+)$/i.exec(t)
    || /\b(?:pa(?:y|id)|give|gave)\s+(?:the|my|our)\s+(.+)$/i.exec(t)
    || /(?:صرفت|دفعت|ادفع|اتكلف|كلفني|كلفتني|بصرف|بدفع)\s*(?:كام|قد ايه|اد ايه|قد إيه|اد إيه)?\s*(?:في|على|علي|عل|ل|عشان|عند)\s*(.+)$/.exec(t)
    || /\b(?:saraft|dafa3t|dafaat)\s*(?:kam)?\s*(?:3ala|3la|fe|fi|l)\s+(.+)$/i.exec(t);
  if (!m) return "";
  // (the thing ends at the first comma / "?" / "|" / dash — "food this month? thanks", «الاكل الشهر ده بسرعة, بسرعة»)
  let x = m[1].split(/[,،|؟?!;:\n—–]|\s-\s|\.\s/)[0].replace(SPAN_WORDS, " ").replace(/[?؟!.,،]+/g, " ").replace(/(?:\s|\p{Extended_Pictographic}|\uFE0F|(?<![\p{L}])(?:ok|okay|thanks|thank you|thx|pls|please|sorry|roughly|approx|approximately|about|right now|now|quickly|exactly|again|تمام|شكرا|شكرًا|لو سمحت|تقريبا|تقريبًا|دلوقتي|دلوقت|بسرعه|بسرعة|الله يخليك|معلش|بالظبط|تاني)(?![\p{L}])|[()])+$/giu, " ").replace(/(?<![\p{L}])(?:كام|ايه|إيه|امتى|emta|kam|how much|so far|total|in all)(?![\p{L}])/giu, " ")
    .replace(/^(?:the|my|our|a|an)\s+/i, "").replace(/\s+(?:in|on|for|during|this|last)$/i, "").replace(/\s+/g, " ").trim();
  x = x.replace(/["“”«»'‘’()]/g, " ").replace(/\s+/g, " ").replace(/^(?:the|my|our|a|an)\s+/i, "").trim();   // (a quoted thing: “dentist”, «الدكتور»)
  if (!x || x.length < 2 || x.split(" ").length > 4) return "";
  if (CAT_NAME.test(x) || AR_CAT.test(x) || CAT_NAME.test(x.split(" ")[0]) || AR_CAT.test(x.split(" ")[0]) || /^(?:everything|all|money|stuff|things|it|that|this|them|me|us|you|him|her)$/i.test(x) || /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$/i.test(x)) return "";
  return x.slice(0, 40);
}
/** The plain "nothing" answer, with the two buttons (D3A). */
export function nothingAbout(x) {
  return { kind: "paid-for", nothing: x, t: "Nothing about {x} in Money yet.", v: { x }, en: `Nothing about ${x} in Money yet.`, ar: `مفيش حاجة عن ${x} في الفلوس لسه.`,
    actions: [["+ Add a payment", "addpay:" + x], ["Search Mind", "mindfind:" + x]], open: "", sources: ["money"] };
}

export function askLife(question, stores = {}, { now = Date.now(), prev = "" } = {}) {
  const q = clean(question); if (!q) return null;
  let k = kindOf(q, stores);
  const th0 = askedThing(q), toPerson = (k === "paid-for" || k === "money") && personIn(th0) && personIn(th0) !== th0.split(" ")[0];   // (only «لأحمد»: "on Sara" keeps "you lent Sara")
  if (toPerson) k = "money";   // («دفعت كام لأحمد» is what was paid TO Ahmed, never a thing called «لاحمد»)
  if (!toPerson && (k === "money" || k === "paid-for")) { const x = moneyExtra(q, stores, now); if (x) return x; }
  if (k === "money") {
    // (a first name is a person, not a thing — also with «ل» in front: «دفعت كام لأحمد» → "on لاحمد" after the Egyptian frame)
    const thing = askedThing(q), who = payee(q) || personIn(thing);
    // (D3A: a named thing that no entry mentions → say so — before the by-month chart, which counts a whole category; a person →
    // answerMyMoney's own "paid to {who}", with the same two buttons)
    if (thing && !who) return paidFor(q, stores, now, thing) || nothingAbout(thing);
    const trend = who ? null : moneyTrend(q, stores.ledger || null, now);   // v6.38 (H3): "since Ramadan", "by month" → a chart (a person's money is theirs)
    if (trend) return trend;
    const r0 = answerMyMoney(q, stores.ledger || null, { now, ar: false, short: true, who });
    const en = r0.text, a = answerMyMoney(q, stores.ledger || null, { now, ar: true, short: true, who }).text;
    const out = { kind: "money", en, ar: a, open: "money", sources: ["money"] };
    if (r0.empty && r0.who) { out.nothing = r0.who; out.who = r0.who; out.actions = nothingAbout(r0.who).actions; }
    return out;
  }
  if (k === "paid-for") { const term = askedThing(q) || termOf(q); return paidFor(q, stores, now, askedThing(q)) || nothingAbout(term); }
  if (k === "history" || k === "last") return (k === "history" ? history : lastTime)(q, stores, now, prev);   // nothing about it in your data → null (the model answers)
  // v8.7: a question about the world right now (a score, the weather, "today") is not in your data: a score the phone saw in a
  // notification is answered from it; anything else goes to the web (kind "world" — Home sends it to the chat with the web on)
  if (k === "search" && (isLive(q) || isScoreQuestion(q))) {
    const n = fromNotes(stores.notes || [], q, { now });
    if (n) return { kind: "live", en: n.en, ar: n.ar, sources: ["recall"], open: "recall" };
    return { kind: "world", t: "That's about the world, not your own data — asking the web.", en: "That's about the world, not your own data — asking the web.", ar: "ده سؤال عن الدنيا مش عن بياناتك — بسأل النت.", web: true, sources: [] };
  }
  const f = { "owed-in": owedIn, "owed-out": owedOut, lab, sugar, meds, food, due, subs }[k];
  const r = (f && f(q, stores, now)) || search(q, stores);
  // v6.38 (H3): results over time come with their chart (drawn from the same rows, so it matches the table)
  if (r && !r.chart && ["lab", "sugar", "food"].includes(r.kind)) { const c = chartOfRows(r.rows, r.kind === "food" ? "bar" : "line"); if (c) r.chart = c; }
  return r;
}

/** The stores as each tool saved them (null-safe). */
export function loadStores(ls = typeof localStorage !== "undefined" ? localStorage : null) {
  try { if (typeof globalThis !== "undefined" && globalThis.__attuneMemFlush) globalThis.__attuneMemFlush(); } catch (e) {}   // v10.9.9: Mind is written a moment later — write it now
  // v10.6 (smoothness: a phone filled like Ali's took 17 s to open — every save re-read EVERY store, all 3,000 kept notifications
  // included, when it needed one): each store is read the first time it is asked for, once per call — the same values as before
  const j = (k, d) => { try { const v = JSON.parse((ls && ls.getItem(k)) || "null"); return v == null ? d : v; } catch (e) { return d; } };
  const memo = {}, lazy = (k, f) => ({ get() { if (!(k in memo)) memo[k] = f(); return memo[k]; }, set(v) { memo[k] = v; }, enumerable: true, configurable: true });
  const o = {};
  Object.defineProperties(o, {
    ledger: lazy("ledger", () => j("ledger.v3", null)), life: lazy("life", () => j("attune:life:v1", { items: [] })),
    care: lazy("care", () => j("attune:care:v1", { members: [], meds: [], labs: [], taken: {} })), radar: lazy("radar", () => j("attune:radar:v1", { items: [] })),
    notes: lazy("notes", () => { try { const N = typeof window !== "undefined" && window.AttuneNative; return N && N.recallNotes ? JSON.parse(recallRaw(N) || "[]") : []; } catch (e) { return []; } }),
    subs: lazy("subs", () => { try { return loadSubs({ store: ls }); } catch (e) { return null; } }),   // v10.9.13 D6A
    fit: lazy("fit", () => j("attune:fit:v1", { days: {} })), family: lazy("family", () => j("attune:family:v1", null)),
    reminders: lazy("reminders", () => { const rem = j("attune:reminders:v1", []); return Array.isArray(rem) ? rem : (rem && rem.items) || []; }),
    memory: lazy("memory", () => { const memKey = ls ? Object.keys(ls).find((k) => /^attune:memory:v\d+$/.test(k)) : null; const mem = memKey ? j(memKey, []) : []; return Array.isArray(mem) ? mem : (mem && (mem.records || mem.items)) || []; }),
  });
  return o;
}

/** Example questions for the page (each answered from a different tool). */
export const EXAMPLES = [
  ["How much did I spend on food this month?", "صرفت كام على الأكل الشهر ده؟"],
  ["How did my food spending change since Ramadan?", "مصاريف الأكل اتغيرت ازاي من رمضان؟"],
  ["Who owes me money?", "مين عليه فلوس ليا؟"],
  ["What's due this week?", "ايه المواعيد المستحقة الاسبوع ده؟"],
  ["Is my HbA1c getting better?", "السكر التراكمي بتاعي اتحسن؟"],
  ["How much protein did I eat yesterday?", "أكلت كام بروتين امبارح؟"],
  ["What medicines does mum take?", "ماما بتاخد أدوية ايه؟"],
];

// ---- in Chat: only questions about YOUR OWN things ("what is HbA1c?" stays a normal answer; "is my HbA1c better?" is answered here)
const QUESTION = /\b(?:tell me about my|people who|who still|what do i know about my)\b|^(?:my (?:income|biggest|spending|expenses?|subscriptions?|debts?)|total (?:i|we) (?:paid|spent)|total spending|last time (?:i|we))\b|\?|؟|^(how|what|who|when|where|which|is|are|did|do|does|have|has|show|list|anything|any)\b|^(كام|ايه|إيه|مين|امتى|إمتى|امتي|فين|هل|اعرض)|(?<![\p{L}])(كام|ايه|إيه|مين|امتى|امتي|إمتى|فين)(?![\p{L}])|\b(kam|kaam|emta|imta|meen|mein|fein|fen|eh|eih)\b|\b(how much|how many|when (?:does|do|is|did|will)|what (?:do|does|did|is)|what'?s (?:on|my)|do i have|have i got|(?:does|did) \w+ (?:still )?owe|owes? me how much|expir\w* when|expiry|renewal due|anything (?:planned|on)|what'?s planned)\b|(?<![\p{L}])(?:عندي مواعيد|ورايا|ورايه|(?:عليه|عليها)\s+(?:لسه\s+)?فلوس\s+ليا)(?![\p{L}])/iu;   // («هاني عليه فلوس ليا» with no amount asks)   // (…and after a greeting: "I forgot — when does my visa expire")   // (v10.9.8: \b never matches beside an Arabic letter — «جواز السفر بينتهي امتى» had no question word)   // (v10.9.8: Franco questions too)
const MINE = /\b(history of|everything about|last time|my|me|mine|i|our|mum'?s?|mom'?s?|mother'?s|dad'?s?|father'?s)\b|ديوني|مديون|مديونة|انا|أنا|بتاعي|بتاعتي|بتاع ماما|بتاع بابا|ليا|عليا|عندي|ماما|بابا|امي|أمي|ابويا|اكلت|أكلت|صرفت|دفعت|باخد|بتاخد|بياخد|(?:عليه|عليها)\s+(?:لسه\s+)?(?:كام|فلوس)|ورايا|ورايه|(?<![\p{L}])(?:روحت|رحت|زرت|حلقت|اتحلقت|كشفت|غسلت)(?![\p{L}])|\b(ro7t|ro7na|7ala2t|3amalt|3mlt|3andi|3ndi|bta3i|bta3y|bta3ty|leya|liya|3alaya|3aleh|3aleha|sraft|dafa3t)\b/iu;   // v10.9.8 «أحمد عليه كام؟» / Franco
export function chatAsk(q, stores, { now = Date.now(), prev = "", _en = false } = {}) {
  // v10.9.9 A2: an Egyptian / Franco question about your own data is read as the same question in English first
  if (!_en) { let e = ""; try { e = egyToEnglish(frontOf(q)); } catch (x) {} if (e) { const a = chatAsk(e, stores, { now, prev, _en: true });
    // (D3A: "nothing about …" names the thing in the person's own words — «الدكتور», not "doctor")
    // (…and the notes may be in the person's own words too — «اوبر», «كارفور»: the question as it was typed is asked first)
    if (a && a.nothing && !a.who) { const own = /[\u0600-\u06FF]/.test(q) ? chatAsk(q, stores, { now, prev, _en: true }) : null; if (own && !own.nothing && own.kind !== "due") return own; const th = askedThing(frontOf(q)); if (th) return nothingAbout(th); }
    if (a) return a; } }
  // (v10.9.13 D3A: the words people put in front — "pls", "attune", "quick one," — are not the question)
  const t = clean(frontOf(q));
  // (REPAIR P2: "balance pls", «فاضلي كام», "next payday!" — the money you have and the next pay are always yours, said as a question or not)
  if (t && t.length <= 160 && /^(?:balance|next-income)$/.test(myMoneyIntent(t))) return askLife(t, stores, { now, prev });
  if (!t || t.length > 160 || (!QUESTION.test(t) && !(OWED_OUT.test(t) && !/[\d٠-٩]/.test(t)))) return null;   // («انا مديون لحد!» — a debt with no amount is a question)
  // v10.9 (the real phone model run: "what should I eat before the gym" was answered "Nothing spent on Health this month"): a request for
  // advice is not a question about your records
  if (/\bwhat (?:should|can|could) (?:i|we) (?:eat|do|wear|buy|cook|say|read|watch|drink|take)\b|\b(?:any )?tips\b|\badvice\b|\bhow (?:do|can|should) i (?:start|stop|get|lose|gain|improve|learn)\b|(?<![\p{L}])(?:آكل|اكل|ألبس|البس|أطبخ|اطبخ|أشرب|اشرب) (?:ايه|إيه)|نصايح|نصيحة|انصحني/iu.test(t)) return null;
  const members = (stores && stores.care && stores.care.members) || [];
  const k = kindOf(t, stores);
  // (v10.9.8: "when does the passport expire?" names no "my" — a paper's expiry is always the person's own)
  // (v10.9.9 A2: "food this month, how much?", "what's due this week?" name no "my" — a sum over a time span / your week is still yours)
  const spanMine = (/\bhow much\b|\btotal spending\b/i.test(t)) && /\b(?:this|last|next)\s+(?:week|month|year)\b|\b(?:today|yesterday|so far|in total)\b|\b(?:in|for|during)\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(t) && (k === "money" || k === "paid-for");
  // (…only "what's due / what do I have / anything coming up" — "what is still open this week?" in a project is about the project)
  const weekMine = k === "due" && /\b(?:what(?:'s| is) (?:due|coming up)|what do (?:i|we) have|anything (?:coming up|due|planned))\b/i.test(t);
  // (v10.9.9: the "me" of "tell me / show me / give me" says nothing about whose — "tell me about an oriental restaurant page" is not yours)
  // (v10.9.13 D3A: "how do I make koshary?" was answered with this month's Food — a how-to is never a question about your records)
  if (/^\s*(?:(?:hey|ok|so|pls|please|attune)[\s,]+)*how (?:do|can|should|would|could) (?:i|we|you) (?!(?:pay|spend|spent|track|see|find|check) )\w+/i.test(t) && !/\b(?:my|our)\b/i.test(t)) return null;
  const tMine = t.replace(/\b(?:tell|show|give|let|help|remind|teach|send|find|get) me\b/gi, " ");
  if (!spanMine && !weekMine && !MINE.test(tMine) && !/\b(?:did|have|had) we\b/i.test(t) && !memberAsked(t, members) && !(k === "due" && (/expir|renew|امت[يى]|هينتهي|ينتهي|بينتهي|تنتهي|تجديد|beyentehy|byentehy|hayentehy/i.test(t) || (DAY_Q.test(t) && DAY_HAVE.test(t))))) return null;   // (… and "what's on today?")
  if (k === "search") return null;
  return askLife(t, stores, { now, prev });
}
