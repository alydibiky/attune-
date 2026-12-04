// v10.9.19 C1A / C2A / C3A (Ali, 4 Dec 2026: "I also want it customized for each country"; "C2A — For Muslim majority countries it is
// opened automatically and for non majority countries closed"; C3A the Hijri date on Home).
// 1) examples.js: every one of the 30 countries × 21 languages gives every example filled in (no "{…}" left), and the sentences the Home
//    box can do are really understood by the Home box's own reader (wrapclean.readable → doit.understandAll) — the right amounts, the
//    right person, the right direction of a debt. 2) dayset / faith: prayers and Ramadan follow the country until the person touches them.
// 3) hijriLine: on where most people are Muslim, off elsewhere, the person's switch wins, month names in the app's language.
import fs from "fs";
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
globalThis.localStorage = mem();
const I = await import("../../web-src/i18n.js");
const E = await import("../../web-src/examples.js");
const { readable } = await import("../../web-src/wrapclean.js");
const { understandAll } = await import("../../web-src/doit.js");
const S = await import("../../web-src/dayset.js");
const F = await import("../../web-src/faith.js");
const { COUNTRIES } = await import("../../web-src/country.js");
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log("FAIL " + m); } };
const LANGS = ["en", "ar", "arb", "es", "fr", "de", "pt", "it", "ru", "tr", "id", "hi", "ur", "fa", "bn", "sw", "th", "vi", "zh", "ja", "ko"];
const dicts = {};
for (const l of LANGS.slice(1)) { const mod = await import(`../../web-src/i18n-${l}.js`); dicts[l] = Object.values(mod).find((v) => v && typeof v === "object" && Object.keys(v).length > 1000); }
I.registerDicts(dicts);
const NOW = Date.parse("2026-12-04T10:00:00");
const num = (s) => +String(s).replace(/,/g, "");
const ccs = Object.keys(COUNTRIES);
ok(ccs.length === 30 && ccs.every((c) => E.EXAMPLES[c]), "all 30 countries have their own names and amounts");
for (const l of LANGS) {
  I.setLang(l, { reload: false });
  for (const cc of ccs) {
    const v = E.exVals(cc, l);
    for (const k of Object.keys(E.EX)) { const t = E.ex(k, cc, l); ok(t && !/[{}]/.test(t), `${l}/${cc} ${k} filled: ${t}`); ok(l === "en" || k === "taxi" || t !== E.EX[k].replace(/\{(\w+)\}/g, (_, p) => v[p]), `${l}/${cc} ${k} is in the language: ${t}`); }
    if (["en", "ar", "es", "fr", "de", "pt", "it", "ru", "tr", "id"].includes(l)) {   // languages the Home box reads by code for these orders
      const acts = (k) => (understandAll(readable(E.ex(k, cc, l)), { now: NOW }).actions || []);
      const lt = acts("lunchTaxi"); const items = lt[0] && lt[0].kind === "money" ? lt[0].items : [];
      ok(items.length === 2 && items[0].amount === num(v.a) && items[1].amount === num(v.b) && items[1].cat === "transport", `${l}/${cc} «${E.ex("lunchTaxi", cc, l)}» → two payments ${v.a} + ${v.b} (got ${JSON.stringify(items.map((x) => [x.amount, x.cat]))})`);
      const ow = acts("owes")[0]; ok(ow && ow.kind === "life" && ow.c.dir === "in" && ow.c.amount === num(v.n) && ow.c.person === v.name, `${l}/${cc} «${E.ex("owes", cc, l)}» → ${v.name} owes me ${v.n} (got ${JSON.stringify(ow && ow.c)})`);
      const sp = acts("spent")[0]; ok(sp && sp.kind === "money" && sp.items[0].amount === num(v.a), `${l}/${cc} «${E.ex("spent", cc, l)}» → a payment of ${v.a}`);
      const ca = acts("call")[0]; ok(ca && ca.kind === "reminder" && new Date(ca.action.at).getHours() === 9 && ca.action.title.includes(v.friend), `${l}/${cc} «${E.ex("call", cc, l)}» → a reminder at 9 to call ${v.friend} (got ${JSON.stringify(ca && ca.action && [ca.action.title, new Date(ca.action.at).getHours()])})`);
      if (l === "en" || l === "ar") { const lo = acts("loan")[0]; ok(lo && lo.kind === "life" && lo.c.dir === "in" && lo.c.total === num(v.big) && lo.c.amount === num(v.m), `${l}/${cc} «${E.ex("loan", cc, l)}» → ${v.big} at ${v.m} a month (got ${JSON.stringify(lo && lo.c)})`); }
    }
  }
}
I.setLang("en", { reload: false });
ok(E.ex("owes", "us") === "Mike owes me 50" && E.ex("lunchTaxi", "us") === "lunch 15, taxi 12", "the US: Mike owes me 50, lunch 15, taxi 12 (Ali's example)");
ok(E.ex("owes", "eg") === "Ahmed owes me 500" && E.ex("lunchTaxi", "eg") === "lunch 150, taxi 60", "Egypt as before");
I.setLang("de", { reload: false }); ok(E.ex("lunchTaxi", "de") === "Mittagessen 12, Taxi 18" && E.ex("owes", "de") === "Jonas schuldet mir 40", "Germany: Mittagessen 12, Taxi 18 · Jonas schuldet mir 40 (Ali's example)");
I.setLang("ar", { reload: false }); ok(E.ex("owes", "sa") === "فيصل عليه 200", "Arabic names in Arabic: «فيصل عليه 200»");
I.setLang("en", { reload: false });
ok(E.ex("owes", "zz") === "Ahmed owes me 500", "an unknown country → the first home (Egypt), never an empty line");

// 2) prayers / Ramadan follow the country (C2A); the person's switch wins
const st = (cc, v) => { const s = mem(); s.setItem("attune:country", cc); if (v) s.setItem(S.DAYSET_KEY, JSON.stringify(v)); return s; };
ok(S.loadDayset(st("eg")).prayers === true && S.loadDayset(st("eg")).ramadan === true, "Egypt: prayer times and Ramadan mode on by themselves");
ok(S.loadDayset(st("de")).prayers === false && S.loadDayset(st("de")).ramadan === false, "Germany: off");
ok(S.loadDayset(st("sa", { prayers: false, own: ["prayers"] })).prayers === false, "Saudi Arabia: the person turned prayers off — it stays off");
ok(S.loadDayset(st("us", { prayers: true, own: ["prayers"] })).prayers === true, "the US: the person turned prayers on — it stays on");
ok(S.loadDayset(st("pk", { prayers: false, notes: true })).prayers === true, "an older file's untouched “off” now follows the country (Pakistan → on)");
ok(S.loadDayset(st("gb", { prayers: true })).prayers === true, "an older file's “on” stays on");
{ const s = st("eg"); const saved = S.saveDayset({ ...S.loadDayset(s), notes: false }, s, ["notes"]); ok(!saved.own.includes("prayers") && S.loadDayset(s).prayers === true, "touching another switch doesn't freeze the prayers"); }
{ const s = st("eg"); S.saveDayset({ ...S.loadDayset(s), prayers: false }, s, ["prayers"]); ok(S.loadDayset(s).prayers === false && S.loadDayset(s).own.includes("prayers"), "switching prayers off is kept as the person's own"); }
ok(JSON.stringify(S.cleanDayset({ own: ["prayers", "evil", 3] }).own) === '["prayers"]', "`own` only keeps the faith switches");
for (const f of F.FAITH_FEATURES) { ok(F.faithDefault(f, "id") === true && F.faithDefault(f, "fr") === false, `${f}: on in Indonesia, off in France`); }

// 3) the Hijri date (C3A)
const at = new Date(2026, 11, 4, 10);
ok(/Jumada II 1448/.test(F.hijriLine(at, "en-GB", mem(), "eg")), "Egypt: “24 Jumada II 1448 AH” under the date — got " + F.hijriLine(at, "en-GB", mem(), "eg"));
ok(F.hijriLine(at, "en-GB", mem(), "de") === "", "Germany: no Hijri date");
{ const s = mem(); F.setFaith("hijri", true, s); ok(F.hijriLine(at, "en-GB", s, "de") !== "", "Germany, switched on: shown"); F.setFaith("hijri", false, s); ok(F.hijriLine(at, "ar-EG", s, "eg") === "", "Egypt, switched off: hidden"); }
ok(/جمادى/.test(F.hijriLine(at, "ar-EG", mem(), "eg")), "in Arabic: the Arabic month name");

// the reader fixes these examples found (one shared module each): accents in names, the thousands comma, words in every script
{ const one = (t) => understandAll(readable(t), { now: NOW }).actions || [];
  const lt = one("öğle yemeği 15, taksi 12")[0]; ok(lt && lt.items[0].note === "öğle yemeği" && lt.items[0].cat === "food" && lt.items[1].cat === "transport", "Turkish: «öğle yemeği» kept whole (was «öğ yemeğ»), food + transport");
  const ru = one("обед 150, такси 60")[0]; ok(ru && ru.items.length === 2 && ru.items[0].note === "обед", "Russian: «обед 150, такси 60» → two payments (was nothing)");
  const zh = one("午饭 15，打车 12")[0]; ok(zh && zh.items.length === 2 && zh.items[0].amount === 15, "Chinese comma parts the items («午饭 15，打车 12» was one payment of 12)");
  const egg = one("spent 45,000 on lunch")[0]; ok(egg && egg.kind === "money" && egg.items[0].amount === 45000 && egg.items[0].note === "lunch", "«spent 45,000 on lunch» is lunch, never “Fried egg on toast”");
  const jo = one("I lent José 50")[0]; ok(jo && jo.kind === "life" && jo.c.person === "José", "«I lent José 50» → José (was “Jos”)");
  const tr1 = one("Emre'nin bana 1000 borcu var")[0]; ok(tr1 && tr1.kind === "life" && tr1.c.person === "Emre" && tr1.c.dir === "in", "Turkish «Emre'nin bana 1000 borcu var» → Emre owes me 1000");
  const ml = one("Mike عليه 50")[0]; ok(ml && ml.kind === "life" && ml.c.person === "Mike" && ml.c.dir === "in", "Arabic with a Latin name «Mike عليه 50» → a debt, not an expense"); }

{ const { tidyAnswer } = await import("../../web-src/answerfix.js");
  const t = tidyAnswer("**No — an immortal flurb cannot exist.**\n1. Every flurb is a glip or a morp.\n2. Morps fly.\n**40% of flurbs cannot fly.**");
  ok(/40% of flurbs cannot fly/.test(t), "a bold conclusion at the end of an answer is kept (it was dropped as an empty heading)");
  ok(!/Pricing/.test(tidyAnswer("Some text.\n**Pricing:**")), "…an empty heading at the end still goes"); }

// 4) the screens use the shared examples (one module decides)
const src = (f) => fs.readFileSync(new URL("../../web-src/" + f, import.meta.url), "utf8");
ok(src("home-ui.jsx").includes('ex("boxHint")') && src("home-ui.jsx").includes('ex("lunchTaxi"), ex("owes")') && src("home-ui.jsx").includes("hijriLine(now, dateLocale())"), "Home: the box hint, the first examples and the Hijri date");
ok(src("desk-ui.jsx").includes("hijriLine(now, dateLocale())"), "the computer's Home shows the Hijri date too");
ok(src("money-calm-ui.jsx").includes('ex("moneyWide")') && src("safespend-ui.jsx").includes('ex("salary")') && src("life-ui.jsx").includes('ex("owesQ")') && src("doit-ui.jsx").includes('{ ex: "spent" }') && src("attune.jsx").includes('{ ex: "watch" }'), "Money, Safe to spend, People & plans, the hints and the first minute use examples.js");
ok(src("yourday-ui.jsx").includes('data-testid="faith-group"') && src("yourday-ui.jsx").includes('testid="set-hijri"'), "Settings: the Faith fold and the Hijri switch");
console.log(fail ? `${fail} of ${n} FAILED` : `ALL ${n} PASSED`);
process.exit(fail ? 1 : 0);
