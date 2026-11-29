// REPAIR P1 (29 Nov): which Money account a payment message belongs to — accounts.js, asked by paylog.appendToLedger and the inbox
// (toTxns). Before: every bank SMS went into "the first account of its currency".
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const AC = await import("../../web-src/accounts.js");
const PL = await import("../../web-src/paylog.js");
let fail = 0; const ok = (c, w) => { console.log((c ? "PASS " : "FAIL ") + w); if (!c) fail++; };
const L = { currency: "EGP", accounts: [{ id: "cash", name: "Cash", currency: "EGP" }, { id: "cib", name: "CIB •• 4417", currency: "EGP" }, { id: "nbe", name: "البنك الأهلي", currency: "EGP" },
  { id: "vf", name: "Vodafone Cash", currency: "EGP" }, { id: "usd", name: "Visa USD", currency: "USD", last4: "9001" }], txns: [] };
const F = (text, o = {}) => AC.accountFor(L, { text, ...o });
ok(F("CIB: Your credit card ending with 4417 was charged for EGP 350.00 at CARREFOUR") === "cib", "the card's digits → the CIB •• 4417 account");
ok(F("تم خصم 500 جنيه من حسابك رقم ***1234 لدى البنك الأهلي") === "nbe", "«البنك الأهلي» → the NBE account (no account holds 1234)");
ok(F("تم تحويل 200 جنيه", { app: "com.emeint.android.myservices" }) === "vf", "the Vodafone Cash app → the Vodafone Cash account");
ok(F("Purchase of USD 20.00 with card x-9001 at OPENAI", { currency: "USD" }) === "usd", "\"x-9001\" + USD → the USD card (its last4 field)");
ok(F("Purchase of EGP 20.00 with card x-9001", { currency: "EGP" }) === "", "the digits of a USD card on an EGP charge → no guess (the currency must agree)");
ok(F("You paid 150 EGP at Talabat") === "", "a message naming no card and no bank → \"\" (the old rule: the first account of its currency)");
ok(AC.cardOf("بطاقة المنتهية بـ ٣٠٦١") === "3061" && AC.cardOf("Visa •• 4411") === "4411" && AC.cardOf("ref 123456789") === "", "the digits: «المنتهية بـ ٣٠٦١», \"•• 4411\"; a reference number is no card");
ok(AC.bankOf("ميزة جديدة في التطبيق") === "" && AC.bankOf("عرض فوري") === "", "«ميزة» (a feature), «فوري» (instant) name no bank");
{ const two = { ...L, accounts: [...L.accounts, { id: "cib2", name: "CIB savings", currency: "EGP" }] };
  ok(AC.accountFor(two, { text: "CIB: EGP 100 debited" }) === "", "two CIB accounts and no digits → no guess"); }
// the writer uses it
{ const r = PL.appendToLedger(L, [{ type: "expense", amount: 350, currency: "EGP", note: "CARREFOUR", evidence: { text: "CIB: card ending with 4417 charged EGP 350.00 at CARREFOUR", app: "CIB" } }], Date.parse("2026-11-26"));
  ok(r.ledger.txns[0].account === "cib", "appendToLedger: the CIB charge is written to the CIB account (it went to Cash)"); }
{ const t = PL.toTxns([{ amount: 200, currency: "EGP", direction: "out", party: "Ahmed", text: "تم تحويل 200 جنيه لأحمد", app: "com.emeint.android.myservices", ts: Date.parse("2026-11-26") }], L);
  ok(t[0].account === "vf", "the inbox (toTxns): a Vodafone Cash transfer carries the Vodafone Cash account to Money"); }
// own-account moves (accounts.ownMove): a wallet topped up from the bank is ONE transfer, both SMS of it too; airtime / a person never
{ const L2 = { currency: "EGP", accounts: [{ id: "cash", name: "Cash", currency: "EGP" }, { id: "bm", name: "Banque Misr", currency: "EGP" }, { id: "vf", name: "Vodafone Cash", currency: "EGP" }], txns: [] };
  let led = L2; for (const [text, app, type] of [["تم تحويل 500 جنيه إلى محفظتك فودافون كاش", "Banque Misr", "expense"], ["تم شحن محفظتك بمبلغ 500 جنيه من حسابك في بنك مصر", "Vodafone Cash", "income"]])
    led = PL.appendToLedger(led, [{ type, amount: 500, currency: "EGP", date: "2026-11-26", evidence: { text, app } }], Date.parse("2026-11-26T12:00:00")).ledger;
  ok(led.txns.length === 1 && led.txns[0].type === "transfer" && led.txns[0].account === "bm" && led.txns[0].toAccount === "vf", "the bank's SMS + the wallet's SMS of one top-up → ONE transfer Banque Misr → Vodafone Cash (it was spending + income)");
  ok(!AC.ownMove(L2, { text: "تم شحن رصيد 100 جنيه لرقم 01012345678", app: "Vodafone Cash", dir: "out" }) && !AC.ownMove(L2, { text: "You sent EGP 200 to Ahmed via InstaPay", app: "InstaPay", dir: "out" }), "airtime for a number / money sent to a person are never a move"); }
{ const G2 = await import("../moves/gen.mjs"); const cs = G2.gen(9, 2500); let g = 0; const bad = []; for (const c of cs) { const b = G2.check(c); if (!b.length) g++; else if (bad.length < 3) bad.push(b[0]); }
  ok(g / cs.length >= 0.995, `own-account moves, 2,500 HARD composed held-out: ${(g / cs.length * 100).toFixed(2)} % ${bad.join(" ‖ ")}`); }
// the 10,000 HARD generator (tests/accounts/gen.mjs): 2,500 held-out (seed 9, never used while fixing)
{ const G = await import("../accounts/gen.mjs"); const cs = G.gen(9, 2500); let g = 0; const bad = []; for (const c of cs) { const b = G.check(c); if (!b.length) g++; else if (bad.length < 3) bad.push(c.text.slice(0, 80) + " → " + b[0]); }
  ok(g / cs.length >= 0.995, `accounts, 2,500 HARD composed held-out messages: ${(g / cs.length * 100).toFixed(2)} % ${bad.join(" ‖ ")}`); }
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
