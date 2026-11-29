// REPAIR P1 (29 Nov) — which Money account a payment message belongs to (web-src/accounts.js) — 10,000 HARD composed cases (Ali's rule).
// Each case: a household of 2–6 accounts (named after a bank / a wallet, some with the card's digits in the name or a last4 field, EGP and
// USD), and one bank / wallet message composed from parts (who sends it, the digits written one of six ways, the amount, a merchant, the
// words in English or Egyptian Arabic, in any order), hardened like a real SMS (tests/lib/hard.mjs). What must happen:
//   digits  — the message names a card's digits that ONE account holds              → that account
//   bank    — no digits held, the bank / wallet it comes from names ONE account      → that account
//   none    — nothing names an account (a shop's receipt, a bank no account is named after, two accounts of that bank) → "" (never a guess)
//   cur     — the digits / bank of an account in another currency                     → "" (a USD card is never the EGP charge)
// node tests/accounts/gen.mjs [seed] [n]
import { harden, shapeReport } from "../lib/hard.mjs";
const AC = await import("../../web-src/accounts.js");
const mk = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
// [key, the account's name, how the bank signs its SMS (sender / app), words in a message]
const BANKS = [["cib", ["CIB", "CIB card", "CIB Visa", "بطاقة CIB"], ["CIB", "com.cib.mobile"], ["CIB", "Commercial International Bank"]],
  ["nbe", ["NBE", "البنك الأهلي", "Ahly", "الأهلي"], ["NBE", "com.ofss.nbe"], ["البنك الأهلي", "NBE", "National Bank of Egypt"]],
  ["banquemisr", ["Banque Misr", "بنك مصر"], ["BanqueMisr", "com.banquemisr.mobile"], ["بنك مصر", "Banque Misr"]],
  ["qnb", ["QNB", "QNB Al Ahli"], ["QNB", "com.qnb.mobile"], ["QNB"]], ["hsbc", ["HSBC", "HSBC Premier"], ["HSBC", "com.hsbc.mobile"], ["HSBC"]],
  ["vodafonecash", ["Vodafone Cash", "فودافون كاش", "VF Cash"], ["Vodafone Cash", "com.emeint.android.myservices"], ["Vodafone Cash", "فودافون كاش"]],
  ["instapay", ["InstaPay", "انستاباي"], ["InstaPay", "com.egyptianbanks.instapay"], ["InstaPay", "انستاباي"]],
  ["telda", ["telda", "Telda card"], ["telda", "com.telda.app"], ["telda"]], ["alexbank", ["AlexBank", "بنك الإسكندرية"], ["ALEXBANK", "com.alexbank"], ["AlexBank", "بنك الإسكندرية"]]];
const PLAIN = ["Cash", "كاش", "Wallet", "محفظة", "Savings", "Home", "البيت", "Salary"];
const SHOPS = ["CARREFOUR MAADI", "Talabat", "UBER *TRIP", "Spinneys", "كارفور", "Seoudi", "Amazon.eg", "NETFLIX.COM", "Vodafone"];
const DIGITS = [(d) => `ending with ${d}`, (d) => `ending in ${d}`, (d) => `x-${d}`, (d) => `•• ${d}`, (d) => `***${d}`, (d) => `card no. **** ${d}`];
const DIGITS_AR = [(d) => `المنتهية بـ ${d}`, (d) => `رقم ***${d}`, (d) => `المنتهي ب ${d}`, (d) => `حسابك رقم ${d}*`.replace(/(\d{4})\*$/, "***$1")];

export function gen(seed = 1, n = 10000) {
  const rnd = mk(seed), pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), cases = [];
  for (let i = 0; i < n; i++) {
    const kind = pick(["digits", "digits", "bank", "bank", "none", "cur"]), ar = rnd() < 0.4;
    // the household
    const banks = [...BANKS].sort(() => rnd() - 0.5).slice(0, int(1, 4)), accounts = [], held = new Set();
    accounts.push({ id: "p0", name: pick(PLAIN), currency: "EGP" });
    for (const [k, names] of banks) {
      const d = String(int(1000, 9999)); if (held.has(d)) continue; held.add(d);
      const how = int(0, 2), nm = pick(names);
      accounts.push({ id: "a_" + k, name: how === 1 ? `${nm} •• ${d}` : nm, currency: "EGP", ...(how === 2 ? { last4: d } : {}), _k: k, _d: how ? d : "" });
    }
    if (rnd() < 0.5) { const d = String(int(1000, 9999)); if (!held.has(d)) { held.add(d); accounts.push({ id: "usd", name: pick(["Visa USD", "Dollar card", "USD"]), currency: "USD", last4: d, _d: d }); } }
    if (accounts.length < 2) accounts.push({ id: "p1", name: pick(PLAIN.filter((x) => x !== accounts[0].name)), currency: "EGP" });
    const ledger = { currency: "EGP", accounts: accounts.map(({ _k, _d, ...a }) => a), txns: [] };
    // the message
    const amt = (int(5, 9000) + (rnd() < 0.4 ? int(0, 99) / 100 : 0)).toFixed(rnd() < 0.5 ? 2 : 0), shop = pick(SHOPS);
    let want = "", sender = "", app = "", digits = "", bankWords = "", currency = "EGP";
    const byDigits = accounts.filter((a) => a._d), byBank = accounts.filter((a) => a._k);
    if (kind === "digits" && byDigits.length) { const a = pick(byDigits.filter((x) => x.currency === "EGP").length ? byDigits.filter((x) => x.currency === "EGP") : byDigits); digits = a._d; currency = a.currency; want = a.id;
      const bk = a._k ? BANKS.find((b) => b[0] === a._k) : pick(BANKS); sender = pick(bk[2]); bankWords = rnd() < 0.5 ? pick(bk[3]) : ""; }
    else if (kind === "bank" && byBank.length) { const a = pick(byBank), bk = BANKS.find((b) => b[0] === a._k); want = a.id; sender = pick(bk[2]); bankWords = rnd() < 0.6 ? pick(bk[3]) : "";
      // (digits no account holds may be said too — they don't change the bank)
      if (rnd() < 0.4) { let d; do { d = String(int(1000, 9999)); } while (held.has(d)); digits = d; } }
    else if (kind === "cur") { const u = accounts.find((a) => a.id === "usd"); if (!u) { i--; continue; } digits = u._d; currency = "EGP"; want = ""; sender = pick(pick(BANKS)[2]); }
    else { // none: a shop's own receipt, or a bank no account is named after, or two accounts of one bank (no digits)
      const other = BANKS.filter((b) => !banks.some((x) => x[0] === b[0])), r = rnd();
      if (r < 0.4) { sender = shop; }
      else if (r < 0.75 && other.length) { const bk = pick(other); sender = pick(bk[2]); bankWords = rnd() < 0.5 ? pick(bk[3]) : ""; }
      else if (byBank.length) { const a = pick(byBank), bk = BANKS.find((b) => b[0] === a._k); ledger.accounts.push({ id: "twin", name: pick(bk[1]) + " " + pick(["savings", "2", "الادخار", "old"]), currency: "EGP" }); sender = pick(bk[2]); bankWords = pick(bk[3]); }
      else sender = shop;
      want = ""; }
    if (!sender) { i--; continue; }
    const dig = digits ? (ar ? pick(DIGITS_AR) : pick(DIGITS))(digits) : "", cur = currency === "USD" ? pick(["USD", "$", "US$"]) : ar ? pick(["جنيه", "ج.م", "EGP"]) : pick(["EGP", "LE", "EGP"]);
    const parts = ar ? [pick(["تم خصم", "خصم مبلغ", "تمت عملية شراء بمبلغ", "تم سحب"]) + ` ${amt} ${cur}`, dig ? pick(["من بطاقتك", "من حسابك", "بطاقة"]) + " " + dig : "", pick(["لدى", "من", "في"]) + " " + shop, bankWords ? pick(["- " + bankWords, bankWords + ":"]) : "", pick(["", "الرصيد المتاح " + int(100, 90000) + " جنيه", "للاستفسار 19666"])]
      : [pick(["Your card", "Your account", "Card", "A/C"]) + (dig ? " " + dig : "") + " " + pick(["was charged", "was debited", "has been used for a purchase of", "purchase of"]) + ` ${cur} ${amt}`, pick(["at", "@", "from"]) + " " + shop, bankWords ? pick(["- " + bankWords, "Thank you for banking with " + bankWords]) : "", pick(["", "Avl bal " + cur + " " + int(100, 90000), "Call 19666"])];
    const lead = bankWords && rnd() < 0.3 ? bankWords + ": " : "";
    let text = lead + parts.filter(Boolean).sort((a, b) => (a === parts[0] ? -1 : b === parts[0] ? 1 : rnd() - 0.5)).join(pick([" ", ". ", ", ", "\n"]));
    text = harden(text, rnd, { sms: true, allowCut: false, keep: digits ? new RegExp(digits) : /\S/ });
    app = rnd() < 0.5 ? sender : "";
    cases.push({ id: i, kind, ar, text, app, from: app ? "" : sender, currency, want, ledger });
  }
  return cases;
}
export function check(c) {
  let got = ""; try { got = AC.accountFor(c.ledger, { text: c.text, app: c.app, from: c.from, currency: c.currency }); } catch (e) { return ["crash: " + e.message]; }
  return got === c.want ? [] : [`want «${c.want || "none"}», got «${got || "none"}»`];
}
if (import.meta.url === "file://" + process.argv[1]) {
  const seed = +(process.argv[2] || 1), n = +(process.argv[3] || 10000);
  const cs = gen(seed, n); let good = 0; const fails = {};
  for (const c of cs) { const b = check(c); if (!b.length) good++; else { const k = c.kind + " " + (c.ar ? "ar" : "en") + ": " + b[0]; (fails[k] = fails[k] || []).push(c.text.replace(/\n/g, " | ") + "  [" + c.ledger.accounts.map((a) => a.id + "=" + a.name + (a.last4 ? "/" + a.last4 : "")).join("; ") + "] app=" + (c.app || c.from)); } }
  const sr = shapeReport(cs.map((c) => c.text));
  console.log(`accounts: ${good}/${cs.length} (${(good / cs.length * 100).toFixed(2)} %) · shapes ${(sr.share * 100).toFixed(1)} %`);
  for (const [k, v] of Object.entries(fails).sort((a, b) => b[1].length - a[1].length).slice(0, 12)) { console.log("  " + k + " × " + v.length); for (const e of v.slice(0, 2)) console.log("     " + e.slice(0, 260)); }
}
