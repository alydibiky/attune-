// REPAIR P1 (29 Nov) — money moved between two of the person's OWN accounts is one transfer (accounts.ownMove, written by
// paylog.appendToLedger) — 10,000 HARD composed cases (Ali's rule). Each case: a household with Cash + 1–3 banks + 1–2 wallets, and one
// or two messages composed from parts (the receiving wallet's SMS, the sending bank's SMS, a message with no sender), in English or
// Egyptian, hardened like a real SMS. What must happen:
//   move  — a top-up / a transfer to "your" wallet / account between two accounts the person has → ONE transfer from → to
//   pair  — the bank's SMS AND the wallet's SMS of that same move                                     → still ONE transfer
//   not   — airtime «شحن رصيد … لرقم», money sent to a person, a bank / wallet the person has no account for → no transfer (spending as before)
// node tests/moves/gen.mjs [seed] [n]
import { harden, shapeReport } from "../lib/hard.mjs";
globalThis.localStorage = globalThis.localStorage || { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const AC = await import("../../web-src/accounts.js");
const PL = await import("../../web-src/paylog.js");
const mk = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const BANKS = [["cib", ["CIB", "CIB card"], ["CIB", "Commercial International Bank"]], ["nbe", ["NBE", "البنك الأهلي"], ["البنك الأهلي", "NBE"]],
  ["banquemisr", ["Banque Misr", "بنك مصر"], ["بنك مصر", "Banque Misr"]], ["qnb", ["QNB"], ["QNB"]], ["alexbank", ["AlexBank"], ["AlexBank", "بنك الإسكندرية"]]];
const WALLETS = [["vodafonecash", ["Vodafone Cash", "فودافون كاش"], ["Vodafone Cash", "فودافون كاش"]], ["instapay", ["InstaPay"], ["InstaPay", "انستاباي"]],
  ["etisalatcash", ["Etisalat Cash", "اتصالات كاش"], ["Etisalat Cash", "اتصالات كاش"]], ["orangecash", ["Orange Cash"], ["Orange Cash", "اورنج كاش"]]];
const PEOPLE = ["Ahmed", "أحمد", "Sara", "سارة", "Omar", "منى"];
export function gen(seed = 1, n = 10000) {
  const rnd = mk(seed), pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), cases = [];
  for (let i = 0; i < n; i++) {
    const kind = pick(["move", "move", "pair", "not", "not"]), ar = rnd() < 0.45;
    const banks = [...BANKS].sort(() => rnd() - 0.5).slice(0, int(1, 3)), wallets = [...WALLETS].sort(() => rnd() - 0.5).slice(0, int(1, 2));
    const accounts = [{ id: "cash", name: pick(["Cash", "كاش", "Wallet"]), currency: "EGP" }, ...banks.map((b) => ({ id: "b_" + b[0], name: pick(b[1]), currency: "EGP" })), ...wallets.map((w) => ({ id: "w_" + w[0], name: pick(w[1]), currency: "EGP" }))];
    const ledger = { currency: "EGP", accounts, txns: [] };
    const amt = int(50, 20000), A = rnd() < 0.5 ? String(amt) : amt.toLocaleString("en-US") + (rnd() < 0.5 ? ".00" : ""), cur = ar ? pick(["جنيه", "ج.م", "EGP"]) : pick(["EGP", "LE", "EGP"]);
    const b = pick(banks), w = pick(wallets), bw = pick(b[2]), ww = pick(w[2]);
    const tail = () => pick(["", "", ar ? " رصيدك الحالي " + int(100, 50000) + " جنيه" : " Your balance is EGP " + int(100, 50000), ar ? " للاستفسار 7001" : " Call 7001"]);
    // the receiving wallet's SMS, the sending bank's SMS, a message with no sender
    const inW = () => (ar ? pick([`تم شحن محفظتك بمبلغ ${A} ${cur} من حسابك في ${bw}`, `تم إضافة مبلغ ${A} ${cur} لمحفظتك من ${bw}`, `تم استلام ${A} ${cur} في محفظتك من حسابك لدى ${bw}`])
      : pick([`Your ${ww} wallet was topped up with ${cur} ${A} from ${bw}`, `${cur} ${A} added to your wallet from your ${bw} account`, `Top-up successful: ${cur} ${A} from ${bw}`])) + tail();
    const outB = () => (ar ? pick([`تم تحويل ${A} ${cur} إلى محفظتك ${ww}`, `تم شحن محفظة ${ww} بمبلغ ${A} ${cur} من حسابك`, `خصم ${A} ${cur} لشحن محفظتك ${ww}`])
      : pick([`${cur} ${A} transferred from your account to your ${ww} wallet`, `You topped up your ${ww} wallet with ${cur} ${A}`, `Transfer of ${cur} ${A} to your own ${ww} wallet was successful`])) + tail();
    const none = () => (ar ? `تم تحويل ${A} ${cur} من حسابك في ${bw} إلى محفظة ${ww}` : pick([`Transferred ${cur} ${A} from your ${bw} account to your ${ww} wallet`, `Top-up of ${cur} ${A} from ${bw} to your ${ww} wallet`])) + tail();
    let msgs = [], want = null;
    if (kind === "move") { const r = int(0, 2);
      msgs = [r === 0 ? { text: inW(), app: pick(w[2]), dir: "in" } : r === 1 ? { text: outB(), app: pick(b[2]), dir: "out" } : { text: none(), app: "", dir: pick(["in", "out"]) }];
      want = { from: "b_" + b[0], to: "w_" + w[0] }; }
    else if (kind === "pair") { msgs = [{ text: outB(), app: pick(b[2]), dir: "out" }, { text: inW(), app: pick(w[2]), dir: "in" }].sort(() => rnd() - 0.5); want = { from: "b_" + b[0], to: "w_" + w[0], one: true }; }
    else { const r = int(0, 2), other = BANKS.find((x) => !banks.includes(x));
      if (r === 0) msgs = [{ text: ar ? `تم شحن رصيد ${A} ${cur} لرقم 01${int(0, 2)}${int(10000000, 99999999)}` : `Mobile recharge of ${cur} ${A} for number 01${int(0, 2)}${int(10000000, 99999999)} done`, app: pick(w[2]), dir: "out" }];
      else if (r === 1) { const p = pick(PEOPLE); msgs = [{ text: ar ? `تم تحويل ${A} ${cur} إلى ${p} عبر ${ww}` : `You sent ${cur} ${A} to ${p} via ${ww}`, app: pick(w[2]), dir: "out" }]; }
      else if (other) msgs = [{ text: ar ? `تم شحن محفظتك بمبلغ ${A} ${cur} من حسابك في ${pick(other[2])}` : `Your wallet was topped up with ${cur} ${A} from ${pick(other[2])}`, app: pick(w[2]), dir: "in", noBank: true }];
      else { i--; continue; }
      want = null; }
    // (composed: a sender's tag in front, a reference, a date / time, a balance line — in any order after the main sentence, any separator)
    const deco = (t) => { const extra = [() => (ar ? "رقم العملية " : pick(["Ref ", "Ref: ", "Txn ID ", "ref#"])) + int(100000, 99999999), () => (ar ? "بتاريخ " : pick(["on ", "Date: ", ""])) + `${int(1, 28)}/${int(10, 12)}` + (rnd() < 0.5 ? ` ${int(0, 23)}:${String(int(0, 59)).padStart(2, "0")}` : ""),
        () => (ar ? pick(["شكرا لاستخدامك الخدمة", "لا تشارك الكود مع احد"]) : pick(["Thank you", "Do not share your PIN", "Download our app"]))].sort(() => rnd() - 0.5).slice(0, int(0, 3)).map((f) => f());
      const tag = rnd() < 0.3 ? pick(["[SMS] ", "", "Alert: ", ar ? "تنبيه: " : "Notice: "]) : "", sep = () => pick([" ", ". ", " - ", "\n", ", ", " | "]);
      return tag + [t, ...extra].reduce((a, x) => a + sep() + x); };
    msgs = msgs.map((m) => ({ ...m, text: harden(deco(m.text), rnd, { sms: true, allowCut: false, keep: new RegExp(String(amt).slice(0, 2)) }) }));
    cases.push({ id: i, kind, ar, msgs, want, ledger, amt });
  }
  return cases;
}
export function check(c) {
  try {
    if (c.kind !== "pair") { const m = c.msgs[0], mv = AC.ownMove(c.ledger, { text: m.text, app: m.app, dir: m.dir });
      if (!c.want) return mv ? [`made a transfer ${mv.from} → ${mv.to}`] : [];
      return mv && mv.from === c.want.from && mv.to === c.want.to ? [] : [`want ${c.want.from} → ${c.want.to}, got ${mv ? mv.from + " → " + mv.to : "none"}`]; }
    // both SMS through the writer → one transfer
    let L = c.ledger; for (const m of c.msgs) L = PL.appendToLedger(L, [{ type: m.dir === "in" ? "income" : "expense", amount: c.amt, currency: "EGP", note: "", date: "2026-11-26", evidence: { text: m.text, app: m.app } }], Date.parse("2026-11-26T12:00:00")).ledger;
    const tr = L.txns.filter((x) => x.type === "transfer"), spent = L.txns.filter((x) => x.type !== "transfer");
    return tr.length === 1 && !spent.length && tr[0].account === c.want.from && tr[0].toAccount === c.want.to ? [] : [`pair: ${tr.length} transfers, ${spent.length} other entries (${L.txns.map((x) => x.type + " " + (x.account || "") + (x.toAccount ? "→" + x.toAccount : "")).join(", ")})`];
  } catch (e) { return ["crash: " + e.message]; }
}
if (import.meta.url === "file://" + process.argv[1]) {
  const seed = +(process.argv[2] || 1), n = +(process.argv[3] || 10000);
  const cs = gen(seed, n); let good = 0; const fails = {};
  for (const c of cs) { const b = check(c); if (!b.length) good++; else { const k = c.kind + " " + (c.ar ? "ar" : "en") + ": " + b[0].replace(/ \(.*$/, "").replace(/b_\w+|w_\w+/g, "X"); (fails[k] = fails[k] || []).push(c.msgs.map((m) => m.text.replace(/\n/g, " | ") + " {app=" + m.app + "}").join("  ++  ") + "  → " + b[0]); } }
  const sr = shapeReport(cs.flatMap((c) => c.msgs.map((m) => m.text)));
  console.log(`own-account moves: ${good}/${cs.length} (${(good / cs.length * 100).toFixed(2)} %) · shapes ${(sr.share * 100).toFixed(1)} %`);
  for (const [k, v] of Object.entries(fails).sort((a, b) => b[1].length - a[1].length).slice(0, 12)) { console.log("  " + k + " × " + v.length); for (const e of v.slice(0, 2)) console.log("     " + e.slice(0, 280)); }
}
