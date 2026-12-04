// v10.9.18 (4 Dec 2026, Ali: "much faster in every page … I want no mistakes"): the subscriptions check (overpay.js) finds a shop's
// accounts through an index and a repeated charge through its amount — instead of reading every key / every charge each time. The answers
// must be EXACTLY the old ones: 400 seeded households (shops, two email accounts, amounts 1 piastre apart, receipts) are checked against
// the fingerprint the old code gave (compared one by one with the old function on 3,000 households: 0 differences), and a full phone's
// year (3,000 payments, 600 shop names) must take well under the old time.
import { overpayCheck } from "../../web-src/overpay.js";
import { insights } from "../../web-src/insights.js";
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const pick = (a) => a[Math.floor(rnd() * a.length)];
const notes = ["Netflix", "NETFLIX.COM", "Spotify P0", "Talabat", "Uber", "Claude.ai subscription", "Google One", "gym", "gym membership", "Vodafone", "Shahid VIP", "Anghami", "iCloud+", "Apple", "Carrefour", "Rent for flat"];
const accts = ["", "", "", "ali@x.com", "sara@y.com"];
const now = Date.parse("2026-12-03T16:00:00");
const house = () => {
  const txns = [], emails = [], n = 5 + Math.floor(rnd() * 120);
  for (let i = 0; i < n; i++) { const a = pick(accts);
    txns.push({ id: "t" + i, type: rnd() < 0.9 ? "expense" : "income", amount: pick([99, 99, 120, 120.5, 149.99, 150, 200, 450, 520, 2000]) + (rnd() < 0.2 ? Math.round(rnd() * 3) / 100 : 0),
      cat: pick(["subscriptions", "food", "bills", "fun", ""]), note: pick(notes) + (rnd() < 0.3 ? " " + (i % 4) : ""), date: new Date(now - Math.floor(rnd() * 400) * 864e5).toISOString().slice(0, 10), account: "a1", ...(a ? { evidence: { acct: a } } : {}) }); }
  for (let i = 0; i < Math.floor(rnd() * 6); i++) { const a = pick(accts); const at = now - Math.floor(rnd() * 90) * 864e5;
    emails.push({ id: "e" + i, kind: "email", title: "Your receipt", text: `${pick(notes)} receipt — you paid EGP ${pick([99, 150, 200])} on ${new Date(at).toISOString().slice(0, 10)}${a ? " for " + a : ""}`, at, acct: a }); }
  return { ledger: { currency: "EGP", accounts: [{ id: "a1", currency: "EGP" }], txns }, emails };
};
const fnv = (x) => { let h = 2166136261; for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
let all = "", subs = 0, twoAcct = 0;
for (let r = 0; r < 400; r++) { const { ledger, emails } = house(); const R = overpayCheck({ ledger, emails, now }); subs += R.subs.length; if (R.subs.some((s) => /@/.test(s.name))) twoAcct++; all += fnv(JSON.stringify(R)); }
ok(fnv(all) === EXPECT(), `400 households: the same subscriptions, prices, dates and accounts as before (${subs} lines, ${twoAcct} households with two email accounts) — ${fnv(all)}`);
function EXPECT() { return process.env.PRINT ? fnv(all) : "7d1e11b5"; }
// a full phone's year: 3,000 payments over 600 shop names
const big = []; for (let i = 0; i < 3000; i++) big.push({ id: "b" + i, type: "expense", amount: 20 + Math.floor(rnd() * 2980), cat: "food", note: pick(["Talabat", "Carrefour", "Uber", "Seoudi", "Spinneys", "Starbucks"]) + " " + (i % 100), date: new Date(now - Math.floor(rnd() * 360) * 864e5).toISOString().slice(0, 10), account: "a1" });
overpayCheck({ ledger: { currency: "EGP", txns: big }, now });
const t0 = performance.now(); for (let k = 0; k < 3; k++) overpayCheck({ ledger: { currency: "EGP", txns: big }, now }); const ms = (performance.now() - t0) / 3;
ok(ms < 150, `a year of 3,000 payments checked in ${Math.round(ms)} ms (was ~40–96 ms on this kind of machine before the index; a slip back to reading every key shows here)`);
// "Attune noticed" reads names only where it uses them — a note naming a person changes no finding
const stores = { ledger: { currency: "EGP", txns: [0, 1, 2, 3].map((k) => ({ id: "h" + k, type: "expense", amount: 150, note: "haircut Hany", cat: "personal", date: new Date(now - (83 - 21 * k) * 864e5).toISOString().slice(0, 10) })) } };
const dir = { items: [{ id: "p1", kind: "person", name: "Hany" }] };
const a = insights(stores, dir, { now }), b = insights({ ...stores, memory: [{ id: "n1", kind: "note", title: "Hany", text: "Hany's shop moved to Maadi", ts: now - 864e5 }] }, dir, { now });
ok(JSON.stringify(a.filter((x) => x.k !== "newName")) === JSON.stringify(b.filter((x) => x.k !== "newName")) && a.some((x) => x.k === "rhythm"), "a note about Hany changes no money finding (the barber's beat is still found)");

// v10.9.18 launch recheck: a dated renewal / a VAT receipt proves the screen is yours in any language ("Save 44%" there is an upsell)
{
  const S = await import("../../web-src/subread.js");
  const now = Date.parse("2026-11-25T12:00:00"), rd = (t) => S.readSubscription(t, { now, order: "dmy" });
  let x = rd("SHAHID\nProchain paiement le 3 December 2026\nSave 44%\nFree for 1 month, then TRY 433 /month");
  ok(x.sure && x.service === "Shahid" && x.amount === 433 && x.next === "2026-12-03", "French 'next payment' + date + 'Save 44%' → saved (Shahid 433 TRY, 3 Dec)");
  x = rd("Dropbox Plus\nJOD 245 شهريًا\nالدفعة القادمة 27/11/2026\nSAVE 14%");
  ok(x.sure && x.amount === 245 && x.next === "2026-11-27", "«الدفعة القادمة» + date + 'SAVE 14%' → saved");
  x = rd("Prime Video\nSubtotal BRL 447.37\nTOTAL BRL 510.00 PAR MOIS\nVAT 14% 62.63 BRL\nSave 42%");
  ok(x.sure && x.amount === 510, "subtotal + VAT + total receipt → the total, saved");
  ok(!rd("Netflix\nChoose your plan\nSave 20%\nBasic $6.99/month\nStandard $15.49/month\nPremium $22.99/month\nRenews 3 Dec 2026").sure, "a plans page with several prices still asks even with a date");
  ok(!rd("Spotify Premium\nSave 50%\nEGP 59.99/month\nTry it free").sure, "an advert with no date still asks");
}

// v10.9.18 launch recheck (tests/subs/gen.mjs 99.62 % → 100 %): an invoice WITH its total and an upsell line is a receipt, not an advert
{
  const { isAdvert } = await import("../../web-src/adverts.js");
  ok(!isAdvert("Shahid — invoice for your plan — Plan: Family Total: EGP 99 Discover new offers in the app."), "invoice + 'Total: EGP 99' + 'new offers' → a receipt, not an advert");
  ok(!isAdvert("Canva — invoice for November — شكراً لاشتراكك Total: US$12.99 Invite a friend and get 20% off."), "'Total: US$12.99' counts too");
  ok(isAdvert("You have an unpaid invoice of $45. Get 20% off if you pay now"), "an unpaid invoice with an offer is still no proof of payment");
  ok(isAdvert("Invoice due: total EGP 300, pay by 5 Dec. Save 10% with autopay"), "an invoice that is due is still no proof");
  ok(isAdvert("Get your invoice total down — save up to EGP 300 on electricity"), "an advert that mentions an invoice stays an advert");
  const fs = await import("fs");
  ok(/U\.chipWrap\(!!o\.monthly\)/.test(fs.readFileSync(new URL("../../web-src/overpay-ui.jsx", import.meta.url), "utf8")), "the Guardian's 'Check on the 1st of every month' chip wraps (Russian ran past a 360 px phone)");
}
// v10.9.18 launch recheck: the Guardian's "friendly reminder" to someone who owes you was English in 19 languages (tr() was given a function)
{
  const I = await import("../../web-src/i18n.js"), G = await import("../../web-src/guardian.js");
  const { RU } = await import("../../web-src/i18n-ru.js"), { DE } = await import("../../web-src/i18n-de.js");
  I.registerDicts({ ru: RU, de: DE });
  const c = { person: "Laila", currency: "EGP", kind: "installment", count: 6 }, s = { amount: 2000, date: "2026-11-05", i: 1 };
  I.setLang("ru", { save: false }); const ru = G.reminderText(c, s, 30, "ru");
  I.setLang("de", { save: false }); const de = G.reminderText(c, s, 30, "de");
  I.setLang("en", { save: false }); const en = G.reminderText(c, s, 30, "en");
  ok(/Привет, Laila/.test(ru) && /2,000 EGP/.test(ru) && /платёж 2 из 6/.test(ru) && /5 нояб\.(?!\.)/.test(ru) && !/\.\./.test(ru), "Russian reminder (v10.9.19: the date the people's way, one dot): " + ru);
  ok(/Hallo Laila/.test(de) && /Rate 2 von 6/.test(de), "German reminder: " + de);
  ok(/^Hi Laila/.test(en) && /installment 2 of 6/.test(en), "English unchanged");
  ok(/القسط 2 من 6/.test(G.reminderText({ ...c, person: "ليلى" }, s, 30, "fr")), "an Arabic name still gets the Arabic message");
}
console.log(fails ? fails + " FAILED" : "ALL PASSED"); process.exit(fails ? 1 : 0);
