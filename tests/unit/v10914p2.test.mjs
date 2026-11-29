// REPAIR P2/P3 (29 Nov): the sentence bank's 11 wrong sentences, fixed in the shared readers — and the 10,000 HARD generator's 2,500
// held-out (seed 9, never used while fixing). Balance · next salary · what I owe · a shared spending · "on Tuesday" once · cancel a
// reminder · "add milk" · "3atet Sara 1500" · and the bugs the generator found on the way (a Franco letter / an ordinal as the amount,
// "egp" read as an egg, «الصيدليه» = «الصيدلية», "250" read as half, "Right" / "Pls" / «in» read as names).
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const LA = await import("../../web-src/lifeask.js");
const D = await import("../../web-src/doit.js");
const A = await import("../../web-src/actions.js");
const AL = await import("../../web-src/autolist.js");
const LI = await import("../../web-src/life.js");
const P = await import("../../web-src/yusr/paytext.js");
const F = await import("../../web-src/fitread.js");
const G = await import("../bank10k/gen.mjs");
let fail = 0; const ok = (c, w) => { console.log((c ? "PASS " : "FAIL ") + w); if (!c) fail++; };
const now = Date.parse("2026-11-26T15:00:00");
const st = { ledger: { currency: "EGP", accounts: [{ id: "a1", currency: "EGP" }], txns: [
  { id: "t1", type: "expense", amount: 9000, cat: "rent", note: "rent November", date: "2026-11-01", account: "a1" },
  { id: "t2", type: "expense", amount: 3095, cat: "food", note: "food", date: "2026-11-10", account: "a1" },
  { id: "t8", type: "income", amount: 25000, cat: "salary", note: "salary", date: "2026-11-25", account: "a1" }] },
  life: { items: [{ id: "l2", kind: "debt", dir: "out", person: "Sara", amount: 1500, currency: "EGP", start: "2026-11-02" },
    { id: "l3", kind: "subscription", title: "Netflix", amount: 240, currency: "EGP", every: "month", start: "2026-01-10" }] } };
const ask = (q) => { const a = LA.chatAsk(q, st, { now }); return a ? a.en + " " + (a.ar || "") + " " + (a.rows || []).map((r) => r.join(" ")).join(" ") : ""; };   // (the rows are on the screen too)
const did = (q) => D.understand(q, { now, stores: { life: { items: [] } } }).actions;
ok(/12,905/.test(ask("how much money do I have left?")) && !/You spent/.test(ask("how much money do I have left?")), "balance: 25,000 in − 12,095 out = 12,905 (never this month's spending)");
ok(/12,905/.test(ask("فاضلي كام")) && /12,905/.test(ask("balance pls")), "balance: «فاضلي كام», \"balance pls\" (no \"my\", no \"?\")");
ok(/2026-12-25/.test(ask("when is my next salary?")) && !/You received/.test(ask("when is my next salary?")), "next salary: the 25th + a month (never \"you received\")");
ok(/2026-12-25/.test(ask("el morattab emta")) && /2026-12-25/.test(ask("👀 طب الراتب امتى؟")) && /2026-12-25/.test(ask("When will I get paid thanks...?")), "next salary: Franco, Egyptian with an emoji, \"thanks\" never a payee");
ok(ask("remind me when my salary comes") === "", "\"remind me when my salary comes\" is a reminder to set, not an answer");
ok(/Sara/.test(ask("how much do I owe in total?")) && !/owe in nothing/.test(ask("how much do I owe in total?")), "\"how much do I owe in total?\" → Sara 1,500 («in» is no person)");
ok(!/Netflix/.test(ask("do I owe anyone?")) && /1,500/.test(ask("do I owe anyone?")), "\"do I owe anyone?\" — a subscription is not a debt");
ok(/1,500/.test(ask("بقولك انا مديون لحد!")) && !/ROUGHLY|Right/.test(ask("OK SO WHAT DO I OWE ROUGHLY") + ask("who do I owe Right now")), "«انا مديون لحد!»; \"ROUGHLY\" / \"Right\" are no names");
{ const a = did("lunch with Ahmed 450, he owes me half"), m = a.find((x) => x.kind === "money"), l = a.find((x) => x.kind === "life");
  ok(m && m.items[0].amount === 450 && l && l.c.person === "Ahmed" && l.c.amount === 225, "split: 450 spent + Ahmed owes 225"); }
{ const l = did("lunch 300 with Ahmed, he owes me 150").find((x) => x.kind === "life"); ok(l && l.c.kind === "debt" && l.c.amount === 150, "split: \"he owes me 150\" is a debt of 150 (it became installments)"); }
{ const l = did("pizza 250 with Omar - she'll pay me back 80").find((x) => x.kind === "life"); ok(l && l.c.amount === 80, "split: \"250 … pay me back 80\" — \"250\" never reads as half"); }
{ const a = did("غدا مع أحمد 450 وعليه النص"), l = a.find((x) => x.kind === "life"); ok(l && l.c.amount === 225 && a.some((x) => x.kind === "money"), "split in Egyptian: «وعليه النص»"); }
{ const a = did("car wash 700 on Tuesday"); ok(a.length === 1 && a[0].kind === "money" && a[0].items[0].date === "2026-11-24", "\"car wash 700 on Tuesday\" — once, dated Tuesday the 24th (never every Tuesday)"); }
ok(did("car wash 700 every Tuesday").some((x) => x.kind === "life" && x.c.every) && did("parking 1880 on Sundays").some((x) => x.kind === "life" && x.c.every), "\"every Tuesday\", \"on Sundays\" — a repeat");
{ const a = did("الصيدليه 640 يوم التلات"); ok(a[0] && a[0].items[0].cat === "health" && a[0].items[0].date === "2026-11-24", "«الصيدليه» (ه) is the pharmacy, «يوم التلات» its day"); }
{ const R = [{ id: "m1", title: "call the bank" }, { id: "m2", title: "dentist appointment" }];
  for (const q of ["cancel the dentist reminder", "I don't need the dentist reminder", "the dentist reminder - cancel it", "quick one, delete my dentist reminder thanks", "cancel the dentist reminder (the one on Friday)"]) {
    const c = A.cancelAsk(q); ok(c && A.matchReminders(R, c.term).map((r) => r.id).join() === "m2", "cancel: «" + q + "» → the dentist reminder only"); } }
ok(!A.cancelAsk("remind me to cancel netflix") && !A.cancelAsk("I need the gym reminder"), "\"remind me to cancel netflix\" / \"I need the gym reminder\" are not cancelling");
ok(AL.readShopping("add milk").groups[0].items[0] === "Milk" && AL.readShopping("ضيف لبن") && AL.readShopping("deef laban and zabady").groups[0].items.length === 2, "shopping: \"add milk\", «ضيف لبن», \"deef laban and zabady\"");
ok(!AL.readShopping("add a reminder") && !AL.readShopping("add 50 to food"), "\"add a reminder\", \"add 50 to food\" are not shopping");
ok(did("3atet Sara 1500").some((x) => x.kind === "money" && x.items[0].amount === 1500) && P.parsePayment("3atet Sara 1500").amount === 1500, "\"3atet Sara 1500\" = 1500 (the 3 of 3atet is a letter)");
ok(P.parsePayment("2nd payment 300").amount === 300 && P.parsePayment("3k for rent").amount === 3000, "an ordinal is never the amount; \"3k\" is still 3,000");
ok(did("gave Hana 1000 tonight").some((x) => x.kind === "money") && !did("he gave me a call at 5").some((x) => x.kind === "money"), "\"gave Hana 1000 tonight\" is money; \"he gave me a call at 5\" never is");
ok(!F.readMealText("gave Nour 940 egp").items.some((x) => x.kcal != null), "\"egp\" is never an egg");
ok(LI.splitOf("Ahmed owes me 450") === null && LI.splitOf("lunch with the team 600, split it") === null, "splitOf: a plain debt / \"the team\" are not a split with one person");
{ const L3 = { v: 1, items: [{ id: "cw", kind: "regular", title: "Car wash", dir: "out", amount: 700, every: "month", start: "2026-12-01", currency: "EGP", paid: [] }] };
  const a = D.understand("car wash is 800 now", { now, stores: { life: L3, ledger: null } }).actions;
  ok(a.length === 1 && a[0].kind === "lifeEdit" && a[0].amount === 800, "\"car wash is 800 now\" is still a change of the plan — the shared clean-up never takes \"now\" off (the full run found it)"); }
// the generator: 2,500 held-out (seed 9)
{ const cs = G.gen(9, 2500); let g = 0; const bad = []; for (const c of cs) { const b = G.check(c); if (!b.length) g++; else if (bad.length < 3) bad.push(c.q + " → " + b[0]); }
  ok(g / cs.length >= 0.995, `P2, 2,500 HARD composed held-out sentences: ${(g / cs.length * 100).toFixed(2)} % ${bad.join(" ‖ ")}`); }
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
