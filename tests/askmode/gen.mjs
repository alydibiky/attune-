// v10.9.16 (Ali, 2 Dec 2026: "it is not came today or not, it is whether I will pay him the new month or not — it should be how I set it,
// so it must understand everything individually") — what a regular plan's question is about (life.askMode), read from the sentence the
// person typed. 10,000 HARD composed cases (Ali's rule), English and Egyptian Arabic, parts in random order, hardened like typed text:
//   month — a payment for the month ("I pay the car washer 700 on the 1st of every month", «بدفع ٣٠٠ للبواب كل شهر") → "Pay for December?"
//   year  — a payment for the year ("I pay the club 5000 every year")                                                → "Pay for 2026?"
//   visit — someone who comes and is paid each time ("the maid comes every Saturday, 600", «الشغالة بتيجي كل سبت بـ٦٠٠»,
//           "the gardener comes on the 1st of every month, 500")                                                    → "Came today?"
//   day   — a weekday payment that isn't a visit ("parking 1880 every Sunday")                                       → "Paid today?"
//   saved — a plan saved before this change (no `visit` flag): its period decides (Ali's own car wash: every month → month)
// (said openly: "about my mother: 2000 every month" / «ماما: ١٠٠٠ كل شهر» were taken out of the generator — they don't say who pays whom)
// node tests/askmode/gen.mjs [seed] [n]
import { harden, shapeReport } from "../lib/hard.mjs";
globalThis.localStorage = globalThis.localStorage || { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const L = await import("../../web-src/life.js");
const mk = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const NOW = Date.parse("2026-12-01T10:00:00");
// who is paid for the month (en, ar) — people and services that are paid, not "visited"
const MONTHLY = [["the man who washes the car", "للراجل اللي بيغسل العربية"], ["the car washer", "لغسيل العربية"], ["the doorman", "للبواب"], ["the driver", "للسواق"],
  ["the gardener", "للجنايني"], ["the building guard", "لحارس العمارة"], ["my mother", "لماما"], ["the nanny", "للدادة"], ["the cleaner", "للي بينضف السلم"]];
const YEARLY = [["the club", "للنادي"], ["the car insurance", "لتأمين العربية"], ["the school", "للمدرسة"], ["the gym", "للجيم"]];
const HELPERS = [["the maid", "الشغالة", "بتيجي"], ["the nanny", "الدادة", "بتيجي"], ["the driver", "السواق", "بييجي"], ["the gardener", "الجنايني", "بييجي"], ["the cleaner", "اللي بتنضف", "بتيجي"], ["the car washer", "بتاع غسيل العربية", "بييجي"]];
const DAY_ITEMS = [["parking", "الجراج"], ["the laundry", "المغسلة"], ["the pharmacy", "الصيدلية"], ["karate class", "تمرين الكاراتيه"]];
const DAYS = [["Saturday", "سبت"], ["Sunday", "حد"], ["Monday", "اتنين"], ["Tuesday", "تلات"], ["Wednesday", "اربع"], ["Thursday", "خميس"]];
export function gen(seed = 1, n = 10000) {
  const rnd = mk(seed), pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), cases = [];
  const amt = () => { const v = pick([int(2, 40) * 50, int(1, 30) * 100, int(3, 99) * 10]); return [v, rnd() < 0.5 || v < 1000 ? String(v) : v.toLocaleString("en-US")]; };
  const cur = (ar) => (ar ? pick(["", " جنيه", " ج", "", " جنيه مصري", " ج.م"]) : pick(["", " EGP", " LE", " pounds", "", " EGP", " egp", " L.E."]));
  for (let i = 0; i < n; i++) {
    const want = pick(["month", "month", "month", "year", "visit", "visit", "day", "saved"]), ar = rnd() < 0.45;
    const [v, A] = amt(), a = !ar && rnd() < 0.15 ? pick(["EGP ", "LE "]) + A : A + cur(ar); let text = "", c = null, key = "";
    if (want === "month") {
      const [pe, pa] = pick(MONTHLY); key = ar ? pa : pe;
      const F = ar ? pick(["كل شهر", "كل أول الشهر", "أول كل شهر", "كل شهر في الأول", "كل شهر يوم ٥"]) : pick(["every month", "each month", "on the 1st of every month", "the first day of each month", "on the 5th of each month", "every month on the 1st"]);
      text = ar ? pick([`بدفع ${a} ${pa} ${F}`, `${F} بدفع ${a} ${pa}`, `بادفع ${pa} ${a} ${F}`, `${F} بادفع ${pa} ${a}`, `بندفع ${a} ${pa} ${F}`, `بحول ${a} ${pa} ${F}`, `${F} ببعت ${a} ${pa}`, `بدفع ${pa} ${F} ${a}`, `${pa.replace(/^لل/, "ال").replace(/^ل/, "")} بدفعله ${a} ${F}`])
                : pick([`I pay ${pe} ${a} ${F}`, `${F} I pay ${pe} ${a}`, `I pay ${a} to ${pe} ${F}`, `I give ${pe} ${a} ${F}`, `I send ${pe} ${a} ${F}`, `${F}, I give ${pe} ${a}`,
                        `${pe[0].toUpperCase() + pe.slice(1)}. I pay ${/mother|nanny/.test(pe) ? "her" : "him"} ${a} ${F}`, `${pe} gets ${a} from me ${F}`.replace(" gets ", /mother/.test(pe) ? " gets " : " gets "),
                        `we pay ${pe} ${a} ${F}`, `I transfer ${a} to ${pe} ${F}`, `I pay ${pe} ${F}, ${a}`, `${F} I send ${a} to ${pe}`, `I always pay ${pe} ${a} ${F}`, `I usually give ${pe} ${a} ${F}`]);
    } else if (want === "year") {
      const [pe, pa] = pick(YEARLY); key = ar ? pa : pe;
      const F = ar ? pick(["كل سنة", "كل سنه", "سنويا"]) : pick(["every year", "each year", "once a year"]);
      text = ar ? pick([`بدفع ${a} ${pa} ${F}`, `${F} بدفع ${a} ${pa}`, `بادفع ${pa} ${a} ${F}`, `${F} بندفع ${a} ${pa}`]) : pick([`I pay ${pe} ${a} ${F}`, `I pay ${a} to ${pe} ${F}`, `${F} I pay ${pe} ${a}`, `we pay ${pe} ${a} ${F}`, `${F}, we pay ${a} to ${pe}`, `I renew ${pe} for ${a} ${F}`.replace("I renew the car insurance for", "I pay the car insurance")]);
    } else if (want === "visit") {
      const [pe, pa, verb] = pick(HELPERS), [de, da] = pick(DAYS), monthly = rnd() < 0.2; key = ar ? pa : pe;
      const F = monthly ? (ar ? "أول كل شهر" : pick(["on the 1st of every month", "once a month"])) : (ar ? "كل " + da : pick(["every " + de, "on " + de + "s", "each " + de]));
      text = ar ? pick([`${pa} ${verb} ${F} بـ${a}`, `${pa} ${verb} ${F} وباخد ${a}`.replace("وباخد", "وبتاخد"), `${F} ${pa} ${verb} و بدفع ${a}`, `${pa} ${verb} ${F} وبدفعلها ${a}`.replace(/(السواق|الجنايني|بتاع غسيل العربية) (بييجي.*)وبدفعلها/, "$1 $2وبدفعله"), `${pa}: ${verb} ${F} بـ${a}`, `${pa} ${verb} عندنا ${F} و${a} كل مرة`])
                : pick([`${pe} comes ${F}, ${a}`, `${pe} comes ${F} and I pay ${a}`, `${pe} comes ${F} for ${a}`, `${F} ${pe} comes, ${a} each time`, `${pe} comes ${F}, I give her ${a}`.replace(/the (driver|gardener|car washer) comes (.*), I give her/, "the $1 comes $2, I give him"),
                        `${F} ${pe} comes and takes ${a}`, `${pe} comes ${F} — ${a} a visit`, `${pe} comes over ${F}, ${a}`, `${pe} comes to clean ${F}, ${a} each time`.replace(/the (driver|car washer) comes to clean/, "the $1 comes"), `${F} ${pe} comes — I pay ${a}`, `${pe}: comes ${F}, ${a}`]);
    } else if (want === "day") {
      const [xe, xa] = pick(DAY_ITEMS), [de, da] = pick(DAYS); key = ar ? xa : xe;
      text = ar ? pick([`${xa} ${a} كل ${da}`, `كل ${da} ${xa} ${a}`, `${xa} كل ${da} ${a}`, `كل ${da} بدفع ${a} ${xa.replace(/^ال/, "لل").replace(/^تمرين/, "لتمرين")}`])
                : pick([`${xe} ${a} every ${de}`, `every ${de} ${xe} ${a}`, `${xe} ${a} each ${de}`, `${xe} every ${de}, ${a}`, `every ${de} I pay ${a} for ${xe}`, `${xe}: ${a} every ${de}`, `I pay ${a} for ${xe} every ${de}`, `${xe} costs me ${a} every ${de}`, `on ${de}s I pay ${a} for ${xe}`]);
    } else {   // a plan saved before the `visit` flag existed
      const every = pick(["month", "month", "year", "week", "week"]), title = every === "week" ? pick(["Maid", "الشغالة", "Parking", "Tutor", "Gym", "Driver", "Laundry"]) : pick(["Car wash", "غسيل العربية", "Doorman", "Club", "Maid"]);
      c = { id: "s" + i, kind: "regular", dir: "out", title, amount: v, every, start: "2026-11-01", currency: "EGP", paid: [], ...(every === "week" && rnd() < 0.3 ? { days: [0, 3] } : {}) };
      const m = every !== "week" ? every : (c.days || /maid|الشغالة|tutor|driver/i.test(title) ? "visit" : "day");
      cases.push({ want: m, c, text: "(saved) " + title + " · " + every, amount: v }); continue;
    }
    // composed extras, in random places (what people add around the plan — never a word that changes it)
    const PRE = ar ? ["", "", "عادي ", "ملاحظة: ", "افتكر إن ", "على فكرة ", "انا ", "احنا ", "علي فكره ", "ملاحظه "] : ["", "", "btw ", "note: ", "fyi ", "so ", "remember ", "just so you know, ", "remember: ", "ok so ", "hey "];
    const MID = ar ? ["كاش", "على انستاباي", "فودافون كاش", "من زمان", "من مارس", "من ساعة ما نقلنا", "والحمد لله", "زي كل مرة", "من يناير", "علي انستاباي", "بالفيزا", "من الشهر اللي فات", "تحويل"]
                   : ["in cash", "by InstaPay", "cash", "since March", "since we moved", "as usual", "no tips", "through Vodafone Cash", "since January", "by card", "via InstaPay", "since last year", "paid in cash"];
    const k1 = int(0, 3); let extra = [];
    for (let j = 0; j < k1; j++) extra.push(pick(MID));
    extra = [...new Set(extra)];
    // (only where a clause ends — at the end, or before the sentence; never inside "every month" / «كل شهر», which nobody writes)
    if (extra.length) { const e = extra.join(rnd() < 0.5 ? " " : ", "); text = rnd() < 0.7 ? text + (rnd() < 0.4 && !/^و/.test(e) ? (ar ? " و" : " and ") : rnd() < 0.5 ? ", " : " ") + e : e + (rnd() < 0.5 ? ", " : " ") + text; }
    text = pick(PRE) + text + pick(ar ? ["", "", ".", " 👍", " شكرا"] : ["", "", ".", " 👍", " thanks"]);
    if (rnd() < 0.85) text = harden(text, rnd, { keep: new RegExp(String(v).replace(/(\d)(?=(\d{3})+$)/g, "$1,?")), human: true, allowCut: false, allowCase: false });
    cases.push({ want, text, amount: v, key });
  }
  return cases;
}
const norm = (x) => String(x).toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/^(?:لل|ل)/, "").replace(/^ال/, "");
const STOP = new Set(["the", "man", "who", "my", "اللي", "الراجل", "بتاع"]);
function nameMatches(title, key) {
  const t = norm(title), words = String(key).split(/\s+/).map(norm).filter((w) => w.length > 1 && !STOP.has(w));
  if (/wash|غسيل|يغسل/.test(key) && /wash|غسيل|غسل/.test(t)) return true;
  return words.some((w) => t.includes(w.replace(/s$/, "")) || w.includes(t) && t.length > 2);
}
export function run(cases) {
  let ok = 0; const bad = [];
  for (const k of cases) {
    let c = k.c || null; try { if (!c) c = L.parseLife(k.text, { now: NOW }); } catch (e) { c = null; }
    const got = c ? L.askMode(c) : "(not read)";
    // a payment for a period is never asked "came today?", and is read as the plan it is; a visit is always asked "came?"
    // (a yearly club / gym / insurance read as a subscription or a bill is right too: those ask "Did you pay?" — never "came?")
    const billLike = k.want === "year" && c && ["subscription", "bill"].includes(c.kind) && +c.amount === k.amount && c.every === "year";
    // the plan's NAME is the one paid ("Car wash", «بواب», "Mother") — one of its words, never the sentence or "once a year"
    const nameOk = !k.key || !c || nameMatches(c.title || c.person || "", k.key);
    const pass = nameOk && (billLike || got === k.want && (k.c || (c && c.kind === "regular" && +c.amount === k.amount && c.dir === "out")));
    if (pass) ok++; else bad.push(`${nameOk ? "" : "NAME «" + (c.title || c.person) + "» "}${k.want} → ${got}${c && !k.c ? " (" + c.kind + " " + c.amount + " " + c.every + ")" : ""}  «${k.text}»`);
  }
  return { ok, n: cases.length, bad };
}
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").slice(-2).join("/"))) {
  const seed = +process.argv[2] || 1, n = +process.argv[3] || 10000, cases = gen(seed, n), r = run(cases);
  console.log(`askmode seed ${seed}: ${r.ok} / ${r.n} = ${(100 * r.ok / r.n).toFixed(2)} %`);
  const by = {}; for (const k of cases) by[k.want] = (by[k.want] || 0) + 1; console.log("  kinds:", JSON.stringify(by));
  // (shapes over the TYPED sentences; the saved plans are objects, not text — both numbers said)
  { const typed = cases.filter((k) => !k.c), r2 = shapeReport(typed.map((k) => k.text)), r3 = shapeReport(cases.map((k) => k.text));
    console.log(`  shapes: ${r2.shapes} / ${r2.cases} typed sentences = ${(100 * r2.share).toFixed(0)} % (all cases incl. ${cases.length - typed.length} saved plans: ${(100 * r3.share).toFixed(0)} %)`); }
  for (const b of r.bad.slice(0, 40)) console.log("  WRONG " + b);
}
