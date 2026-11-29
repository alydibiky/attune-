// v10.9.13 REPAIR P0 · D4A — Settings › Make a test pack: what goes in, what is hidden, the file, and Ali's packs checked (tests/pack/run.mjs).
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
import fs from "fs";
const T = await import("../../web-src/testpack.js");
const G = await import("../pack/gen.mjs");
const R = await import("../pack/run.mjs");
const E = await import("../../web-src/entities.js");
let fail = 0; const ok = (c, w) => { console.log((c ? "PASS " : "FAIL ") + w); if (!c) fail++; };
const now = Date.parse("2026-11-28T12:00:00");
const N = (app, title, text, x = {}) => ({ id: "n" + Math.random(), app, title, text, ts: now, ...x });

const items = T.collect({ now, known: [{ name: "Mama", aliases: ["ماما"] }], moneySource: (n) => /CIB|InstaPay|HSBC/.test(n.app), notes: [
  N("CIB", "CIB", "Purchase EGP 250.00 at SEOUDI MARKET, card **1234"),
  N("InstaPay", "InstaPay", "You sent EGP 500.00 to MONA ALI HASSAN. Ref 123456789012"),
  N("InstaPay", "InstaPay", "تم تحويل 500 جنيه إلى حساب منى علي حسن"),
  N("Talabat", "Talabat", "EGP 800 off your first order 🎉"),
  N("WhatsApp", "Ahmed Hassan", "I sent you 700 for the lunch, call me 01012345678", { pkg: "com.whatsapp" }),
  N("WhatsApp", "Mama", "hi habibi", { pkg: "com.whatsapp" }),
  N("CIB", "CIB", "Your OTP is 123456 for EGP 500 purchase"),
  N("Gmail", "Your receipt from Anthropic", "Charged $20.00 to work.ali@gmail.com", { acct: "work.ali@gmail.com" }),
  N("Gmail", "Your receipt from Anthropic", "Charged $20.00 to ali.home@gmail.com", { acct: "ali.home@gmail.com" }),
  N("CIB", "CIB", "Purchase EGP 99 at SPOTIFY", { ts: now - 90 * 864e5 }),
], chats: [{ messages: [{ role: "user", text: "lunch with Mama 450", at: now }, { role: "user", text: "my password is hunter2", at: now }, { role: "assistant", text: "Saved 450", at: now }] }] });
const txt = items.map((x) => x.title + " " + x.text + " " + (x.acct || "")).join("\n");
ok(!/MONA|منى|Ahmed|Hassan|حسن|Mama/i.test(txt), "no name is left (Latin, Arabic, a known person, a WhatsApp sender)");
ok(!/1234\b|123456789012|01012345678|123456|work\.ali|ali\.home/.test(txt), "no card digits, reference, phone number, code or email is left");
ok(/SEOUDI MARKET/.test(txt) && /250\.00/.test(txt) && /800 off your first order/.test(txt), "shops, amounts and wording stay");
const mona = items.filter((x) => /InstaPay/.test(x.app)).map((x) => (x.text.match(/Person \d+/) || [""])[0]);
ok(mona.length === 2 && mona[0] && mona[0] === mona[1], "the same person in English and Arabic is the same Person N: " + mona.join(" / "));
const accts = items.filter((x) => x.app === "Gmail").map((x) => x.acct);
ok(accts.length === 2 && accts[0] !== accts[1] && accts.every((a) => /^a\d@x$/.test(a)), "two Claude accounts stay two (a1@x ≠ a2@x): " + accts.join(" / "));
ok(!items.some((x) => /OTP|hunter2/.test(x.text)), "a one-time code and a typed password never go in");
ok(!items.some((x) => /hi habibi/.test(x.text)), "a chat message with no money is not taken");
ok(!items.some((x) => /SPOTIFY/.test(x.text)), "only the last 60 days");
ok(items.some((x) => x.kind === "typed" && /lunch with Person \d+ 450/.test(x.text)) && !items.some((x) => /Saved 450/.test(x.text)), "what the person typed goes in (names hidden); Attune's own answers don't");
const c = T.counts(items);
ok(c.advert === 1 && c.typed === 1 && c.money >= 5, "the counts: " + JSON.stringify(c));
const file = JSON.parse(T.packFile(items, { version: "10.9.13", lang: "ar", country: "eg", home: "EGP", now }));
ok(file.kind === "attune-test-pack" && file.items.length === items.length && file.home === "EGP" && file.lang === "ar", "the file carries the language, country and home currency the tests read it with");
ok(T.mergePacks([file, file]).length === items.length, "a newer pack adds to the older one, each message once");
ok(!E.isFirstName("على") && E.isFirstName("علي") && E.isFirstName("Ali"), "«على» (on) is not the name «علي» (entities.isFirstName, shared)");
ok(/اتصل على ••••/.test(T.hide("اتصل على ٠١٠١٢٣٤٥٦٧٨", T.makeCtx())), "Arabic-Indic phone digits are hidden too; «على» stays");

// the runner on a pack
{ const x = file.items.find((i) => /SEOUDI/.test(i.text)), r = R.reading(x);
  ok(r.money && r.money.amount === 250 && !r.advert, "the runner reads a pack message the way the phone does: " + JSON.stringify(r.money));
  const res = R.run({ packs: [file], expect: { [x.id]: { money: { amount: 999 } } } });
  ok(res.wrong.length === 1 && res.checked === 1 && res.unreviewed === file.items.length - 2, "a wrong reading against Ali's mark fails; unreviewed ones are counted, not passed");
  ok(R.run({ packs: [file], expect: { [x.id]: { money: { amount: 250, direction: "out" }, advert: false } } }).wrong.length === 0, "a right reading passes"); }

// Ali's real packs, when there are any
{ const r = R.run(); ok(!r.wrong.length, `Ali's packs: ${r.items} messages, ${r.checked} checked, ${r.wrong.length} wrong, ${r.unreviewed} not reviewed yet`); }

// the 10,000 HARD generator: 2,500 held-out (a seed never used while fixing)
{ const cs = G.gen(11, 2500); let g = 0; for (const c of cs) if (!G.check(c).length) g++; ok(g / cs.length >= 0.998, `privacy, 2,500 HARD composed held-out messages: ${(g / cs.length * 100).toFixed(2)} %`); }
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
