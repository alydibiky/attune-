// REPAIR P3 (29 Nov): ONE "is this debt still open, and how much is left?" (web-src/debts.js) for Chat, the month review, the brain, the
// Guardian and Follow-ups. Chat's "who owes me?" counted a closed and a deleted debt (2,800 instead of Laila's 2,000); the Guardian could
// call a closed debt "late". + "paid me back" lowers the debt (doit repay), "half" (life.splitOf), "on Tuesday" once (v10914p2).
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const DB = await import("../../web-src/debts.js");
const LA = await import("../../web-src/lifeask.js");
const G = await import("../../web-src/guardian.js");
const MR = await import("../../web-src/monthreview.js");
const D = await import("../../web-src/doit.js");
let fail = 0; const ok = (c, w) => { console.log((c ? "PASS " : "FAIL ") + w); if (!c) fail++; };
const now = Date.parse("2026-11-26T12:00:00");
const life = { v: 1, items: [{ id: "a", kind: "debt", dir: "in", person: "Laila", amount: 2000, currency: "EGP", start: "2026-11-05", count: 1, total: 2000, paid: [] },
  { id: "b", kind: "debt", dir: "in", person: "Karim", amount: 500, currency: "EGP", start: "2026-10-05", count: 1, total: 500, paid: [], ended: true },
  { id: "c", kind: "debt", dir: "in", person: "Tarek", amount: 300, currency: "EGP", start: "2026-10-05", count: 1, total: 300, paid: [], del: true },
  { id: "d", kind: "debt", dir: "out", person: "Sara", amount: 1500, currency: "EGP", start: "2026-11-02", count: 1, total: 1500, paid: [] },
  { id: "e", kind: "debt", dir: "out", person: "Hany", amount: 900, currency: "EGP", start: "2026-09-02", count: 1, total: 900, paid: [], ended: true }] };
ok(DB.openDebts(life, { dir: "in", now }).map((x) => x.c.person).join() === "Laila" && DB.openDebts(life, { dir: "out", now }).map((x) => x.c.person).join() === "Sara", "openDebts: only the open ones, each side");
{ const a = LA.chatAsk("who owes me money?", { life, ledger: null }, { now }); ok(/2,000/.test(a.en) && !/2,800|Karim|Tarek/.test(a.en + JSON.stringify(a.rows)), "Chat \"who owes me?\" → Laila 2,000 (a closed and a deleted debt are not counted): " + a.en); }
{ const a = LA.chatAsk("how much do I owe?", { life, ledger: null }, { now }); ok(/1,500/.test(a.en) && !/2,400|Hany/.test(a.en + JSON.stringify(a.rows)), "\"how much do I owe?\" → Sara 1,500 (Hany's closed debt is not counted)"); }
{ const f = G.findings({ life, ledger: { currency: "EGP", accounts: [], txns: [] }, now }) || []; const t = JSON.stringify(f);
  ok(!/Karim|Tarek/.test(t), "the Guardian never calls a closed / deleted debt late"); }
{ const r = MR.monthReview ? MR.monthReview({ ledger: { currency: "EGP", accounts: [], txns: [] }, life, now }) : null; ok(!r || !/Karim|Tarek|Hany/.test(JSON.stringify(r)), "the month review counts only open debts"); }
// "paid me back" lowers the debt
{ const L2 = { v: 1, items: [{ id: "l4", kind: "debt", dir: "in", person: "Ahmed", amount: 700, currency: "EGP", start: "2026-11-12", count: 1, total: 700, paid: [] }] };
  let st = { life: L2, ledger: { currency: "EGP", accounts: [{ id: "a1", currency: "EGP" }], txns: [] } };
  for (const a of D.understand("Ahmed paid me back 225", { now, stores: st }).actions) { const r = D.apply(a, st, { now }); if (r && r.stores) { if (r.stores["attune:life:v1"]) st.life = r.stores["attune:life:v1"]; if (r.stores["ledger.v3"]) st.ledger = r.stores["ledger.v3"]; } }
  ok(DB.leftOf(st.life.items[0], now) === 475 && st.ledger.txns.some((t) => t.type === "income" && t.amount === 225), "\"Ahmed paid me back 225\" → Ahmed owes 475, 225 came in"); }
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
