// v10.9.19 (4 Dec 2026, Ali: "the app I am using now is the developer app, I want something that a user sees — review wordings and
// options that the user sees"). The walk-through as a customer (tests/user_view.py) found lines that were plainly wrong; each is fixed in
// the one module that decides it and checked here so it cannot come back.
import fs from "fs";
import { showDay, showMonth, daysLate, showDates } from "../../web-src/when.js";
import { findIdeas, nameOf } from "../../web-src/suggest.js";
import { progressOf } from "../../web-src/life.js";
import { findings } from "../../web-src/guardian.js";
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const NOW = new Date(2026, 11, 4, 12);
// 1. dates the way people write them (when.js) — never "2026-12-03" / "1 days late"
ok(showDay("2026-12-03", NOW) === "3 Dec", "showDay this year → '3 Dec' (" + showDay("2026-12-03", NOW) + ")");
ok(showDay("2027-03-03", NOW) === "3 Mar 2027", "showDay another year keeps the year (" + showDay("2027-03-03", NOW) + ")");
ok(/^Sept? 2026$/.test(showMonth("2026-09")), "showMonth '2026-09' → 'Sep 2026' (" + showMonth("2026-09") + ")");
ok(showDay("soon") === "soon" && showDay(null) === "", "showDay leaves words alone");
ok(daysLate(-1) === "1 day late" && daysLate(1) === "1 day late" && daysLate(-4) === "4 days late", "daysLate: 1 day / 4 days");
ok(!/\d{4}-\d{2}/.test(showDates("next 2026-12-03 · since 2026-09")), "showDates: no ISO date left in a sentence");
// 2. the Money Guardian's lines and its ready-to-send reminder
const life = { items: [{ id: "l1", kind: "debt", dir: "in", person: "Laila", amount: 2000, currency: "EGP", start: "2026-11-05", count: 1, total: 2000, paid: [] }] };
const F = findings({ ledger: { txns: [], currency: "EGP" }, life, now: NOW.getTime(), lang: "en" });
const late = F.find((f) => f.kind === "late");
ok(late && !/\d{4}-\d{2}-\d{2}/.test(JSON.stringify(late.D)) && !/\d{4}-\d{2}-\d{2}/.test(late.message), "Guardian: 'due since' and the reminder show '5 Nov', not 2026-11-05 (" + (late && late.message) + ")");
// 3. Home's "Attune noticed" names the payee properly, and never suggests what People & plans already looks after
ok(nameOf("NETFLIX.COM") === "Netflix" && nameOf("netflix com") === "Netflix", "nameOf: NETFLIX.COM → Netflix");
ok(nameOf("CAR WASH") === "Car Wash" && nameOf("الشغالة") === "الشغالة" && nameOf("McDonald's") === "McDonald's", "nameOf: shouted → Title Case; Arabic / mixed case kept");
const now = Date.parse("2026-12-04T12:00:00"), tx = ["09-10", "10-10", "11-10"].map((d) => ({ date: "2026-" + d, amount: 240, note: "NETFLIX.COM" }));
ok(findIdeas(tx, {}, now)[0].name === "Netflix", "the idea carries the name 'Netflix'");
ok(findIdeas(tx, {}, now, ["Netflix"]).length === 0, "Netflix already in People & plans → no idea");
ok(findIdeas(tx, {}, now, ["Ali", "Car wash"]).length === 1, "other names (a person, another plan) don't hide it");
// 4. a subscription's "Next" is never a past month
const sub = { id: "s", kind: "subscription", title: "Netflix", amount: 240, currency: "EGP", every: "month", start: "2026-01-10", paid: [] };
const nx = progressOf(sub, now).next;
ok(nx && nx.date >= "2026-12-04", "subscription started in January, nothing ticked → Next is " + (nx && nx.date) + " (not 2026-01-10)");
// 5. the screens (source): tester rows only in developer mode; monthly ticks named by month; an unknown page → Home; "1 quiet catch"
const app = fs.readFileSync(new URL("../../web-src/attune.jsx", import.meta.url), "utf8");
const rows = app.match(/set(Test|Pack)Open\(true\); \}\}/g) || [];
const guarded = app.match(/\{devMode\(\) \? <><button onClick=\{\(\) => \{ setMoreOpen\(false\); set(Test|Pack)Open\(true\);/g) || [];
ok(rows.length >= 4 && guarded.length === rows.length, "Settings: every 'Test every page' / 'Make a test pack' row needs developer mode (" + guarded.length + "/" + rows.length + ")");
ok(/mode !== "compress" \? \(\s*\/\/[^\n]*\n\s*<BackHome/.test(app), "an unknown page name goes Home, not to the prompt shortener");
const lifeUi = fs.readFileSync(new URL("../../web-src/life-ui.jsx", import.meta.url), "utf8");
ok(lifeUi.includes('tickDay(s.date, c.kind === "regular" && c.every !== "month" && c.every !== "year")'), "a monthly regular payment's ticks are months, not weekdays");
const gui = fs.readFileSync(new URL("../../web-src/guardian-ui.jsx", import.meta.url), "utf8");
ok(gui.includes('tr("Act now · 1 quiet catch")'), "'1 quiet catch', not '1 quiet catches'");
for (const f of fs.readdirSync(new URL("../../web-src/", import.meta.url)).filter((f) => /^i18n-[a-z]+\.js$/.test(f)))
  ok(fs.readFileSync(new URL("../../web-src/" + f, import.meta.url), "utf8").includes('"Act now · 1 quiet catch"'), f + " has 'Act now · 1 quiet catch'");

// 6. Ali's wording picks W1A–W14A (4 Dec 2026) — each one in the screen's source, and every new line in all 20 languages
const src = (f) => fs.readFileSync(new URL("../../web-src/" + f, import.meta.url), "utf8");
const picks = [
  ["W1A", (app.includes('tr("AI on this phone")') || app.includes("aiName()")) && app.includes('tr("AI not downloaded")') && app.includes('data-testid="engine-advanced"') && !app.includes('tr("No model")') && !/Zenith\+|Everest/.test(src("device.js").match(/what: "[^"]*"/g).join(" "))],
  ["W2A", src("home-ui.jsx").includes('tr("Ask or tell Attune anything…")') && !src("home-ui.jsx").includes("Type / for a command")],
  ["W3A", !/tr\("See all"\)\}<\/span>\s*<span[^>]*>\{tr\("My report"\)\}/.test(src("home-ui.jsx"))],
  ["W4A", src("firstmin-ui.jsx").includes('data-testid="fm-progress"') && src("firstmin-ui.jsx").includes("Your spending added by itself") && !src("firstmin-ui.jsx").includes('tr("On your phone, in the Attune app")')],
  ["W5A", app.includes('tr("Try it: tell Attune something")') && !app.includes('tr("Say it the way you would say it")')],
  ["W6A", src("planner-ui.jsx").includes('tr("{n} left this month"') && !src("planner-ui.jsx").includes('"Net {n} → goals')],
  ["W7A", src("timeline-ui.jsx").includes('tr("My things")') && src("notelabels-ui.jsx").includes("if (!n && !open) return null") && !/"Chat X-Ray"/.test(src("timeline-ui.jsx") + src("hub-ui.jsx") + app)],
  ["W8A", src("pw-ui.jsx").includes('tr("One by one")') && /BAR_TITLES = \{ passwords: "Passwords"/.test(app)],
  ["W9A", src("dash-kit.jsx").includes("reportName(title)")],
  ["W10A", src("spaces-ui.jsx").includes('"Saved steps"') && src("spaces-ui.jsx").includes('"Helpers"') && !src("spaces-ui.jsx").includes('"Answers as"')],
  ["W11A", /MAIN_AIS = \["chatgpt", "claude", "gemini"\]/.test(src("writing-ui.jsx")) && src("writing-ui.jsx").includes('tr("Other")')],
  ["W12A", app.includes('["early", "Labs", LayoutGrid]') && src("early-ui.jsx").includes("New things to try")],
  ["W13A", src("chat.jsx").includes('tr("Search the web: Auto")') && !src("chat.jsx").includes('"Web · Auto"') && app.includes("if (webOn) { setWebOn(false); setWebAuto(false); }")],
  ["W14A", app.includes('tr("From your phone — tap to change.")')],
];
for (const [c, good] of picks) ok(good, c + " is built");
const lines19 = ["Ask or tell Attune anything…", "Labs", "Search the web: Auto", "One by one", "Read a chat", "{n} left this month", "Saved steps", "Step {n} of {m}",
  "Try it: tell Attune something", "AI on this phone", "AI not downloaded", "for people who know models", "The strongest AI a phone can run", "From your phone — tap to change."];
for (const f of fs.readdirSync(new URL("../../web-src/", import.meta.url)).filter((f) => /^i18n-[a-z]+\.js$/.test(f))) {
  const t = fs.readFileSync(new URL("../../web-src/" + f, import.meta.url), "utf8");
  ok(lines19.every((k) => t.includes(JSON.stringify(k) + ":")), f + " has the W1A–W14A lines");
}
if (fails) { console.log(fails + " FAILED"); process.exit(1); } else console.log("ALL PASSED");
