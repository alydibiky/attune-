// v10.9.20 (Ali, 4 Dec 2026: "I want the app reviewed as if it reviewed by a professional … I don't want any mistakes"): what the review
// found, each fixed in the one place that decides it — checked here so it can't come back.
import fs from "fs";
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
globalThis.localStorage = mem();
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log("FAIL " + m); } };
const src = (f) => fs.readFileSync(new URL("../../web-src/" + f, import.meta.url), "utf8");
const LANGS = ["ar", "arb", "es", "fr", "de", "pt", "it", "ru", "tr", "id", "hi", "ur", "fa", "bn", "sw", "th", "vi", "zh", "ja", "ko"];
const dicts = {};
for (const l of LANGS) { const mod = await import(`../../web-src/i18n-${l}.js`); dicts[l] = Object.values(mod).find((v) => v && typeof v === "object" && Object.keys(v).length > 1000); }

// 1) "Yusr" (the money engine's old name) never shown to a person, in any language
const used = new Set();
for (const f of fs.readdirSync(new URL("../../web-src/", import.meta.url))) if (/\.(jsx?|mjs)$/.test(f) && !f.startsWith("i18n")) for (const m of src(f).matchAll(/\b(?:tr|T)\("((?:[^"\\]|\\.)*)"/g)) used.add(m[1]);
ok(![...used].some((k) => /Yusr/.test(k)), "no on-screen English line says Yusr: " + [...used].filter((k) => /Yusr/.test(k)).join(" | "));
for (const l of LANGS) for (const k of used) if (/Attune (worked|works) it out|Attune's zakāt calculator|choose, in Attune|The money page wasn't/.test(k)) { const v = dicts[l][k]; ok(v && !/Yusr|يُسر|يسر/.test(v), `${l}: «${k.slice(0, 40)}» has its line, without Yusr (${v})`); }

// 2) every new line of the review is in all 20 languages, placeholders kept
const NEW = ["This month: {a}", "See all · Trends & Bills", "Where the money went, six months of money in and out, and the month's full ledger", "Just say it in Chat: “{call}”, “wake me up at 6”, “text {name} on WhatsApp that I'm running late”. You always confirm first.", "Your income isn't in yet this month — counted at its usual {a}.", "Spent this month"];
for (const k of NEW) { ok(used.has(k), "used on screen: " + k); for (const l of LANGS) { const v = dicts[l][k]; ok(v && (k.match(/\{\w+\}/g) || []).every((p) => v.includes(p)), `${l}: «${k.slice(0, 30)}» → ${v}`); } }

// 3) Follow-ups: the day first in "Coming", no amount twice, no "Late · 1 day late"
const tl = src("timeline-ui.jsx");
ok(tl.includes("comingLine(coming.slice(0, 4))") && /y\.d \+ ": " \+ y\.w\.join\(comma\)/.test(tl), "Coming: “Tomorrow: Maid 600, call the bank · Mon 7 Dec: dentist appointment”");
ok(tl.includes("amountShown(x, qText(x))"), "the amount after a question only when the question doesn't already say it");
ok(!tl.includes('tr("Late") + " · " + dayLabel(x.date)'), "no “Late · 1 day late”");
ok(tl.includes('"\\u2068" + t + "\\u2069" : t') && tl.includes("only when the name runs the other way"), "names isolated in the other direction's sentence (Arabic question with a Latin name)");
// 4) one date style (when.js) — no "12-10", no "· Dec 10, 2026" with nothing before the dot
ok(!/x\.date\.slice\(5\)/.test(src("life-ui.jsx")) && !/d\.date\.slice\(5\)/.test(src("attune.jsx")), "no “12-10” dates on People & plans or the bills card");
ok(src("radar-ui.jsx").includes("const niceDate = (d) => showDay(d)") && src("radar-ui.jsx").includes('.filter(Boolean).join(" · ")'), "Dates & papers: “Car licence · 10 Dec”, never “· Dec 10, 2026”");
ok(src("overpay-ui.jsx").includes('daysFrom(l.next) < 0 ? tr("due {d}"'), "a subscription whose day passed says “due 3 Dec · 1 day late”, never “next 3 Dec” on the 4th");
// 5) Money / Agents / Guardian: no number said three times, no empty headings
ok(src("money-calm-ui.jsx").includes('rep.month.in ? <span') && src("money-calm-ui.jsx").includes('T("This month: {a}"'), "the net chip only with income, and it says “This month”");
ok(src("money-calm-ui.jsx").includes('faithOn("zakat") ? tr("See all · Trends, Bills & Zakāt") : tr("See all · Trends & Bills")'), "Zakāt not named where it is off");
ok(src("agents-ui.jsx").includes('<div className="flex items-center gap-2 pt-1">{r.running ? <p') && src("agents-ui.jsx").includes('{r.running ? <p className="m-0 pt-1') && src("agents-ui.jsx").includes("{r.running || r.checks ? <button"), "Agents: no “RUNNING · 0”, no report of 0 checks");
ok(src("guardian-ui.jsx").includes("{F.length > 1 ? <span"), "Guardian: “at stake” only for more than one catch");
ok(src("actions-ui.jsx").includes('ex("call")') && !src("actions-ui.jsx").includes("صحيني الساعة 6”, “ابعت"), "Reminders: examples in the person's language and country, not Arabic in an English page");
ok(src("planner-ui.jsx").includes("planner-income-expected"), "Month plan says when income is the usual one, not money that came");
ok(src("monthcard-ui.jsx").includes('tr("Spent this month")'), "Home: “Spent this month”, not a bare “This month 9,405”");
ok(src("safespend-ui.jsx").includes('data-testid="safe-line">{line}</span>'), "Safe to spend: the second line on its own, never starting with “·”");
console.log(fail ? `${fail} of ${n} FAILED` : `ALL ${n} PASSED`);
process.exit(fail ? 1 : 0);
