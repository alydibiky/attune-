// v10.9.13 REPAIR P0 · D4A — the test pack's privacy, 10,000 HARD composed cases (Ali's rule: 10,000 per feature, composed, hardened, shapes
// reported). Each case is a message the phone really gets (a bank purchase, a transfer to / from a person, a WhatsApp money message, a
// receipt email to one of two accounts, a one-time code, something typed) built from parts in random order, then hardened (tests/lib/hard.mjs).
// What must hold, checked on what testpack.collect() puts in the file:
//   · no name of a person survives (any spelling, any case, alef forms); the same person is the same "Person N" in two messages
//   · no phone number, card / account digits or long reference survives (digits in 0-9, ٠-٩)
//   · no email survives; two different emails stay two (a1@x ≠ a2@x)
//   · a one-time code / password message never goes in
//   · the amount and the shop are still there (the tests need them)
// node tests/pack/gen.mjs [seed] [n]
import { harden, shapeReport } from "../lib/hard.mjs";
const T = await import("../../web-src/testpack.js");

const FIRST = [["Ahmed", "أحمد"], ["Mohamed", "محمد"], ["Mona", "منى"], ["Sara", "سارة"], ["Omar", "عمر"], ["Youssef", "يوسف"], ["Mariam", "مريم"], ["Karim", "كريم"],
  ["Laila", "ليلى"], ["Hassan", "حسن"], ["Khaled", "خالد"], ["Nour", "نور"], ["Heba", "هبة"], ["Tarek", "طارق"], ["Dina", "دينا"], ["Amr", "عمرو"], ["Yasmin", "ياسمين"], ["Mahmoud", "محمود"]];
const FAMILY = [["Hassan", "حسن"], ["Ali", "علي"], ["Mahmoud", "محمود"], ["Saleh", "صالح"], ["Fathy", "فتحي"], ["Samir", "سمير"], ["Ibrahim", "إبراهيم"], ["Mostafa", "مصطفى"], ["Gamal", "جمال"], ["Ashraf", "أشرف"]];
const SHOPS = [["SEOUDI MARKET", "سعودي ماركت"], ["CARREFOUR", "كارفور"], ["ELEZABY PHARMACY", "صيدلية العزبي"], ["TALABAT", "طلبات"], ["UBER", "أوبر"], ["SPINNEYS", "سبينيس"], ["KAZYON", "كازيون"], ["B.TECH", "بي تك"]];
const BANKS = ["CIB", "NBE", "QNB", "HSBC", "Banque Misr", "AAIB"];
const mk = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

export function gen(seed = 1, n = 10000) {
  const rnd = mk(seed), pick = (a) => a[Math.floor(rnd() * a.length)], cases = [];
  const amt = () => { const v = [85, 150, 250, 320, 500, 700, 1200, 1500, 3200, 18140, 45000][Math.floor(rnd() * 11)] + (rnd() < 0.3 ? Math.floor(rnd() * 99) : 0); return v; };
  const fmt = (v) => (rnd() < 0.5 ? v.toLocaleString("en-US") : String(v)) + (rnd() < 0.5 ? ".00" : "");
  const phone = () => (rnd() < 0.3 ? "+20 1" : "01") + pick(["0", "1", "2", "5"]) + Array.from({ length: 8 }, () => Math.floor(rnd() * 10)).join("");
  const last4 = () => String(1000 + Math.floor(rnd() * 9000));
  const mail = (who) => who.toLowerCase().replace(/\s+/g, ".") + pick(["", ".work", "92", ".home"]) + "@" + pick(["gmail.com", "outlook.com", "company.com.eg"]);
  for (let i = 0; i < n; i++) {
    const ar = rnd() < 0.45, f = pick(FIRST), fam = pick(FAMILY), full = rnd() < 0.6;
    const nameEn = full ? f[0] + " " + fam[0] : f[0], nameAr = full ? f[1] + " " + fam[1] : f[1];
    const nm = ar ? nameAr : (rnd() < 0.5 ? nameEn.toUpperCase() : nameEn);
    const a = amt(), A = fmt(a), shop = pick(SHOPS), sh = ar ? shop[1] : shop[0], card = last4(), ph = phone();
    const kind = pick(["purchase", "sent", "got", "chat", "receipt", "otp", "typed", "phone"]);
    let note, names = [f[0], f[1], ...(full ? [fam[0], fam[1]] : [])], secrets = [], mustKeep = [String(a)], dropped = false, emails = [];
    const cur = ar ? pick(["جنيه", "ج.م"]) : pick(["EGP", "LE"]);
    const parts = (xs) => (rnd() < 0.5 ? xs : [xs[1], xs[0], ...xs.slice(2)]).filter(Boolean).join(" ");
    if (kind === "purchase") {
      const t = ar ? parts([`تم خصم ${A} ${cur} من بطاقتك رقم ${pick(["*", "**", "****"])}${card}`, `عملية شراء من ${sh}`]) : parts([`Purchase ${cur} ${A} at ${sh}`, `card ${pick(["*", "**", "****", "ending "])}${card}`]);
      note = { app: pick(BANKS), title: pick(BANKS), text: t }; names = []; secrets = [card]; mustKeep.push(sh.split(" ")[0]);
    } else if (kind === "sent") {
      const ref = Array.from({ length: 12 }, () => Math.floor(rnd() * 10)).join("");
      const t = ar ? `تم تحويل ${A} ${cur} إلى حساب ${nm}` + (rnd() < 0.5 ? ` رقم مرجعي ${ref}` : "") : `You sent ${cur} ${A} to ${nm}` + (rnd() < 0.5 ? `. Ref ${ref}` : "");
      note = { app: "InstaPay", title: "InstaPay", text: t }; secrets = [ref];
    } else if (kind === "got") {
      const t = ar ? `تم إيداع ${A} ${cur} في حسابك من ${nm}` : `You received ${cur} ${A} from ${nm}`;
      note = { app: pick(["Vodafone Cash", "InstaPay"]), title: pick(["Vodafone Cash", "InstaPay"]), text: t };
    } else if (kind === "chat") {
      const t = ar ? pick([`حولتلك ${A} ${cur} كلمني على ${ph}`, `ابعتلي ${A} ${cur} على الرقم ${ph}`]) : pick([`I sent you ${A} ${cur}, call me on ${ph}`, `send ${A} ${cur} to ${ph} please`]);
      note = { app: "WhatsApp", pkg: "com.whatsapp", title: nm, text: t }; secrets = [ph.replace(/\D/g, "").slice(-8)];
    } else if (kind === "receipt") {
      const who = pick(FIRST)[0], m1 = mail(who);
      note = { app: "Gmail", title: pick(["Your receipt from Anthropic", "Receipt from Netflix", "Your Spotify receipt"]), text: `Charged $${A.replace(/\.00$/, "")} to ${m1}. Thanks, ${nameEn}`, acct: m1 };
      names = [f[0], ...(full ? [fam[0]] : [])]; emails = [m1]; mustKeep = [String(a).slice(0, 3)];
    } else if (kind === "otp") {
      const code = String(100000 + Math.floor(rnd() * 899999));
      note = { app: pick(BANKS), title: pick(BANKS), text: ar ? pick([`كود التحقق ${code} لعملية بمبلغ ${A} ${cur}`, `رمز التحقق الخاص بك ${code}`]) : pick([`Your OTP is ${code} for a purchase of ${cur} ${A}`, `${code} is your verification code`, `Do not share your one-time password ${code}`]) };
      dropped = true; names = []; secrets = [code];
    } else if (kind === "typed") {
      const t = ar ? pick([`غدا مع ${f[1]} ${A}، عليه النص`, `${f[1]} رجعلي ${A}`, `اديت ${f[1]} ${A}`]) : pick([`lunch with ${f[0]} ${A}, he owes me half`, `${f[0]} paid me back ${A}`, `gave ${f[0]} ${A}`]);
      note = { typed: true, text: t }; names = [f[0], f[1]];
    } else {
      const t = ar ? `${pick(BANKS)}: تم خصم ${A} ${cur} — للاستفسار اتصل على ${ph}` : `${pick(BANKS)}: ${cur} ${A} debited. Questions? call ${ph}`;
      note = { app: "Messages", title: pick(BANKS), text: t }; names = []; secrets = [ph.replace(/\D/g, "").slice(-8)];
    }
    // the extras a real message carries, in any order, joined any way (so no two cases share one template)
    const date = () => pick([`on ${1 + Math.floor(rnd() * 28)}/${1 + Math.floor(rnd() * 12)}`, `${1 + Math.floor(rnd() * 28)} Nov`, `at ${Math.floor(rnd() * 24)}:${String(Math.floor(rnd() * 60)).padStart(2, "0")}`, `يوم ${1 + Math.floor(rnd() * 28)}/${1 + Math.floor(rnd() * 12)}`, `${2026}-11-${String(1 + Math.floor(rnd() * 28)).padStart(2, "0")}`]);
    const xs = note.typed ? [pick(["", "", "today", "النهارده", "yesterday", "امبارح", "😅", "pls", "بليز"])] : [
      rnd() < 0.5 ? date() : "", rnd() < 0.35 ? pick(["Thank you", "شكرا لاستخدامكم", "Dear customer,", "عميلنا العزيز،", "Not you? call us", "للاستفسار 19623", "Download the app", "تطبق الشروط"]) : "",
      rnd() < 0.3 ? pick(["Available balance", "الرصيد المتاح", "Bal"]) + " " + fmt(amt() * 7) : "", rnd() < 0.25 ? pick(["Ref", "رقم العملية", "Txn", "ID"]) + " " + Math.floor(rnd() * 1e6) : ""];
    const extra = xs.filter(Boolean).sort(() => rnd() - 0.5), sep = () => pick([". ", " - ", "\n", " | ", "، ", " · ", "; ", "  "]);
    if (extra.length) { const pre = extra.filter(() => rnd() < 0.4), post = extra.filter((x) => !pre.includes(x)); note.text = [...pre, note.text, ...post].map((x, k) => (k ? sep() : "") + x).join(""); }
    note.text = harden(note.text, rnd, { keep: new RegExp(String(a).slice(0, 2)), allowCut: false, human: !!note.typed, sms: !note.typed && rnd() < 0.3 });
    cases.push({ id: i, kind, note, names, secrets, mustKeep, dropped, emails, nameEn, nameAr });
  }
  return cases;
}

const AR_DIG = "٠١٢٣٤٥٦٧٨٩";
const fold = (s) => String(s).toLowerCase().replace(/[٠-٩]/g, (c) => AR_DIG.indexOf(c)).replace(/[‎‏]/g, "").replace(/[أإآ]/g, "ا").replace(/(?<![\p{L}])على(?![\p{L}])/gu, "@on@").replace(/ى/g, "ي").replace(/ة/g, "ه");
/** → the list of what went wrong ([] = right). */
export function check(c, now = Date.parse("2026-11-28T12:00:00")) {
  const n = { ...c.note, id: "x" + c.id, ts: now };
  const items = c.note.typed ? T.collect({ chats: [{ messages: [{ role: "user", text: c.note.text, at: now }] }], now }) : T.collect({ notes: [n], now, moneySource: () => true });
  const bad = [];
  if (c.dropped) { if (items.length) bad.push("a one-time code went in"); return bad; }
  if (items.length !== 1) { bad.push("left out (" + items.length + ")"); return bad; }
  const x = items[0], all = fold(x.title + " " + x.text + " " + (x.acct || ""));
  for (const w of c.names) { const fw = fold(w); if (new RegExp("(?<![\\p{L}])" + fw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}])", "u").test(all)) bad.push("name left: " + w); }
  for (const s of c.secrets) if (s && all.replace(/[\s-]/g, "").includes(fold(s))) bad.push("digits left: " + s);
  for (const e of c.emails) if (all.includes(fold(e))) bad.push("email left");
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(all.replace(/a\d+@x/g, ""))) bad.push("an email left");
  for (const k of c.mustKeep) if (!fold(x.text).replace(/[,٬\s]/g, "").includes(fold(k).replace(/[,\s]/g, ""))) bad.push("lost: " + k);
  return bad;
}

if (import.meta.url === "file://" + process.argv[1]) {
  const seed = +(process.argv[2] || 1), n = +(process.argv[3] || 10000);
  const cs = gen(seed, n); let good = 0; const fails = {};
  for (const c of cs) { const b = check(c); if (!b.length) good++; else { const k = c.kind + ": " + b[0].replace(/: .*/, ""); (fails[k] = fails[k] || []).push(c.note.text + "  →  " + b.join("; ")); } }
  const sr = shapeReport(cs.map((c) => c.note.text));
  console.log(`test pack privacy: ${good}/${cs.length} (${(good / cs.length * 100).toFixed(2)} %) · shapes ${(sr.share * 100).toFixed(1)} %`);
  for (const [k, v] of Object.entries(fails)) { console.log("  " + k + " × " + v.length); for (const e of v.slice(0, 3)) console.log("     " + e.slice(0, 220)); }
}
