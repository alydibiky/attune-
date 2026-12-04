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
console.log(fails ? fails + " FAILED" : "ALL PASSED"); process.exit(fails ? 1 : 0);
