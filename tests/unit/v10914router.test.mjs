// REPAIR P2 (29 Nov) — ONE router: Chat, the Home box (phone + computer) and voice answer a question about your own data with the SAME
// reader (lifeask.chatAsk, then personal.mindAnswer). The browser bank (tests/e2e_v10913bank.py) checks Chat and Home's box at 390 / 1366;
// voice can't be driven in a browser (the phone's mic), so this runs every "mine" sentence of the bank through VOICE's own order, with the
// same household, and checks that voice-ui still asks the shared reader before the model.
import fs from "fs";
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const LA = await import("../../web-src/lifeask.js");
const P = await import("../../web-src/personal.js");
const BANK = JSON.parse(fs.readFileSync(new URL("../chatbank/bank.json", import.meta.url), "utf8"));
let fail = 0; const ok = (c, w) => { console.log((c ? "PASS " : "FAIL ") + w); if (!c) fail++; };
const NOW = Date.parse("2026-11-26T15:00:00"), D = 864e5;
const tx = (id, amount, cat, note, d, type = "expense", account = "a1") => ({ id, type, amount, cat, note, date: "2026-11-" + String(d).padStart(2, "0"), account });
const st = {
  ledger: { currency: "EGP", accounts: [{ id: "a1", name: "Cash", currency: "EGP" }], txns: [tx("t1", 9000, "rent", "rent November", 1), tx("t2", 850, "transport", "Total Energies fuel", 22), tx("t5", 535, "groceries", "Carrefour", 18),
    tx("t6", 300, "food", "Talabat koshary", 24), tx("t6b", 420, "food", "lunch with Omar", 19), tx("t7", 600, "health", "gym membership", 3), tx("t7b", 150, "personal", "haircut Hany", 14),
    tx("t8", 25000, "salary", "salary", 25, "income"), tx("t9", 240, "bills", "NETFLIX.COM", 10)] },
  life: { v: 1, items: [{ id: "l1", kind: "debt", dir: "in", person: "Laila", amount: 2000, currency: "EGP", start: "2026-11-05", created: NOW - 21 * D },
    { id: "l2", kind: "debt", dir: "out", person: "Sara", amount: 1500, currency: "EGP", start: "2026-11-02", created: NOW - 24 * D },
    { id: "l4", kind: "debt", dir: "in", person: "Ahmed", amount: 700, currency: "EGP", start: "2026-11-12", created: NOW - 14 * D },
    { id: "l3", kind: "subscription", title: "Netflix", amount: 240, currency: "EGP", every: "month", start: "2026-01-10" }] },
  radar: { items: [{ id: "r1", title: "Passport", date: "2027-03-03", kind: "paper" }, { id: "r2", title: "Car licence", date: "2026-12-10", kind: "paper" }] },
  reminders: [{ id: "m1", at: NOW + D - 3 * 3600e3, title: "call the bank" }, { id: "m2", at: NOW + 3 * D, title: "dentist appointment" }],
  memory: [{ id: "n2", kind: "note", title: "car", text: "my car is a Kia Cerato 2019, plate 123 ABC", ts: NOW - 40 * D, tags: [] }, { id: "n6", kind: "note", title: "wife", text: "wife's size: M, shoes 38", ts: NOW - 20 * D, tags: [] }],
  care: { members: [], meds: [], labs: [], taken: {} }, notes: [] };
const has = (t, pat) => pat.split("|").some((p) => new RegExp(p.replace(/[.*+?^${}()[\]\\]/g, "\\$&").replace(/,/g, ",?"), "i").test(t));
// voice's own order (voice-ui.jsx): the shared reader, then Mind's answer — what it would read out
const voice = (q) => { const a = LA.chatAsk(q, st, { now: NOW }); if (a && a.kind !== "world") return [a.en, a.ar, ...(a.rows || []).map((r) => r.join(" "))].join(" ");
  const m = P.mindAnswer(q, st, { now: NOW }); return m ? m.en + " " + (m.ar || "") : ""; };
let n = 0, good = 0; const bad = [];
for (const c of BANK.filter((x) => x.kind === "mine")) { n++; const t = voice(c.q);
  const why = [...(c.say || []).filter((s) => !has(t, s)).map((s) => "missing «" + s + "»"), ...(c.not || []).filter((s) => has(t, s)).map((s) => "says «" + s + "»")];
  if (!why.length) good++; else bad.push(c.q + " — " + why.join("; ") + " | " + t.slice(0, 90)); }
for (const b of bad) console.log("  WRONG voice: " + b);
ok(!bad.length, `voice answers the bank's ${n} questions about your own data like Chat (${good} / ${n})`);
// general questions are never answered from your data by voice either
for (const c of BANK.filter((x) => x.kind === "world")) { const a = LA.chatAsk(c.q, st, { now: NOW }); ok(!a || a.kind === "world" || !(c.not || []).some((s) => has(a.en || "", s)), "voice: «" + c.q + "» is not answered from your money"); }
// the order stays in voice-ui.jsx: the shared reader before Mind's answer and before the model
{ const v = fs.readFileSync(new URL("../../web-src/voice-ui.jsx", import.meta.url), "utf8"), a = v.indexOf("LA.chatAsk(text"), m = v.indexOf("mindAnswer(text"), md = v.indexOf("await ask(text");
  ok(a > 0 && a < m && a < md, "voice-ui asks the shared reader (chatAsk) before Mind's answer and the model"); }
{ const d = fs.readFileSync(new URL("../../web-src/desk-ui.jsx", import.meta.url), "utf8"); ok(/cmdRoute\(t, \{ api: cmd\.api/.test(d) && d.indexOf("cmdRoute(t") < d.indexOf("doIt(t)"), "the computer Home asks the same router as the phone's box before the doer"); }
{ const d = fs.readFileSync(new URL("../../web-src/desk-ui.jsx", import.meta.url), "utf8"); ok(d.indexOf("PWS.pwAsk(t") > 0 && d.indexOf("PWS.pwAsk(t") < d.indexOf("cmdRoute(t"), "the computer Home keeps a password question on Home (the account card) before the router — as the phone's box does (the full run found it handed to Chat)"); }
{ const r = fs.readFileSync(new URL("../../web-src/cmdrun.js", import.meta.url), "utf8"); ok(/api\.ownAsk\(t\)/.test(r) && r.indexOf("api.ownAsk(t)") < r.indexOf("K.guess(t"), "Home's router sends a question about your own data to Chat before it guesses"); }
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
