// v10.9.16 (Ali, 2 Dec 2026, his People & plans screenshot: "Car wash — today · Came today — paid 700 EGP · Didn't come" — "it is not came
// today or not, it is whether I will pay him the new month or not … it should be how I set it, so it must understand everything individually").
// ONE place decides what a regular plan's question is about (life.askMode), from the plan itself; People & plans and Follow-ups both ask it.
// Plus the bugs the 10,000 HARD generator (tests/askmode/gen.mjs) found in the shared readers on the way, and the crash pop-up (his second
// screenshot: "the system stopped it (signal 9)" on every opening).
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const L = await import("../../web-src/life.js");
const N = await import("../../web-src/numfmt.js");
const W = await import("../../web-src/askwords.js");
const G = await import("../askmode/gen.mjs");
import fs from "fs";
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const now = Date.parse("2026-12-01T10:00:00");
const P = (t) => L.parseLife(t, { now });

// 1. Ali's own car wash, saved on his phone before this change (no `visit` flag): a payment for the month
ok(L.askMode({ id: "cw", kind: "regular", title: "Car wash", dir: "out", amount: 700, every: "month", start: "2026-12-01", currency: "EGP", paid: [] }) === "month",
  "Ali's saved car wash (every month, 700) asks about paying for the month — never \"Came today?\"");
// the sentence he typed (v9.8) and its Egyptian — read again today
for (const t of ["I pay 700 EGP to the man who washes the car the first day of each month", "كل اول الشهر بدفع ٧٠٠ للراجل اللي بيغسل العربية"]) {
  const c = P(t); ok(c && c.kind === "regular" && c.amount === 700 && c.every === "month" && L.askMode(c) === "month" && /wash|غسيل/i.test(c.title), `«${t}» → month, 700, named the car wash`); }
// someone who COMES is asked "came?"; a weekday payment "paid today?"; a year "for 2027?"
ok(L.askMode(P("the maid comes every Saturday, 600")) === "visit", "the maid every Saturday → \"Came today?\"");
ok(L.askMode(P("الشغالة بتيجي كل سبت بـ٦٠٠")) === "visit", "«الشغالة بتيجي كل سبت» → visit");
ok(L.askMode(P("the gardener comes on the 1st of every month, 500")) === "visit", "\"comes\" said, once a month → still a visit");
ok(L.askMode(P("بدفع 600 للي بينضف السلم كل شهر")) === "month", "«للي بينضف السلم كل شهر» describes who is paid for the month — not a visit");
ok(L.askMode(P("parking 1880 every Sunday")) === "day", "parking every Sunday → \"Paid today?\"");
ok(L.askMode(P("I pay the club 5000 every year")) === "year", "the club every year → the year");
ok(L.askMode({ kind: "subscription", every: "month" }) === "", "a subscription has its own question (askMode only for regulars)");

// 2. what the generator found in the shared readers
ok(N.ungroup("كل شهر يوم ٥ 500 جنيه").includes("5 500"), "numfmt: «يوم ٥ 500» is the 5th and 500 — never 5,500");
ok(N.ungroup("rent 12 000 EGP") === "rent 12000 EGP", "numfmt: \"12 000\" is still twelve thousand");
{ const c = P("بدفع 450 جنيه للنادي كل سنه"); ok(c && c.kind === "regular" && c.amount === 450 && c.every === "year" && c.title === "نادي", "«للنادي كل سنه» — every year, 450, «نادي» (was: 12 installments of 37.5)"); }
{ const c = P("بادفع لغسيل  العربية 2100 ج كل  شهر"); ok(c && c.amount === 2100 && c.every === "month", "two spaces typed between words no longer hide the sentence"); }
{ const c = P("I usually give my mother 790 LE each month"); ok(c && c.amount === 790 && c.title === "Mother", "\"I usually give my mother …\" — read, named Mother"); }
{ const c = P("I renew the club for 950 EGP once a year"); ok(c && c.amount === 950 && c.title === "Club", "\"I renew the club for 950 once a year\" — named Club, never \"Once a year\""); }
{ const c = P("btw I pay 1600 to the car insurance every year"); ok(c && c.title === "Car insurance", `a yearly bill is named by what it is — "Car insurance", never "btw I pay" (${c && c.title})`); }
{ const c = P("ملاحظة: كل سنة بدفع 1250 للجيم"); ok(c && c.title === "جيم", `«ملاحظة: كل سنة بدفع ١٢٥٠ للجيم» → «جيم» (${c && c.title})`); }
{ const c = P("The building guard. I pay him 2800 on the 5th of each month"); ok(c && c.title === "Building guard", "\"I pay him\" — him is the one named before"); }
{ const c = P("I pay LE 1,100 to the club each year"); ok(c && c.title === "Club", "a currency said first (\"LE 1,100\") is not the name"); }
{ const c = P("my mother gets 590 EGP from me the first day of each month"); ok(c && c.dir === "out" && c.title === "Mother" && c.every === "month", "\"my mother gets 590 from me\" — a payment I make, named Mother"); }
{ const c = P("افتكر إن ماما بدفعله 900 ج كل شهر في الأول"); ok(c && c.title === "ماما" && c.amount === 900, "«ماما بدفعله ٩٠٠» → «ماما» (never «ه»)"); }
{ const c = P("just so you know, parking 300 every Sunday, by InstaPay, since we moved"); ok(c && c.title === "Parking" && c.amount === 300, "how it is paid / since when are never part of the name"); }
ok(W.nameWords("remember the doorman 300 every month in cash, since March") === "the doorman 300 every month", "askwords.nameWords: the words around a plan taken off");
// the money readers keep "cash" (it picks the Cash account) — nameWords is for names only
ok(W.tidyOrder("lunch 200 cash") === "lunch 200 cash", "tidyOrder is unchanged: \"cash\" stays for the money readers");

// 3. the 10,000 HARD generator — 2,500 held-out (seed 99, never used while fixing)
{ const cs = G.gen(99, 2500), r = G.run(cs); ok(r.ok / r.n >= 0.995, `askmode, 2,500 HARD composed held-out cases: ${(100 * r.ok / r.n).toFixed(2)} % ${r.bad.slice(0, 2).join(" ‖ ")}`); }

// 4. both screens ask the shared decision; every new line in all 20 languages
const lifeUi = fs.readFileSync(new URL("../../web-src/life-ui.jsx", import.meta.url), "utf8"), tlUi = fs.readFileSync(new URL("../../web-src/timeline-ui.jsx", import.meta.url), "utf8");
ok(/askMode\(x\.c\)/.test(lifeUi) && /askMode\(l\.c\)/.test(tlUi), "People & plans and Follow-ups both ask life.askMode");
const KEYS = ["{t} — {p}", "Paid for {p} — {a}", "Paid today — {a}", "Not this month", "Not this year", "Not today", "Noted — not paid this month", "Noted — not paid this year", "Pay {w} for {p}?", "Did you pay {w} today?", "Did you pay {w} on {d}?", "tick when it's paid — it goes into Money by itself"];
const LANGS = ["ar", "arb", "es", "fr", "de", "pt", "it", "ru", "tr", "id", "hi", "ur", "fa", "bn", "sw", "th", "vi", "zh", "ja", "ko"];
{ const miss = []; for (const l of LANGS) { const src = fs.readFileSync(new URL(`../../web-src/i18n-${l}.js`, import.meta.url), "utf8");
    for (const k of KEYS) { const m = new RegExp(JSON.stringify(k).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":\\s*(\"(?:[^\"\\\\]|\\\\.)*\")").exec(src);
      if (!m) { miss.push(l + ": " + k); continue; } const v = JSON.parse(m[1]); for (const ph of k.match(/\{\w+\}/g) || []) if (!v.includes(ph)) miss.push(l + ": " + k + " lost " + ph); } }
  ok(!miss.length, "the 12 new lines in all 20 languages, placeholders kept " + miss.slice(0, 3).join(" ‖ ")); }

// 5. the crash pop-up: a system signal (2 = SIGNALED, "signal 9") is never shown on opening, not even with the tester's switch; it is not a crash report
const app = fs.readFileSync(new URL("../../web-src/attune.jsx", import.meta.url), "utf8"), kt = fs.readFileSync(new URL("../../app/src/main/java/com/aldibiki/attune/ExitWatch.kt", import.meta.url), "utf8");
ok(/if \(!x\.fg \|\| !\[3, 4, 5, 6\]\.includes\(x\.reason\)\) return;\s*\n\s*const t = setTimeout\(\(\) => showToast\(tr\("Attune closed unexpectedly/.test(app), "the tester's pop-up only for a crash / engine crash / not responding / out of memory while on screen");
ok(/REASON_SIGNALED\)/.test(kt) && /!= ApplicationExitInfo\.REASON_SIGNALED/.test(kt), "ExitWatch: a system signal is not kept as a crash report to send");
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
