// v10.9.13 REPAIR D3A (Ali OK'd 28 Nov): a question about my own money that names a thing is answered about THAT thing — or says plainly
// there is nothing, with Add a payment · Search Mind. Never the nearest category. The shared readers: lifeask.askedThing / nothingAbout,
// askwords.frontOf (the words in front of a question), egyask (Franco "saraft kam 3ala …"). + the 10,000 HARD generator's 2,500 held-out.
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const L = await import("../../web-src/lifeask.js");
const W = await import("../../web-src/askwords.js");
const M = await import("../../web-src/myledger.js");
const G = await import("../nothing/gen.mjs");
let fail = 0; const ok = (c, w) => { console.log((c ? "PASS " : "FAIL ") + w); if (!c) fail++; };
const now = Date.parse("2026-11-26T15:00:00");
const st = { ledger: { currency: "EGP", accounts: [{ id: "a1", currency: "EGP" }], txns: [
  { id: "t1", type: "expense", amount: 9000, cat: "rent", note: "rent November", date: "2026-11-01", account: "a1" },
  { id: "t2", type: "expense", amount: 850, cat: "transport", note: "Total Energies fuel", date: "2026-11-22", account: "a1" },
  { id: "t6", type: "expense", amount: 300, cat: "food", note: "Talabat koshary", date: "2026-11-24", account: "a1" },
  { id: "t6b", type: "expense", amount: 420, cat: "food", note: "lunch with Omar", date: "2026-11-19", account: "a1" },
  { id: "t7", type: "expense", amount: 600, cat: "health", note: "gym membership", date: "2026-11-03", account: "a1" },
  { id: "t7b", type: "expense", amount: 150, cat: "personal", note: "haircut barber Hany", date: "2026-11-14", account: "a1" },
  { id: "t8", type: "income", amount: 25000, cat: "salary", note: "salary", date: "2026-11-25", account: "a1" },
  { id: "t9", type: "expense", amount: 240, cat: "bills", note: "NETFLIX.COM", date: "2026-11-10", account: "a1" },
  { id: "t10", type: "expense", amount: 1200, cat: "other", note: "المدرسة", date: "2026-11-09", account: "a1" }] }, life: { items: [] } };
const A = (q) => L.chatAsk(q, st, { now });
// the audit's sentences
{ const a = A("how much did I spend on the dentist"); ok(a && a.nothing === "dentist" && /^Nothing about dentist in Money yet\.$/.test(a.en) && !/600|Health/.test(a.en), "the dentist: nothing — never Health's 600: " + (a && a.en)); }
{ const a = A("how much did I spend on the dentist"); ok(a.actions.map((x) => x[1]).join(" ") === "addpay:dentist mindfind:dentist", "…with Add a payment · Search Mind, the word filled in"); }
ok(/150/.test(A("how much did I spend on the barber").en), "the barber: 150 (a thing that is there is summed)");
ok(/Nothing about electricity/.test(A("how much did I pay for electricity").en), "electricity: nothing — never Bills' 240 (\"for\" was read as a person)");
ok(/12,760/.test(A("how much did we spend this month?").en), "\"we\": the whole month (\"we\" was read as the company WE → Bills)");
ok(/420/.test(A("how much did Omar cost me?").en) && !/12,095/.test(A("how much did Omar cost me?").en), "Omar: 420 (\"lunch with Omar\"), never the whole month");
ok(/720/.test(A("صرفت كام على الأكل الشهر ده").ar), "«الأكل»: the category's own name sums Food (720)");
{ const a = A("صرفت كام على الدكتور؟"); ok(a && a.nothing === "الدكتور" && a.ar === "مفيش حاجة عن الدكتور في الفلوس لسه.", "Arabic: the thing in the person's own word: " + (a && a.ar)); }
ok(/1,200/.test(A("صرفت كام على المدرسة").ar || A("صرفت كام على المدرسة").en) && /Nothing about/.test(A("how much did I pay the tutor").en || "Nothing about"), "«المدرسة» the school ≠ «المدرس» the tutor");
ok(A("how do I make koshary?") === null, "a how-to is never answered from my money");
ok(/Nothing about ikea/.test((A("saraft kam 3ala ikea") || {}).en || ""), "Franco: \"saraft kam 3ala ikea\" → nothing about ikea");
ok(/150/.test((A("Q: this month, how much did I spend on the barber? thanks") || {}).en || ""), "words in front (Q:, a span said first) and \"thanks\" at the end don't hide the question");
ok(/Nothing spent on Food|720/.test(A("how much did I spend on food this month? thanks").en) && !/Thanks/.test(A("how much did I spend on food this month? thanks").en), "\"…food this month? thanks\" — the thing stops at the question mark");
ok(W.frontOf("this month, how much did I spend on uber?") === "how much did I spend on uber this month?", "frontOf: a span said first goes to the end");
ok(!M.catAsked("how much did we spend") && M.catAsked("we internet bill 300") === "bills", "logtext: \"we\" alone is not the company WE");
{ const s2 = { ledger: { currency: "EGP", accounts: [{ id: "a1", currency: "EGP" }], txns: [{ id: "x1", type: "expense", amount: 500, cat: "other", note: "لأحمد السباك", date: "2026-11-10", account: "a1" }, { id: "x2", type: "expense", amount: 25000, cat: "shopping", note: "winter clothes", date: "2026-11-12", account: "a1" }, { id: "x3", type: "expense", amount: 300, cat: "food", note: "lunch with Ahmed", date: "2026-11-15", account: "a1" }] }, life: { items: [] } };
  const a = L.chatAsk("دفعت كام لأحمد الشهر ده؟", s2, { now }); ok(a && /800/.test(a.ar) && !/«لاحمد»|25,000/.test(a.ar), "«دفعت كام لأحمد» = paid TO Ahmed (800), never a thing called «لاحمد» (the full run found it): " + (a && a.ar)); }
// the generator: 2,500 held-out (seed 9, never used while fixing)
{ const cs = G.gen(9, 2500); let g = 0; const bad = []; for (const c of cs) { const b = G.check(c); if (!b.length) g++; else if (bad.length < 3) bad.push(c.q + " → " + b[0]); }
  ok(g / cs.length >= 0.995, `D3, 2,500 HARD composed held-out questions: ${(g / cs.length * 100).toFixed(2)} % ${bad.join(" ‖ ")}`); }
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
