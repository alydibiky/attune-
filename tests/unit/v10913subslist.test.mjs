// v10.9.13 REPAIR D6A (Ali OK'd 28 Nov): ONE subscriptions list (subslist.js) — read by the Guardian, Follow-ups, Home and Chat.
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const S = await import("../../web-src/subslist.js");
const O = await import("../../web-src/overpay.js");
const L = await import("../../web-src/lifeask.js");
const T = await import("../../web-src/timeline.js");
const G = await import("../subslist/gen.mjs");
const { parsePayment } = (await import("module")).createRequire(import.meta.url)("../../web-src/yusr/paytext.js");
let fail = 0; const ok = (c, w) => { console.log((c ? "PASS " : "FAIL ") + w); if (!c) fail++; };
const now = Date.parse("2026-11-28T12:00:00");
// Ali's mock-up: Netflix (you told me) · Claude work@ · Claude home@ · Gym → 4 lines, 1,040 EGP + $40 a month
const ledger = { currency: "EGP", accounts: [{ id: "a1", currency: "EGP" }], txns: [
  { id: "t9", type: "expense", amount: 240, cat: "bills", note: "NETFLIX.COM", date: "2026-11-10", account: "a1" }, { id: "t8", type: "expense", amount: 240, cat: "bills", note: "NETFLIX.COM", date: "2026-10-10", account: "a1" },
  { id: "g", type: "expense", amount: 800, cat: "subscriptions", note: "Gym", date: "2026-11-02", account: "a1" }] };
const life = { items: [{ id: "l3", kind: "subscription", title: "Netflix", amount: 240, currency: "EGP", every: "month", start: "2026-01-10" }] };
const emails = [{ id: "e1", kind: "email", from: "Anthropic <billing@anthropic.com>", to: "work@x.com", title: "Your receipt from Anthropic", text: "Claude Pro — Charged $20.00", at: Date.parse("2026-11-13T09:00") },
  { id: "e2", kind: "email", from: "Anthropic <billing@anthropic.com>", to: "home@y.com", title: "Your receipt from Anthropic", text: "Claude Pro — Charged $20.00", at: Date.parse("2026-11-13T09:05") }];
const R = O.overpayCheck({ ledger, emails, now }), v = S.subsList({ life, R, ledger, now });
ok(v.count === 4 && v.perMonth.EGP === 1040 && v.perMonth.USD === 40, "4 subscriptions · 1,040 EGP + 40 USD a month (never added together): " + JSON.stringify(v.perMonth));
const nf = v.lines.find((l) => l.brand === "netflix");
ok(nf && nf.sources.join() === "told,money" && nf.from === "told" && nf.lifeId === "l3", "Netflix you told me + Netflix in Money = ONE line, \"You told me\": " + (nf && nf.sources));
ok(v.lines.filter((l) => l.brand === "claude").map((l) => l.acct).sort().join() === "home@y.com,work@x.com" && v.lines.filter((l) => l.brand === "claude").every((l) => l.from === "receipt"), "two Claude accounts = two lines, each a Gmail receipt");
// one place for every reader
const a = L.chatAsk("what are my subscriptions?", { ledger, life, subs: v }, { now });
ok(a && /4 subscriptions/.test(a.en) && /1,040 EGP \+ 40 USD/.test(a.en), "Chat reads the same list: " + (a && a.en));
const tl = T.timeline({ life, ledger, subs: v.lines, now, days: 30 });
ok(tl.filter((x) => x.ck === "subscription" && /Claude/.test(x.what)).length === 2 && tl.some((x) => /Netflix/.test(x.what)), "Follow-ups' Coming has both Claude charges (receipts only) and Netflix");
// I cancelled it
const c = S.cancelLine(nf, { life, now });
ok(c.life.items[0].ended && c.cancelled[nf.key], "I cancelled it → the People & plans card ends");
const v2 = S.subsList({ life: c.life, R, ledger, cancelled: c.cancelled, now });
ok(!v2.lines.some((l) => l.brand === "netflix") && v2.count === 3, "…and the line is gone from the list (3 left)");
ok(!T.timeline({ life: c.life, ledger, subs: v2.lines, now, days: 30 }).some((x) => /Netflix/.test(x.what)), "…and from Follow-ups");
const led2 = { ...ledger, txns: [...ledger.txns, { id: "n", type: "expense", amount: 240, note: "NETFLIX.COM", date: "2026-11-29", account: "a1" }] };
const v3 = S.subsList({ life: c.life, R: O.overpayCheck({ ledger: led2, emails, now: now + 2 * 864e5 }), ledger: led2, cancelled: c.cancelled, now: now + 2 * 864e5 });
ok(v3.lines.some((l) => l.brand === "netflix" && l.back), "a charge after the cancel brings it back, flagged");
// names any way they are written
ok(S.brandOf("‏OFFICE ‎365 😊") === S.brandOf("Microsoft 365") && S.brandOf("إنغامي") === S.brandOf("Anghami") && S.brandOf("office ٣٦٥") === S.brandOf("Microsoft 365"), "a name with direction marks, an emoji, another alef or Arabic digits is the same service");
ok(parsePayment("Your card was charged L.E 100.0 at Spotify P0F2A", { home: "EGP" }).amount === 100 && !(parsePayment("charged at Spotify P0F2A", { home: "EGP" }) || {}).amount, "paytext: the 2 inside \"Spotify P0F2A\" is never an amount");
// the generator: 2,500 held-out (seed 12)
{ const cs = G.gen(12, 2500); let g = 0; for (const x of cs) if (!G.check(x).length) g++; ok(g / cs.length >= 0.995, `D6, 2,500 HARD composed held-out households: ${(g / cs.length * 100).toFixed(2)} %`); }
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
