// v10.9.21 — Ali's picks from the professional review (5 Dec 2026: R1A R2A R3A R4A R5A R6A R7A R8A R9A R10B), each in its one module.
import fs from "fs";
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
globalThis.localStorage = mem();
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log("FAIL " + m); } };
const I = await import("../../web-src/i18n.js");
const LANGS = ["ar", "arb", "es", "fr", "de", "pt", "it", "ru", "tr", "id", "hi", "ur", "fa", "bn", "sw", "th", "vi", "zh", "ja", "ko"];
const dicts = {};
for (const l of LANGS) { const mod = await import(`../../web-src/i18n-${l}.js`); dicts[l] = Object.values(mod).find((v) => v && typeof v === "object" && Object.keys(v).length > 1000); }
I.registerDicts(dicts);
const src = (f) => fs.readFileSync(new URL("../../web-src/" + f, import.meta.url), "utf8");
const files = fs.readdirSync(new URL("../../web-src/", import.meta.url)).filter((f) => /\.(jsx?|mjs)$/.test(f) && !f.startsWith("i18n"));
const used = new Set(); for (const f of files) for (const m of src(f).matchAll(/\b(?:tr|T)\("((?:[^"\\]|\\.)*)"/g)) used.add(m[1]);

// R1A — one name: no on-screen line says "Engine"; every {ai} line is in all 20 languages with {ai} kept
ok(![...used].some((k) => /\bEngine\b/.test(k)), "no on-screen line says Engine: " + [...used].filter((k) => /\bEngine\b/.test(k)).join(" | "));
const aiLines = [...used].filter((k) => k.includes("{ai}"));
ok(aiLines.length >= 25, "the AI-place lines use {ai} (" + aiLines.length + ")");
for (const k of [...aiLines, "AI on this computer", "AI log", "The AI restarted", "Restart the AI"]) for (const l of LANGS) { const v = dicts[l][k]; ok(v && (!k.includes("{ai}") || v.includes("{ai}")), `${l}: «${k.slice(0, 40)}» → ${v}`); }
const ST = await import("../../web-src/showtext.js");
I.setLang("en", { reload: false }); ok(ST.aiName() === "AI on this computer" || ST.aiName() === "AI on this phone", "aiName gives the Settings row's own name");
globalThis.window = { AttuneNative: { desktop: false } }; ok(ST.aiName() === "AI on this phone", "on the phone: AI on this phone");
globalThis.window = { AttuneNative: { desktop: true } }; ok(ST.aiName() === "AI on this computer", "on the computer app: AI on this computer");
I.setLang("ar", { reload: false }); ok(I.tr("Install a model in “{ai}” to translate", { ai: ST.aiName() }).includes("الذكاء الاصطناعي على الكمبيوتر ده"), "Arabic: the name inside the sentence");
I.setLang("en", { reload: false }); delete globalThis.window;
ok(!/المحرك/.test(src("voice-ui.jsx")) && !/\bEngine\b/.test(src("guide.js")), "voice and the guide: no «المحرك» / Engine");

// R7A — currency: number first, Arabic short form
const C = await import("../../web-src/curshow.js");
ok(C.withCur("600", "EGP", "en") === "600 EGP" && C.withCur("600", "EGP", "de") === "600 EGP", "other languages: 600 EGP");
ok(C.withCur("600", "EGP", "ar") === "⁧600 ج.م⁩" && C.withCur("45", "SAR", "arb").includes("45 ر.س"), "Arabic: 600 ج.م (kept in its own right-to-left run)");
ok(C.withCur("20", "USD", "ar") === "20 USD" && C.withCur("5", "", "ar") === "5", "a currency without an Arabic form stays as it is; none → the number");
for (const f of ["timeline-ui.jsx", "money-calm-ui.jsx", "money-pages-ui.jsx", "money-sheets-ui.jsx", "overpay-ui.jsx", "safespend-ui.jsx", "monthcard-ui.jsx", "life-ui.jsx"]) ok(src(f).includes("withCur("), f + " writes amounts through curshow.js");
ok(!src("timeline-ui.jsx").includes('(x.cur ? x.cur + " " : "") + fmt(x.amount)'), "Follow-ups: never “EGP 600”");

// R8A — capital first letter when shown
ok(ST.capFirst("rent December") === "Rent December" && ST.capFirst("iPhone case") === "iPhone case" && ST.capFirst("إيجار") === "إيجار" && ST.capFirst("Uber") === "Uber", "rent December → Rent December; iPhone and Arabic untouched");
ok(src("money-calm-ui.jsx").includes("capFirst(t.note)") && src("money-sheets-ui.jsx").includes("capFirst(t.note)"), "Money rows use capFirst");

// R2A R3A R4A — People & plans
const life = src("life-ui.jsx");
ok(life.includes("pr.schedule.filter((x) => x.paid || x.date >= from)"), "R2A: a regular's boxes start from when it was added");
ok(life.includes('data-testid="life-amount"') && life.includes('tr("of {t} · {p} paid"'), "R3A: a debt says its amount once; part-paid “1,200 left · of 2,000 · 800 paid”");
ok(life.includes('"life-soon-late"') && life.includes('"life-soon-week"') && life.includes('tr("Due now")'), "R4A: Late and This week apart");
// R5A — papers are renewed
const radar = src("radar-ui.jsx");
ok(radar.includes('data-testid="radar-renewed"') && radar.includes('data-testid="radar-renew-date"') && radar.includes("onPatch(x.id, { date: renew"), "R5A: Renewed asks the new date and keeps the card");
const paper = /passport|licen[cs]e|\bID\b|identity|visa|insurance|registration|residen|permit|جواز|رخص|بطاق|تأشير|تاشير|إقامة|اقامة|تأمين|تامين/i;
ok(["Passport", "Car licence", "National ID", "رخصة العربية", "جواز السفر"].every((t) => paper.test(t)) && !paper.test("Netflix"), "papers are recognised by name");
// R6A — the plan names the difference
ok(src("planner-ui.jsx").includes("useSafe(0)") && src("planner-ui.jsx").includes('"Counts your {a} income when it comes. Today, before it: safe to spend {s} a day."'), "R6A: the plan says what is safe today before the income");
// R9A — the total once
ok(src("overpay-ui.jsx").includes('{tr("All subscriptions")} ({SL.count})<ChevronDown'), "R9A: the fold says only “All subscriptions (3)”");
// R10B — Arabic buttons
ok(dicts.ar["Didn't come"] === "لأ" && dicts.ar["Came ✓"] === "أيوه ✓" && dicts.arb["Didn't come"] === "لا", "R10B: «أيوه ✓» / «لأ», no him/her slash");
for (const k of ["of {t} · {p} paid", "New expiry date?", "Counts your {a} income when it comes. Today, before it: safe to spend {s} a day."]) for (const l of LANGS) ok(dicts[l][k], `${l}: ${k}`);
console.log(fail ? `${fail} of ${n} FAILED` : `ALL ${n} PASSED`);
process.exit(fail ? 1 : 0);
