// v10.9.13 REPAIR D3A — "answer about the thing, or say plainly there is nothing" — 10,000 HARD composed cases (Ali's rule).
// Each case: a random household (Money entries this month, notes in English or Arabic), and one question composed from parts in random
// order (a question opening, the thing, a span, a filler, a "?"), in English, Egyptian Arabic or Franco, hardened like a person types.
// What Attune (lifeask.chatAsk — the shared reader Chat, the Home box and voice ask) must do:
//   present  — a thing some entries mention ("dentist")      → their sum, never the category's total
//   absent   — a thing no entry mentions                     → "nothing about <the thing>" + the two buttons (Add a payment · Search Mind)
//   category — a category's own name ("food", «الأكل»)       → the category's sum
//   person   — a person in the notes ("lunch with Omar")     → what was paid with / to them
//   world    — a question about the world ("how much is netflix in egypt?", "how do I make koshary") → never an answer from my money
// node tests/nothing/gen.mjs [seed] [n]
import { harden, shapeReport } from "../lib/hard.mjs";
globalThis.localStorage = globalThis.localStorage || { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const L = await import("../../web-src/lifeask.js");
export const NOW = Date.parse("2026-11-26T15:00:00");
const mk = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
// things: [english, arabic, category]
const THINGS = [["dentist", "الدكتور", "health"], ["barber", "الحلاق", "personal"], ["electricity", "الكهربا", "bills"], ["uber", "اوبر", "transport"], ["pharmacy", "الصيدلية", "health"],
  ["gym", "الجيم", "health"], ["plumber", "السباك", "other"], ["mechanic", "الميكانيكي", "transport"], ["school fees", "المدرسة", "other"], ["parking", "الجراج", "transport"],
  ["laundry", "المكوجي", "other"], ["vet", "الدكتور البيطري", "health"], ["starbucks", "ستاربكس", "coffee"], ["carrefour", "كارفور", "groceries"], ["zara", "زارا", "shopping"],
  ["ikea", "ايكيا", "shopping"], ["wifi", "النت", "bills"], ["fuel", "البنزين", "transport"], ["cinema", "السينما", "fun"], ["tutor", "المدرس", "other"], ["dry cleaning", "التنظيف الجاف", "other"],
  ["car wash", "غسيل العربية", "transport"], ["nursery", "الحضانة", "other"], ["optician", "النظارات", "health"], ["florist", "الورد", "gifts"]];
const CATS = [["food", "الأكل", "food"], ["groceries", "البقالة", "groceries"], ["transport", "المواصلات", "transport"], ["bills", "الفواتير", "bills"], ["shopping", "التسوق", "shopping"]];
const PEOPLE = ["Omar", "Karim", "Mona", "Sara", "Youssef", "Hany", "Laila", "Tarek"];
const ENQ = [(x) => `how much did I spend on ${x}`, (x) => `how much did I pay for ${x}`, (x) => `what did I spend on ${x}`, (x) => `how much have I spent on ${x}`, (x) => `how much did ${x} cost me`,
  (x) => `total I spent on ${x}`, (x) => `how much money did I spend on ${x}`, (x) => `how much did we spend on ${x}`, (x) => `did I spend much on ${x}`, (x) => `how much I paid for ${x}`];
const ARQ = [(x) => `صرفت كام على ${x}`, (x) => `دفعت كام في ${x}`, (x) => `صرفت قد ايه على ${x}`, (x) => `دفعت كام ل${x}`, (x) => `صرفت كام عل ${x}`, (x) => `دفعت قد ايه على ${x}`];
const FRQ = [(x) => `saraft kam 3ala ${x}`, (x) => `dafa3t kam fe ${x}`];
const SPAN_EN = ["", "", " this month", " so far", " this month so far"], SPAN_AR = ["", "", " الشهر ده", " لحد دلوقتي"];
const OPEN_EN = ["", "", "hey ", "attune ", "quick one, ", "pls ", "ok so "], OPEN_AR = ["", "", "بقولك ", "هو ", "طب ", "يا أتيون "];
const END = ["?", "?", "", " ??", "?!", "؟"];
const WORLD = ["how much is netflix in egypt?", "how much does a dentist cost in cairo?", "how do I make koshary?", "what's the best phone under 15000?", "how much is a gym membership usually?",
  "is uber cheaper than careem?", "how much does electricity cost per kWh in egypt?", "what should I cook tonight", "الكهربا بكام في مصر؟", "الجيم بكام في المعادي عادة؟"];

export function gen(seed = 1, n = 10000) {
  const rnd = mk(seed), pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), cases = [];
  for (let i = 0; i < n; i++) {
    // the household: 6–14 entries this month, notes in one language
    const ar = rnd() < 0.4, txns = [], used = new Set();
    const k = int(6, 14);
    for (let j = 0; j < k; j++) {
      const r = rnd();
      if (r < 0.55) { const t = pick(THINGS); used.add(t[0]); txns.push({ id: "t" + j, type: "expense", amount: int(2, 400) * 5, cat: t[2], note: (ar ? t[1] : pick([t[0], t[0][0].toUpperCase() + t[0].slice(1), t[0] + " " + pick(["visit", "Nov", "bill", "", "payment"])]).trim()), date: `2026-11-${String(int(1, 26)).padStart(2, "0")}`, account: "a1" }); }
      else if (r < 0.75) { const c = pick(CATS); txns.push({ id: "t" + j, type: "expense", amount: int(2, 400) * 5, cat: c[2], note: ar ? pick(["طلبات", "سوبر ماركت", "مشوار", "حاجات"]) : pick(["Talabat", "supermarket", "taxi", "stuff"]), date: `2026-11-${String(int(1, 26)).padStart(2, "0")}`, account: "a1" }); }
      else { const p = pick(PEOPLE); used.add("@" + p); txns.push({ id: "t" + j, type: "expense", amount: int(2, 400) * 5, cat: "food", note: pick([`lunch with ${p}`, `dinner with ${p}`, `${p} gift`, `to ${p}`]), date: `2026-11-${String(int(1, 26)).padStart(2, "0")}`, account: "a1" }); }
    }
    const ledger = { currency: "EGP", accounts: [{ id: "a1", currency: "EGP" }], txns };
    const kind = pick(["present", "present", "absent", "absent", "category", "person", "world"]);
    let thing = "", want = {}, q = "";
    const L2 = ar ? "ar" : rnd() < 0.12 ? "fr" : "en";
    // the parts of a question in any order, joined any way: an opening, the span before or after, a quoted thing, a tail
    const wrap = (core) => {
      const ar2 = L2 === "ar", o = ar2 ? pick(OPEN_AR) : pick(OPEN_EN), sp = ar2 ? pick([...SPAN_AR, " آخر 30 يوم", " في آخر ٣٠ يوم"]) : pick([...SPAN_EN, " in the last 30 days", " over the last 4 weeks", " since the 1st"]);
      const sep = pick([" ", ", ", " - ", ": ", " — ", "... ", " | "]), end = pick([...END, " ?", "...?", "؟؟", " 🤔", "?? 😅", " (roughly)", "؟ 🙏"]);
      const lead = pick(["", "", "", "Q:", "quick q", "(money)", "1)", ar2 ? "سؤال" : "question", ar2 ? "بص" : "so"]);
      const front = rnd() < 0.3 && sp.trim() ? sp.trim() + sep : "";
      const body = front ? core : core + sp;
      return [lead, lead ? sep : "", o, front, body, end].join("").replace(/\s+/g, (m) => (rnd() < 0.1 ? "  " : " ")).trim();
    };
    const quote = (x) => (rnd() < 0.15 ? pick([`"${x}"`, `“${x}”`, `«${x}»`, `'${x}'`]) : x);
    if (kind === "present" || kind === "absent") {
      // (an "absent" thing never starts like one that is there — «المدرس» tutor / «المدرسة» school: the app matches word starts, by design)
      const usedT = THINGS.filter((t) => used.has(t[0])), clash = (t) => usedT.some((u) => u !== t && (u[1].startsWith(t[1]) || t[1].startsWith(u[1]) || u[0].startsWith(t[0]) || t[0].startsWith(u[0])));
      const pool = THINGS.filter((t) => (kind === "present") === used.has(t[0]) && !clash(t));
      if (!pool.length) { i--; continue; }
      const t = pick(pool);
      if (L2 === "fr" && /\s/.test(t[0])) { i--; continue; }
      thing = L2 === "ar" ? t[1] : t[0];
      q = wrap((L2 === "ar" ? pick(ARQ) : L2 === "fr" ? pick(FRQ) : pick(ENQ))(quote(L2 === "en" && rnd() < 0.4 ? pick(["the ", "my "]) + thing : thing)));
      if (kind === "present") { const key = (ar ? t[1] : t[0]).toLowerCase(); want = { sum: txns.filter((x) => x.note.toLowerCase().includes(key)).reduce((a, x) => a + x.amount, 0) }; }
      else want = { nothing: thing.replace(/^ال/, "") };
    } else if (kind === "category") {
      const c = pick(CATS); thing = L2 === "ar" ? c[1] : c[0];
      if (L2 === "fr") { i--; continue; }
      q = wrap((L2 === "ar" ? pick(ARQ.slice(0, 3)) : pick(ENQ.slice(0, 4)))(thing));
      want = { sum: txns.filter((x) => x.cat === c[2]).reduce((a, x) => a + x.amount, 0), cat: true };
    } else if (kind === "person") {
      const p = [...used].filter((u) => u[0] === "@").map((u) => u.slice(1));
      if (!p.length || L2 !== "en") { i--; continue; }
      const who = pick(p); thing = who;
      q = wrap(pick([`how much did ${who} cost me`, `how much did I pay ${who}`, `how much did I spend with ${who}`, `how much did I give ${who}`]));
      want = { sum: txns.filter((x) => new RegExp("\\b" + who + "\\b").test(x.note)).reduce((a, x) => a + x.amount, 0), person: true };
    } else { q = pick(WORLD); want = { world: true }; }
    q = harden(q, rnd, { human: true, allowCut: false, keep: thing ? new RegExp(thing.replace(/^ال/, "").slice(0, 3)) : null });
    cases.push({ id: i, kind, q, thing, want, ledger, ar });
  }
  return cases;
}
const AR_DIG = "٠١٢٣٤٥٦٧٨٩";
const num = (s) => String(s).replace(/[٠-٩]/g, (c) => AR_DIG.indexOf(c)).replace(/(\d),(?=\d{3})/g, "$1");
const fold = (s) => String(s).toLowerCase().replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
/** → what went wrong ([] = right). */
export function check(c) {
  let a = null; try { a = L.chatAsk(c.q, { ledger: c.ledger, life: { items: [] } }, { now: NOW }); } catch (e) { return ["crash: " + e.message]; }
  const text = a ? num((a.en || "") + " " + (a.ar || "")) : "";
  const w = c.want, bad = [];
  if (w.world) { if (a && a.kind !== "world" && /\b(?:spent|paid)\b|صرفت|دفعت|nothing about|مفيش حاجة عن/i.test(text)) bad.push("a world question answered from my money: " + (a.en || "").slice(0, 60)); return bad; }
  if (!a) return ["no answer (left to the model)"];
  if (w.nothing) {
    if (!a.nothing) bad.push("not 'nothing about': " + (a.en || "").slice(0, 70));
    else if (!fold(a.nothing).includes(fold(w.nothing).split(" ")[0])) bad.push("names another thing: " + a.nothing);
    if (!(a.actions || []).some((x) => /^addpay:/.test(x[1])) || !(a.actions || []).some((x) => /^mindfind:/.test(x[1]))) bad.push("no Add a payment / Search Mind buttons");
    return bad;
  }
  if (w.cat && w.sum === 0) return /nothing spent|مفيش مصاريف|no \w+ entries/i.test(text) ? [] : ["want 'nothing spent': " + (a.en || "").slice(0, 60)];
  if (a.nothing) return ["said nothing, but there is " + w.sum];
  if (!new RegExp("(?<![\\d.])" + w.sum + "(?![\\d])").test(text)) bad.push(`want ${w.sum}: ${(a.en || "").slice(0, 80)}`);
  return bad;
}

if (import.meta.url === "file://" + process.argv[1]) {
  const seed = +(process.argv[2] || 1), n = +(process.argv[3] || 10000);
  const cs = gen(seed, n); let good = 0; const fails = {};
  for (const c of cs) { const b = check(c); if (!b.length) good++; else { const k = c.kind + " " + (c.ar ? "ar" : "en") + ": " + b[0].replace(/:.*$/, ""); (fails[k] = fails[k] || []).push(c.q + "  →  " + b.join("; ")); } }
  const sr = shapeReport(cs.map((c) => c.q));
  console.log(`D3 nothing-found: ${good}/${cs.length} (${(good / cs.length * 100).toFixed(2)} %) · shapes ${(sr.share * 100).toFixed(1)} %`);
  for (const [k, v] of Object.entries(fails).sort((a, b) => b[1].length - a[1].length)) { console.log("  " + k + " × " + v.length); for (const e of v.slice(0, 3)) console.log("     " + e.slice(0, 230)); }
}
