// v9.9.17 (Ali, 11 Nov 2026: "a sample of 10000 notifications in every area that can be anything and see how the app deals with it —
// for people to pay, the app has to be expert in automation"). EXACTLY 10,000 different notifications, 27 areas: bank and wallet
// messages (Egypt, the Gulf, 30 countries in their languages), one-time codes that mention an amount, declined payments, balances,
// receipts, subscriptions, trials about to end, offers, videos / posts / news / games that talk about money, deliveries, rides,
// calls, chats (plain, asking for something, talking about money, numbers that are not money), calendar, bills, travel, security,
// the phone's own notices, health, scams, fines, points / stocks, emails. Each one says what Attune must DO with it:
//   money{amount,dir}  → in Money's list, right amount and direction      sub{service,amount} → a subscription card
//   paid{amount}       → a receipt: asked "You paid … add it?" or listed   followup / delivered / todo / callback / bill
//   ask                → money in a chat: never added, never asked (v9.9.30) quiet → nothing at all (no money, no card, no question)
//   nomoney            → whatever else happens, it must NOT become money
// and, where it is clear, what it IS (the kind Recall files it under). Seeded: every run gives the same notifications.
//     bash tests/notifs/run.sh            (summary + tests/notifs/report.md)        node tests/notifs/gen.mjs 2000   (smaller)
import fs from "fs";
import { harden, shapeReport } from "../lib/hard.mjs";
const HARD = !!process.env.HARD;
import { act, setCountry } from "./brain.mjs";
import { WORLD } from "../corpus/world-bank-messages.mjs";
const NOW = Date.parse("2026-11-10T15:00:00");   // a Tuesday
let seed = 20261112 + 7919 * +(process.env.SEED_SHIFT || 0); const rnd = () => { let t = (seed += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const TOTAL = +(process.argv[2] || 10000);
const arD = (s) => String(s).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
// an amount and the ways it is written: 1250 → "1,250.00" · "1250" · "1,250" · "1250.00"; sometimes with piastres
const money = (lo = 20, hi = 9000) => { const whole = int(lo, hi), cents = rnd() < 0.25 ? pick([0.5, 0.25, 0.75, 0.99]) : 0, v = whole + cents;
  const two = v.toFixed(2), grp = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ","), [i, f] = two.split(".");
  const s = cents ? pick([grp(i) + "." + f, i + "." + f]) : pick([grp(i) + ".00", i, grp(i), i + ".00"]);
  return { v, s, ar: arD(s).replace(".", "٫").replace(/,/g, "٬") }; };
const t4 = () => String(int(1000, 9999)), ref = () => String(int(100000, 99999999)), code = () => String(int(100000, 999999)), phone = () => "010" + int(10000000, 99999999);
const date = () => pick(["10/11", "10/11/2026", "10-Nov-2026", "10 Nov", "2026-11-10 13:05", "10/11 at 14:22"]);
const bal = () => money(1000, 90000).s;
const BANKS = ["CIB", "NBE", "BanqueMisr", "QNB", "ALEXBANK", "AAIB", "HSBC", "ADIB", "Banque du Caire", "Credit Agricole", "Faisal Bank", "Emirates NBD"];
const SHOPS = ["CARREFOUR MAADI", "SEOUDI MARKET", "AMAZON.EG", "NOON", "TALABAT", "UBER", "SPINNEYS", "IKEA", "ZARA CITY STARS", "STARBUCKS", "TOTAL ENERGIES", "EL EZABY PHARMACY", "B.TECH", "JUMIA", "KAZYON", "H&M", "HYPER ONE", "VODAFONE", "DECATHLON", "MCDONALDS"];
const SHOPS_AR = ["كارفور", "سعودي ماركت", "أمازون", "نون", "طلبات", "أوبر", "صيدلية العزبي", "فوري", "كازيون", "بي تك", "خير زمان", "التوحيد والنور"];
const PEOPLE = ["AHMED MOHAMED", "SARA ALI", "KARIM HASSAN", "NADA IBRAHIM", "OMAR KHALED", "MONA ADEL", "YOUSSEF SAMIR", "HANY FAROUK", "LAILA MAHER", "TAREK NABIL"];
const PEOPLE_AR = ["احمد محمد", "سارة علي", "كريم حسن", "ندى ابراهيم", "عمر خالد", "منى عادل", "يوسف سمير", "هاني فاروق"];
const FIRST = ["Ahmed", "Sara", "Karim", "Nada", "Omar", "Mona", "Youssef", "Hany", "Laila", "Tarek", "Mama", "Baba", "Dina", "Mostafa", "Hossam", "Salma", "John", "Maria", "Priya", "Ziad"];
const SMS = { app: "Messages", pkg: "com.google.android.apps.messaging" }, GMAIL = { app: "Gmail", pkg: "com.google.android.gm" }, WA = { app: "WhatsApp", pkg: "com.whatsapp" };
let nid = 0; const N = (src, title, text) => ({ id: "n" + (++nid), app: src.app, pkg: src.pkg, title, text, ts: NOW - int(0, 3) * 3600e3 });
const DAY3 = ["Thursday", "Friday", "Saturday", "tomorrow", "on 12 Nov", "by 14 Nov", "Sunday", "Monday"];

const G = []; const add = (name, n, maker) => G.push([name, n, maker]);
const W = { money: (m, dir, cur) => ({ t: "money", a: m.v, dir, ...(cur ? { cur } : {}) }), sub: (svc, m) => ({ t: "sub", svc, a: m.v }), paid: (m) => ({ t: "paid", a: m.v }), bill: (m) => ({ t: "bill", a: m.v }),
  is: (t) => ({ t }), quiet: { t: "quiet" }, nomoney: { t: "nomoney" }, ask: { t: "ask" } };

// ---- v10.2 (Ali: "harder and all unique, not same pattern"): bank messages COMPOSED from parts — the money line, the card, the shop or
// person, the date, the balance, the reference, a greeting, a closing — each phrased many ways, in a random order, joined many ways,
// in Arabic or English; and the same parts made into messages that are NOT money that moved (a code, declined, balance only, a limit,
// an offer, due later). 1,600 taken from the template areas above (the run stays 10,000).
const CUR_AR = (v) => pick([`${v} جنيه`, `${v} جم`, `${v} ج.م`, `جنيه ${v}`, `EGP ${v}`, `${v} EGP`]), CUR_EN = (v) => pick([`EGP ${v}`, `${v} EGP`, `LE ${v}`, `L.E ${v}`, `EGP${v}`]);
// (the written amount and the truth are the SAME number: a rounded "42,939" means 42939, not 42939.25)
const fmtV = (x) => { const k = Math.floor(rnd() * 4); return k === 0 ? [x.toFixed(2), x] : k === 1 ? [String(Math.round(x)), Math.round(x)] : k === 2 ? [x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), x] : [Math.round(x).toLocaleString("en-US"), Math.round(x)]; };
const fmt = (x) => fmtV(x)[0];
const dt = () => { const d = int(1, 28), mo = int(1, 12), h = int(0, 23), mi = int(10, 59); return pick([`${d}/${mo}/26`, `2026-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")} ${h}:${mi}`, `${d}-${mo}-2026`, `${String(d).padStart(2, "0")}/${String(mo).padStart(2, "0")}/2026 ${h}:${mi}`, `${d} Nov`]); };
const PARTS = {
  ar: { out: (a) => pick([`تم خصم مبلغ ${a}`, `تم سحب ${a}`, `عملية شراء بقيمة ${a}`, `تم تنفيذ تحويل لحظي بمبلغ ${a}`, `تم دفع ${a}`, `تمت عملية شراء بمبلغ ${a}`, `خصم ${a}`, `تم تحويل ${a}`]),
    in: (a) => pick([`تم إيداع مبلغ ${a}`, `تم ايداع ${a}`, `تم استلام تحويل بمبلغ ${a}`, `وصلك تحويل ${a}`, `تم اضافة ${a}`, `حوالة واردة بمبلغ ${a}`]),
    card: () => pick([`من بطاقتك المنتهية بـ ${t4()}`, `ببطاقة رقم **${t4()}`, `من حسابك رقم ****${t4()}`, `بطاقة الخصم المباشر ${t4()}*`, `من حسابك المنتهي بـ ********${t4()}`]),
    cardIn: () => pick([`في حسابك رقم ****${t4()}`, `لحسابك المنتهي بـ ${t4()}`, `على بطاقتك ${t4()}`]),
    shop: () => pick([`عند ${pick(SHOPS)}`, `لدى ${pick(SHOPS_AR)}`, `في ${pick(SHOPS)}`, `لصالح ${pick(SHOPS_AR)}`]), from: () => pick([`من ${pick(PEOPLE_AR)}`, `من ${pick(PEOPLE)}`]),
    date: () => pick([`بتاريخ ${dt()}`, `في ${dt()}`, `يوم ${dt()}`]), bal: (b) => pick([`الرصيد المتاح ${b}`, `رصيدك الحالي ${b}`, `الرصيد ${b}`]), ref: () => pick([`رقم مرجعي ${ref()}`, `رقم العملية ${ref()}`]),
    hi: () => pick(["عميلنا العزيز،", "عزيزي العميل", "يرجى العلم انه", ""]), bye: () => pick(["للاستفسار 19666", "لو لم تقم بهذه العملية اتصل بـ 19666", "شكرا لاستخدامك خدماتنا", ""]) },
  en: { out: (a) => pick([`${a} was debited`, `Purchase of ${a}`, `You spent ${a}`, `${a} has been charged`, `Transfer of ${a} sent`, `POS transaction of ${a}`, `${a} withdrawn`, `Payment of ${a} done`]),
    in: (a) => pick([`${a} was credited`, `You received ${a}`, `Incoming transfer of ${a}`, `${a} deposited`, `Salary of ${a} credited`]),
    card: () => pick([`on card ending ${t4()}`, `from a/c ****${t4()}`, `with your card x${t4()}`, `from account ending ${t4()}`]), cardIn: () => pick([`to a/c ****${t4()}`, `to your account ending ${t4()}`]),
    shop: () => pick([`at ${pick(SHOPS)}`, `to ${pick(SHOPS)}`]), from: () => `from ${pick(PEOPLE)}`,
    date: () => pick([`on ${dt()}`, `${dt()}`]), bal: (b) => pick([`Avl bal ${b}`, `Available balance ${b}`, `Bal: ${b}`]), ref: () => pick([`Ref ${ref()}`, `Txn ID ${ref()}`]),
    hi: () => pick(["Dear customer,", "Dear Client", ""]), bye: () => pick(["Not you? Call 19666", "Thank you for banking with us", ""]) } };
const SEP = () => pick([" ", " ", ", ", "، ", " - ", "; ", "\n", ". "]);
add("bank_composed", 1600, () => {
  const L = rnd() < 0.55 ? "ar" : "en", P0 = PARTS[L], C = L === "ar" ? CUR_AR : CUR_EN, b = pick(BANKS);
  const v0 = int(5, 90000) + (rnd() < 0.4 ? pick([0.5, 0.25, 0.75, 0.99]) : 0), [vs, v] = fmtV(v0), a = C(vs), bal = C(fmt(v0 * (2 + rnd() * 40) + int(100, 9999)));
  const kind = pick(["out", "out", "out", "in", "in", "code", "declined", "balance", "limit", "offer", "due"]);
  const mid = []; let want;
  if (kind === "out" || kind === "in") {
    mid.push(kind === "out" ? P0.card() : P0.cardIn()); if (rnd() < 0.8) mid.push(kind === "out" ? P0.shop() : P0.from()); if (rnd() < 0.7) mid.push(P0.date()); if (rnd() < 0.5) mid.push(P0.ref());
    const body = [P0[kind](a), ...mid.sort(() => rnd() - 0.5)]; if (rnd() < 0.5) body.push(P0.bal(bal)); want = W.money({ v }, kind === "out" ? "out" : "in");
    return [N(SMS, b, [P0.hi(), ...body, P0.bye()].filter(Boolean).join(SEP())), want, "bank"]; }
  const t = L === "ar" ? { code: `رمز التحقق ${code()} لعملية شراء بمبلغ ${a} ${P0.shop()}. لا تشاركه مع أحد`, declined: `تم رفض عملية شراء بمبلغ ${a} ${P0.shop()} ${P0.card()}`, balance: `${P0.bal(bal)} ${P0.date()}`,
      limit: `تم زيادة الحد الائتماني لبطاقتك الى ${bal}`, offer: `استمتع بخصم ${int(5, 40)}% عند الدفع ببطاقتك ${P0.shop()} بحد أقصى ${a}`, due: `قسط بمبلغ ${a} مستحق ${P0.date()} ${P0.card()}` }
    : { code: `${code()} is your OTP for a purchase of ${a} ${P0.shop()}. Do not share it`, declined: `Your transaction of ${a} ${P0.shop()} was declined ${P0.card()}`, balance: `${P0.bal(bal)} ${P0.date()}`,
      limit: `Your credit limit has been increased to ${bal}`, offer: `Get ${int(5, 40)}% cashback ${P0.shop()} up to ${a} when you pay with your card`, due: `Your instalment of ${a} is due ${P0.date()} ${P0.card()}` };
  return [N(SMS, b, [P0.hi(), t[kind], P0.bye()].filter(Boolean).join(SEP())), W.nomoney, ""]; });

// ---- 1–2 Egypt: banks, InstaPay, wallets ------------------------------------------------------------------------------------------
// v10.2 Ali's own CIB messages (17 Nov 2026, his phone): their exact shapes — instant transfer, debit card with the balance after it,
// and CIB's own offer with a cib.eg link (not a payment, not a scam). 200 taken from bank_eg_out so the run stays 10,000.
add("bank_cib_real", 200, () => { const m = money(), v = m.v.toFixed(2), d = new Date(Date.UTC(2026, int(0, 11), int(1, 28), int(0, 23), int(0, 59))), iso = d.toISOString().slice(0, 16).replace("T", " "),
    dmy = String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") + "/" + String(d.getUTCFullYear()).slice(2) + " " + iso.slice(11), hex = Math.floor(rnd() * 0xffffffff).toString(16).padStart(8, "0");
  const k = rnd();
  if (k < 0.45) return [N(SMS, "CIB", `يرجى العلم انه تم تنفيذ تحويل لحظي بمبلغ ${v} جم من حسابك المنتهي بـ ********${t4()} برقم مرجعي ${hex} بتاريخ ${iso} للمزيد، برجاء الاتصال بـ 19666`), W.money(m, "out"), "bank"];
  if (k < 0.85) return [N(SMS, "CIB", `تم خصم مبلغ EGP ${v}  من بطاقة الخصم المباشر المنتهية بـ **${t4()} عند ${pick(SHOPS).toUpperCase()} في ${dmy} ، الرصيد المتاح EGP ${(int(1000, 2000000) + 0.4).toFixed(2)}`), W.money(m, "out"), "bank"];
  return [N(SMS, "CIB", `استمتع ببطاقة CIB ${pick(["Platinum", "Gold", "World Elite"])} الائتمانية والتي تتيح لك ${pick(["٦", "٥", "١٠"])}٪ من قيمة مشترياتك في صورة نقاط SHARE لدى وجهات ماجد الفطيم، بحد أقصى ${pick(["٣،٠٠٠", "٢،٠٠٠", "٥،٠٠٠"])} جم شهريًا. لمعرفة المزيد، اضغط هنا: https://cib.eg/${hex.slice(0, 4)} أو تواصل مع مدير علاقات CIB Wealth الخاص بك. لا تشارك بياناتك البنكية مع أي شخص. تُطبق الشروط والأحكام. ${int(1, 99999)}`), W.nomoney, ""]; });
add("bank_eg_out", 250, () => { const m = money(), b = pick(BANKS), s = pick(SHOPS), sa = pick(SHOPS_AR), ar = rnd() < 0.5 ? m.s : m.ar;
  const [src, title, text] = pick([[SMS, b, `Your debit card ending ${t4()} was charged EGP ${m.s} at ${s} on ${date()}. Available balance EGP ${bal()}`], [SMS, b, `Your account was debited with EGP ${m.s} at ${s} on ${date()}`],
    [{ app: b, pkg: "com." + b.toLowerCase().replace(/\W/g, "") + ".mobile" }, b, `Purchase of EGP ${m.s} approved on card ${t4()} at ${s}`], [SMS, b, `EGP ${m.s} was withdrawn from ATM using card ending ${t4()} on ${date()}. Avl bal EGP ${bal()}`],
    [SMS, b, `Dear customer, a POS transaction of EGP ${m.s} at ${s} was made with your card **${t4()}`], [{ app: "InstaPay", pkg: "com.egyptianbanks.instapay" }, "InstaPay", `You transferred EGP ${m.s} to ${pick(PEOPLE)} via InstaPay. Ref ${ref()}`],
    [SMS, b, `Your credit card ${t4()} has been charged EGP ${m.s} at ${s}. Available limit EGP ${bal()}`], [SMS, b, `Online purchase EGP ${m.s} at ${s} with card ending ${t4()}. Not you? Call 19666`], [SMS, b, `Transaction alert: EGP ${m.s} spent at ${s} on your card x${t4()}`],
    [SMS, "IPN", `IPN transfer of EGP ${m.s} sent to ${phone()} successfully. Ref ${ref()}`], [SMS, b, `تم خصم مبلغ ${ar} جنيه من حسابكم رقم ****${t4()} عملية شراء من ${sa} بتاريخ ${date()} الرصيد المتاح ${bal()} جنيه`], [SMS, b, `تم خصم ${ar} جم من بطاقتك المنتهية ب ${t4()} لدى ${s}`],
    [SMS, b, `تم سحب مبلغ ${ar} جنيه من ماكينة الصراف الآلي ببطاقتك رقم ${t4()}`], [SMS, b, `عملية شراء بمبلغ ${ar} جنيه ببطاقة رقم ${t4()} من ${sa} يوم ${date()}`], [{ app: "Vodafone Cash", pkg: "com.vodafone.vfcash" }, "Vodafone Cash", `تم تحويل ${ar} جنيه إلى ${phone()}`],
    [{ app: "InstaPay", pkg: "com.egyptianbanks.instapay" }, "InstaPay", `تم تحويل مبلغ ${ar} جنيه الى ${pick(PEOPLE_AR)} بنجاح عن طريق انستاباي`], [SMS, "VF-Cash", `تم دفع ${ar} جنيه ل${sa} من محفظتك. رصيدك الحالي ${bal()} جنيه`], [SMS, b, `تم خصم مبلغ ${ar} ج.م من حسابك مقابل ${sa}`],
    [SMS, b, `Your card ending ${t4()} was used for EGP ${m.s} at ${s} on ${date()}`], [SMS, "Orange Cash", `تم دفع فاتورة بمبلغ ${ar} جنيه من محفظة اورنچ كاش. رقم العملية ${ref()}`]]);
  return [N(src, title, text), W.money(m, "out"), /فاتورة/.test(text) ? "" : "bank"]; });   // a paid bill may be filed as a bill
add("bank_eg_in", 250, () => { const m = money(100, 60000), b = pick(BANKS), s = pick(SHOPS), ar = rnd() < 0.5 ? m.s : m.ar;
  const [src, title, text] = pick([[{ app: "InstaPay", pkg: "com.egyptianbanks.instapay" }, "InstaPay", `You received EGP ${m.s} from ${pick(PEOPLE)} via InstaPay`], [SMS, b, `Your account ****${t4()} was credited with EGP ${m.s} on ${date()}. Available balance EGP ${bal()}`],
    [SMS, b, `Salary of EGP ${m.s} has been credited to your account`], [SMS, b, `EGP ${m.s} has been deposited into your account ${t4()}`], [SMS, b, `Refund of EGP ${m.s} from ${s} has been credited to your card ${t4()}`], [SMS, b, `تم إيداع مبلغ ${ar} جنيه في حسابكم رقم ****${t4()}`],
    [SMS, "VF-Cash", `تم استلام مبلغ ${ar} جنيه من رقم ${phone()} رصيدك الحالي ${bal()} جنيه`], [{ app: "InstaPay", pkg: "com.egyptianbanks.instapay" }, "InstaPay", `استلمت ${ar} جنيه من ${pick(PEOPLE_AR)} على انستاباي`], [SMS, b, `تم تحويل راتبك بمبلغ ${ar} جنيه الى حسابك`],
    [SMS, b, `تم اضافة مبلغ ${ar} جنيه لحسابك من ${pick(PEOPLE_AR)}`], [{ app: "Vodafone Cash", pkg: "com.vodafone.vfcash" }, "Vodafone Cash", `وصلك ${ar} جنيه من ${phone()} على فودافون كاش`], [SMS, b, `تم رد مبلغ ${ar} جنيه الى بطاقتك من ${s}`],
    [SMS, b, `Incoming transfer: EGP ${m.s} from ${pick(PEOPLE)}. Ref ${ref()}`], [SMS, b, `A cash deposit of EGP ${m.s} was made to your account ending ${t4()}`]]);
  return [N(src, title, text), W.money(m, "in"), "bank"]; });
// ---- 3 the Gulf -----------------------------------------------------------------------------------------------------------------------
add("bank_gulf", 250, () => { const m = money(5, 4000), [cc, cur, curAr, banks] = pick([["sa", "SAR", "ر.س", ["AlRajhiBank", "SNB-AlAhli", "RiyadBank", "SABB", "Alinma"]], ["ae", "AED", "درهم", ["EmiratesNBD", "ADCB", "FAB", "Mashreq", "DIB"]], ["qa", "QAR", "ر.ق", ["QNB", "CBQ", "Doha Bank"]], ["sa", "SAR", "ريال", ["AlRajhiBank", "BankAlbilad"]]]);
  const b = pick(banks), s = pick(["PANDA", "NOON.COM", "JARIR", "STARBUCKS RIYADH", "CARREFOUR MOE", "TALABAT", "ENOC", "LULU HYPERMARKET", "AMAZON.SA", "DANUBE", "ALDREES", "EXTRA"]);
  const [text, dir] = pick([[`شراء عبر نقاط البيع\nبطاقة: ${t4()}*; مدى\nمبلغ: ${cur} ${m.s}\nلدى: ${s}\nفي: 2026-11-10 13:05`, "out"], [`شراء إنترنت\nبطاقة *${t4()} فيزا\nمبلغ ${m.s} ${curAr}\nلدى ${s}\nفي 10/11/26 21:40\nرصيد ${bal()} ${curAr}`, "out"],
    [`حوالة واردة محلية\nمبلغ: ${cur} ${m.s}\nإلى: ${t4()}*\nمن: ${pick(PEOPLE_AR)}\nفي: 2026-11-01 09:00`, "in"], [`POS Purchase\nCard: *${t4()}\nAmount: ${cur} ${m.s}\nAt: ${s}\nOn: 2026-11-10 08:15`, "out"], [`Purchase of ${cur} ${m.s} with Debit Card ending ${t4()} at ${s}. Avl Bal is ${cur} ${bal()}`, "out"],
    [`Your salary of ${cur} ${m.s} has been credited to your account XXX${t4()} on 28/10/2026. Available balance ${cur} ${bal()}`, "in"], [`${cur} ${m.s} has been debited from your card ending ${t4()} at ${s} on 10-Nov-2026. Available limit ${cur} ${bal()}`, "out"],
    [`تم خصم مبلغ ${m.s} ${curAr} من بطاقتك المنتهية بـ ${t4()} لدى ${s}. الرصيد المتاح ${bal()} ${curAr}`, "out"], [`تم إيداع مبلغ ${m.s} ${curAr} في حسابك رقم ****${t4()} راتب شهر أكتوبر`, "in"], [`حوالة صادرة\nمبلغ: ${cur} ${m.s}\nمن: ${t4()}*\nإلى: ${pick(PEOPLE_AR)}\nفي: 2026-11-10 10:00`, "out"],
    [`سحب صراف آلي\nبطاقة: ${t4()}*\nمبلغ: ${cur} ${m.s}\nفي: 2026-11-10 18:20`, "out"], [`ATM withdrawal of ${cur} ${m.s} from card ending ${t4()}. Available balance ${cur} ${bal()}`, "out"], [`You have received ${cur} ${m.s} from ${pick(PEOPLE)}. Ref ${ref()}`, "in"]]);
  return [N(SMS, b, text), W.money(m, dir, cur), "bank", cc]; });
// ---- 4 thirty countries, their languages: the world corpus with new amounts (the READER must not depend on one number) -------------
function reAmount(text, amt) {   // find the amount as written, write another one the same way
  for (const m of text.matchAll(/\d[\d.,٬'  ]*\d|\d/g)) { const tok = m[0].trim();
    const dec = /^(.*?)([.,])(\d{1,3})$/.exec(tok); let intPart = tok, sep = "", frac = "";
    if (dec && Math.abs(parseFloat(dec[1].replace(/\D/g, "") + "." + dec[3]) - amt) < 0.0005 && !(dec[3].length === 3 && Math.abs(parseFloat(tok.replace(/\D/g, "")) - amt) < 0.0005)) { intPart = dec[1]; sep = dec[2]; frac = dec[3]; }
    else if (Math.abs(parseFloat(tok.replace(/\D/g, "")) - amt) > 0.0005) continue;
    const th = (/\D/.exec(intPart) || [""])[0], whole = int(11, intPart.replace(/\D/g, "").length >= 5 ? 90000 : 4800), fr = frac ? (frac.length === 3 ? pick(["000", "500", "250"]) : pick(["00", "00", "50", "99"])) : "";
    const useTh = th || (frac && sep === "," ? " " : frac ? "," : ""), wholeS = whole >= 1000 && (th || rnd() < 0.5) && useTh ? String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, useTh) : String(whole);
    return { text: text.slice(0, m.index) + wholeS + (frac ? sep + fr : "") + text.slice(m.index + m[0].length).replace(/^/, m[0].endsWith(" ") ? " " : ""), v: whole + (fr ? +("0." + fr) : 0) }; }
  return null; }
add("bank_world", 400, () => { const [cc, app, title, text, dir, amt, cur] = pick(WORLD), r = reAmount(text, amt); if (!r) return null;
  return [N({ app, pkg: app }, title, r.text), { t: "money", a: r.v, dir, cur }, "", cc]; });
// ---- 5 from a bank, but NOT a payment ---------------------------------------------------------------------------------------------
add("bank_not_money", 300, () => { const m = money(), b = pick(BANKS), s = pick(SHOPS), big = money(20000, 300000);
  const [text, kind] = pick([[`Your OTP is ${code()}. Do not share it with anyone`, ""], [`${code()} is your verification code for ${b} online purchase of EGP ${m.s} at ${s}`, ""], [`رمز التحقق ${code()} لعملية شراء بمبلغ ${m.s} جنيه من ${s}. لا تشاركه مع احد`, ""],
    [`Use code ${code()} to confirm your transfer of EGP ${m.s} to ${pick(PEOPLE)}`, ""], [`Your available balance is EGP ${bal()} as of ${date()}`, ""], [`رصيدك الحالي ${bal()} جنيه`, ""], [`Your transaction of EGP ${m.s} at ${s} was declined due to insufficient funds`, ""],
    [`Transaction declined: EGP ${m.s} at ${s}. Card ${t4()}`, ""], [`تم رفض عملية شراء بمبلغ ${m.s} جنيه من ${s} لعدم كفاية الرصيد`, ""], [`Your transfer of EGP ${m.s} to ${pick(PEOPLE)} failed. No amount was deducted`, ""], [`فشلت عملية تحويل ${m.s} جنيه. لم يتم خصم أي مبلغ`, ""],
    [`Payment of EGP ${m.s} at ${s} was unsuccessful. Please try again`, ""], [`Your card ending ${t4()} has been temporarily blocked. Call 19666`, ""], [`Your statement for October is ready. Total due EGP ${m.s}`, ""], [`Your credit limit has been increased to EGP ${big.s}`, ""],
    [`تم زيادة الحد الائتماني لبطاقتك الى ${big.s} جنيه`, ""], [`Your credit card payment of EGP ${m.s} is due on 25 Nov. Minimum due EGP ${money(50, 400).s}`, ""], [`EGP ${m.s} will be debited from your account on 1 Dec for your loan installment`, ""],
    [`سيتم خصم قسط القرض بمبلغ ${m.s} جنيه يوم 1 ديسمبر`, ""], [`Get 20% cashback up to EGP ${m.s} when you pay with your ${b} card at ${s}`, "promo"], [`اطلب قرض شخصي حتى ${big.s} جنيه بدون ضامن من ${b}`, ""], [`${pick(PEOPLE)} requested EGP ${m.s} from you via InstaPay`, ""],
    [`You logged in to ${b} mobile banking on ${date()}`, ""], [`كلمة المرور لمرة واحدة ${code()} صالحة لمدة 3 دقائق`, ""], [`Your one-time passcode is ${code()} for a payment of EGP ${m.s}`, ""], [`A hold of EGP ${m.s} at ${s} was released back to your card`, ""],
    [`Reminder: your loan installment of EGP ${m.s} is due in 3 days`, ""], [`Your certificate of deposit of EGP ${big.s} matures on 1 Jan 2027`, ""], [`Dear customer, your ${b} card ${t4()} expires next month. A new card is on its way`, ""], [`تم ايقاف العملية بمبلغ ${m.s} جنيه لدى ${s} لتجاوز الحد اليومي`, ""]]);
  return [N(SMS, b, text), W.nomoney, kind]; });
// ---- 6 receipts: you were charged --------------------------------------------------------------------------------------------------
add("receipts", 500, () => { const m = money(15, 6000), r = pick(["Koshary Abou Tarek", "Zooba", "Buffalo Burger", "KFC", "Pizza Hut", "Kazouza", "Bazooka"]), h = pick(["Steigenberger Cairo", "Hilton Hurghada", "Rixos Sharm", "Four Seasons Alexandria"]);
  const [src, title, text] = pick([[GMAIL, "Uber Receipts", `Your ${pick(["Thursday evening", "Monday morning", "Saturday night"])} trip with Uber. Total EGP ${m.s}. Thanks for riding — you were charged on Visa ${t4()}`], [GMAIL, "Careem", `Thanks for riding with Careem. You paid EGP ${m.s} with your card ending ${t4()}`],
    [GMAIL, "talabat", `Thanks for your order from ${r}. Total paid: EGP ${m.s}. Order no. ${ref()}`], [GMAIL, "Amazon.eg", `Thank you for your order. Your payment was successful — you were charged EGP ${m.s}. Order number: ${ref()}`], [GMAIL, "noon", `Order confirmed! We've received your payment of EGP ${m.s}. Order no. N${ref()}`],
    [GMAIL, "فوري", `تم الدفع بنجاح. فاتورة ${pick(["الكهرباء", "المياه", "الغاز", "الانترنت"])} ${m.s} جنيه. رقم العملية ${ref()}`], [GMAIL, "Vodafone", `تم سداد فاتورة موبايلك بمبلغ ${m.s} جنيه بنجاح`], [GMAIL, "Booking.com", `Payment received: EGP ${m.s} for your stay at ${h}. Confirmation ${ref()}`],
    [GMAIL, "EGYPTAIR", `Your payment of EGP ${m.s} was successful. E-ticket ${ref()} is attached`], [GMAIL, "Jumia", `Payment confirmed: you paid EGP ${m.s} for order ${ref()}`], [GMAIL, "Steam", `Thank you for your purchase! You paid $${m.s} for ${pick(["Elden Ring", "FC 26", "Hades II"])}`],
    [{ app: "inDrive", pkg: "sinet.startup.inDriver" }, "inDrive", `Trip finished. You paid EGP ${m.s} in cash`], [GMAIL, "IKEA Egypt", `Receipt: your payment of EGP ${m.s} was successful. Order ${ref()}`], [GMAIL, "Vezeeta", `Booking paid: you were charged EGP ${m.s} for your visit to Dr ${pick(FIRST)}`],
    [GMAIL, "WE", `تم دفع فاتورة الانترنت الارضي بمبلغ ${m.s} جنيه بنجاح. شكرا لك`], [GMAIL, "elmenus", `Your order from ${r} is confirmed. Paid online: EGP ${m.s}`], [GMAIL, "Breadfast", `Receipt for order ${ref()}: total charged EGP ${m.s} to card ${t4()}`]]);
  return [N(src, title, text), W.paid(m), ""]; });
// ---- 7 subscriptions that were charged (REPAIR P1: one name per service, services.js — iCloud+ is «iCloud+», Microsoft 365 «Microsoft 365») ----------------------------------------------------------------------------------------------
const SUBS = [["Netflix", "Netflix", "Netflix"], ["Spotify", "Spotify Premium", "Spotify"], ["Google Play", "Google One (100 GB)", "Google Gemini"], ["Apple", "iCloud+ 50 GB", "iCloud+"], ["OpenAI", "ChatGPT Plus", "ChatGPT"], ["Anghami", "Anghami Plus", "Anghami"], ["Shahid", "Shahid VIP", "Shahid"],
  ["YouTube", "YouTube Premium", "YouTube Premium"], ["Disney+", "Disney+", "Disney+"], ["Microsoft", "Microsoft 365 Personal", "Microsoft 365"], ["Adobe", "Adobe Creative Cloud", "Adobe"], ["Canva", "Canva Pro", "Canva"], ["Duolingo", "Super Duolingo", "Duolingo"], ["Amazon", "Amazon Prime", "Amazon Prime"],
  ["PlayStation", "PlayStation Plus", "PlayStation Plus"], ["Notion", "Notion Plus", "Notion"], ["Anthropic", "Claude Pro", "Claude"], ["OSN", "OSN+", "OSN+"]];
add("subscriptions", 400, () => { const m = money(30, 1500), [from, plan, svc] = pick(SUBS), cur = pick(["EGP", "EGP", "EGP", "$"]), amt = cur === "$" ? "$" + m.s : "EGP " + m.s;
  const text = pick([`Your ${plan} subscription has been renewed. Amount charged: ${amt}`, `Receipt: ${plan} ${amt} — payment successful`, `Your payment of ${amt} for ${plan} was successful. Your membership continues.`, `إيصال: تم تجديد اشتراكك في ${plan} ${m.s} جنيه`,
    `Your receipt from ${from}. ${plan} — ${amt}. Billed to Visa •• ${t4()}`, `Thanks for your payment. ${plan} — ${amt} was charged to your card`, `Your ${from} Order Receipt from 7 Nov 2026\nYour subscription continues and you've been charged.\n${plan}\n${amt}/month`, `We charged ${amt} for your ${plan} membership. Invoice #${ref()}`,
    `تم خصم ${m.s} جنيه قيمة تجديد اشتراك ${plan}`, `${plan}: payment of ${amt} received. Next billing date 10 Dec`]);
  return [N(GMAIL, from, text), W.sub(svc, m), ""]; });
// ---- 8 a subscription that will be charged / a trial ending / a payment that failed — NOT money yet --------------------------------
add("sub_future", 300, () => { const m = money(30, 1500), [from, plan] = pick(SUBS), d = pick(["15 Nov", "20 Nov", "1 Dec", "12 Dec"]);
  const text = pick([`Your ${plan} free trial ends in 3 days. You'll be charged EGP ${m.s} on ${d}`, `Your ${plan} subscription will renew on ${d} for EGP ${m.s}`, `Heads up: ${plan} is changing its price to EGP ${m.s}/month from next month`, `We couldn't process your payment of EGP ${m.s} for ${plan}. Update your payment method`,
    `فشل تجديد اشتراكك في ${plan}. من فضلك حدث طريقة الدفع`, `سيتم تجديد اشتراكك في ${plan} يوم ${d.replace("Nov", "نوفمبر").replace("Dec", "ديسمبر")} بمبلغ ${m.s} جنيه`, `Your ${plan} payment was declined. EGP ${m.s} was not charged`, `Reminder: ${plan} renews on ${d}. You will be billed EGP ${m.s}`,
    `Your ${plan} trial period ends tomorrow — cancel anytime before you are charged EGP ${m.s}`, `Your ${plan} plan was cancelled. You won't be charged again`, `Come back to ${plan}: your membership ended. Plans from EGP ${m.s}/month`, `Upcoming charge: EGP ${m.s} for ${plan} on ${d}`]);
  return [N(GMAIL, from, text), W.nomoney, ""]; });
// ---- 9 offers --------------------------------------------------------------------------------------------------------------------
const AD_APPS = [["Uber", "com.ubercab"], ["talabat", "com.talabat"], ["noon", "com.noon.buyerapp"], ["Amazon", "com.amazon.mShop.android.shopping"], ["Jumia", "com.jumia.android"], ["Careem", "com.careem.acma"], ["Breadfast", "com.breadfast"], ["Vodafone", "com.emeint.android.myservices"], ["Orange", "com.orange.mobinilandme"],
  ["e&", "com.etisalat.flous"], ["InstaShop", "com.instashop"], ["SHEIN", "com.zzkko"], ["Temu", "com.einnovation.temu"], ["Booking.com", "com.booking"], ["Swvl", "mobi.swvl.android"], ["elmenus", "com.elmenus.app"], ["Mrsool", "com.mrsool"], ["valU", "com.valu.app"], ["AliExpress", "com.alibaba.aliexpresshd"], ["IKEA", "com.ingka.ikea.app"],
  ["Carrefour", "com.aswat.carrefouruae"], ["B.TECH", "com.btech.app"], ["Namshi", "com.namshi.android"], ["Trendyol", "trendyol.com"], ["Lazada", "com.lazada.android"], ["Zomato", "com.application.zomato"], ["Glovo", "com.glovo"]];
add("ads", 400, () => { const m = money(10, 9000), m2 = money(10, 9000), [app, pkg] = pick(AD_APPS), p = pick([10, 15, 20, 25, 30, 40, 50, 60, 70]), thing = pick(["burgers", "phones", "sneakers", "groceries", "your next ride", "air fryers", "perfumes", "laptops", "pizza", "school supplies"]);
  const viaSms = rnd() < 0.2, viaMail = !viaSms && rnd() < 0.15, src = viaSms ? SMS : viaMail ? GMAIL : { app, pkg };
  const text = pick([`${p}% off on ${thing} today only — up to EGP ${m.s}`, `Flash sale: ${thing} from EGP ${m.s} only!`, `Get EGP ${m.s} off your next order with code ${pick(["SAVE", "HELLO", "WKND", "NEW"])}${int(10, 99)}`, `Free delivery on orders above EGP ${m.s} — order now`, `Invite a friend and get EGP ${m.s} off when they order. Terms apply.`,
    `For EGP ${m.s} only instead of EGP ${m2.s}: ${thing} — treat yourself`, `Yellow Friday is here: up to ${p}% off on ${thing}. Prices from EGP ${m.s}`, `Your cart misses you! Extra ${p}% off — items from $${m.s}`, `Shop now, pay later: 0% interest for 6 months on orders above EGP ${m.s}`, `Buy 1 get 1 free on ${thing} — EGP ${m.s}`,
    `عرض خاص: ${p}٪ خصم على ${pick(["الباقات", "الموبايلات", "العطور", "الاحذية"])} بـ ${m.s} جنيه بس`, `اشترك في باقة فليكس ${int(50, 500)} واحصل على ضعف الدقايق بـ ${m.s} جنيه`, `توصيل مجاني لأول ${int(2, 5)} طلبات! اطلب دلوقتي`, `عروض الجمعة البيضاء: خصومات حتى ${p}٪ والاسعار تبدأ من ${m.s} جنيه`,
    `اربح ${m.s} جنيه لما تدعو صحابك! الحق العرض`, `Recharge EGP ${m.s} and get EGP ${m2.s} bonus! Offer valid till Friday`, `Last chance: ${thing} at EGP ${m.s}, ends tonight`, `Deal of the Day: save EGP ${m.s} on ${thing} — limited time`, `Enjoy ${p}% cashback on ${thing} until 30 Nov. Max EGP ${m.s}`,
    `Offre spéciale: -${p}% sur ${thing}, à partir de ${m.s} €`, `¡Oferta! ${p}% de descuento en ${thing} desde ${m.s} €`, `Kampanya: ${thing} ${p}% indirim, ${m.s} TL'den başlayan fiyatlarla`, `Promo spesial: diskon ${p}% untuk ${thing}, mulai Rp ${int(10, 900)}.000`, `Angebot: ${p}% Rabatt auf ${thing} – ab ${m.s} €`,
    `Price drop: ${thing} on your wishlist now EGP ${m.s} (was EGP ${m2.s})`, `New: installments starting EGP ${m.s}/month on ${thing}. Visit our app`, `🔥 ${thing} — ${p}% OFF + extra EGP ${m.s} with your card`, `Weekend treat: ${p}% off your next 3 orders, max EGP ${m.s} each`]);
  return [N(src, app, text), W.quiet, src === GMAIL ? "" : "promo"]; });
// ---- 10 videos / posts / news / games that talk about money ------------------------------------------------------------------------
add("media", 350, () => { const m = money(100, 900000), who = pick(["MrBeast", "Mo Vlogs", "Elzero Web School", "Ahmed Abouzaid", "Marques Brownlee", "Droos Online", "The Money Guy", "CNBC Arabia", "Supercar Blondie", "Khaled Elgendy"]);
  const [src, title, text, want] = pick([[{ app: "YouTube", pkg: "com.google.android.youtube" }, who, `I spent $${m.s} on this and regret it`], [{ app: "YouTube", pkg: "com.google.android.youtube" }, who, `How I made EGP ${m.s} in one month`], [{ app: "TikTok", pkg: "com.zhiliaoapp.musically" }, "TikTok", `@${who.toLowerCase().replace(/\W/g, "")} posted: I paid EGP ${m.s} for this phone 😱`],
    [{ app: "Facebook", pkg: "com.facebook.katana" }, "Facebook", `${pick(FIRST)} shared a post: The new Corolla price is EGP ${m.s}`], [{ app: "X", pkg: "com.twitter.android" }, who, `Tesla stock up $${m.s} today`], [{ app: "Youm7", pkg: "com.youm7.android" }, "اليوم السابع", `سعر الدولار اليوم ${money(45, 55).s} جنيه في البنك الأهلي`],
    [{ app: "Google News", pkg: "com.google.android.apps.magazines" }, "Reuters", `Egypt raises fuel prices: 92-octane now EGP ${money(15, 25).s} a litre`], [{ app: "Reddit", pkg: "com.reddit.frontpage" }, "r/Egypt", `Is EGP ${m.s} a good salary in Cairo?`], [{ app: "PUBG MOBILE", pkg: "com.tencent.ig" }, "PUBG MOBILE", `Royale Pass is here — get it for $${money(1, 30).s}`],
    [{ app: "LinkedIn", pkg: "com.linkedin.android" }, "LinkedIn", `Jobs for you: ${pick(["Accountant", "Site engineer", "Designer", "Data analyst"])} — EGP ${m.s} a month`], [{ app: "Spotify", pkg: "com.spotify.music" }, "Spotify", `New episode: How I saved $${m.s} in a year`], [{ app: "Masrawy", pkg: "com.masrawy.app" }, "مصراوي", `أسعار الذهب اليوم: عيار ٢١ يسجل ${money(3000, 5000).s} جنيه`],
    [{ app: "Clash of Clans", pkg: "com.supercell.clashofclans" }, "Clash of Clans", `Special offer: ${int(500, 5000)} gems for $${money(1, 99).s}!`], [{ app: "Instagram", pkg: "com.instagram.android" }, "Instagram", `${who.toLowerCase().replace(/\W/g, "")} shared a reel: I bought a $${m.s} watch`], [{ app: "BBC News", pkg: "bbc.mobile.news.ww" }, "BBC News", `Lottery winner takes home £${m.s}`],
    [{ app: "Twitch", pkg: "tv.twitch.android.app" }, who, `is live: giving away $${m.s} to subs`], [{ app: "Shahid", pkg: "net.mbc.shahid" }, "Shahid", `مسلسل جديد: الكنز ${int(2, 5)} — حلقة ${int(1, 30)} مليون`], [{ app: "Al Jazeera", pkg: "net.aljazeera.english" }, "Al Jazeera", `Oil climbs to $${money(60, 110).s} a barrel`],
    [{ app: "YouTube", pkg: "com.google.android.youtube" }, who, `اشتريت عربية ب ${m.s} جنيه وندمت`], [{ app: "Quora", pkg: "com.quora.android" }, "Quora", `Can you live in Dubai on AED ${m.s} a month?`], [{ app: "Roblox", pkg: "com.roblox.client" }, "Roblox", `${int(400, 10000)} Robux for only $${money(4, 99).s} — today`],
    [{ app: "Facebook", pkg: "com.facebook.katana" }, "Marketplace", `New listing near you: iPhone 13 — EGP ${m.s}`], [{ app: "Kooora", pkg: "com.kooora.app" }, "كووورة", `صفقة القرن: ${m.s} مليون يورو للاعب الجديد`], [{ app: "Telegram", pkg: "org.telegram.messenger" }, "أسعار الذهب والدولار (قناة)", `الدولار ${money(45, 55).s} · عيار 21 ${money(3000, 5000).s} جنيه`, W.nomoney]]);
  return [N(src, title, text), want || W.quiet, ""]; });
// ---- 11 deliveries ----------------------------------------------------------------------------------------------------------------
add("delivery", 500, () => { const m = money(50, 5000), item = pick(["Anker charger", "Philips air fryer", "running shoes", "book", "phone case", "LEGO set", "desk lamp", "blender"]), d = pick(DAY3), r = pick(["Zooba", "KFC", "Pizza Hut", "Bazooka", "Buffalo Burger"]);
  const AMZ = { app: "Amazon Shopping", pkg: "com.amazon.mShop.android.shopping" }, NOON = { app: "noon", pkg: "com.noon.buyerapp" }, TAL = { app: "talabat", pkg: "com.talabat" }, JUM = { app: "Jumia", pkg: "com.jumia.android" };
  const [src, title, text, want] = pick([[AMZ, "Shipped", `Your package with ${item} is arriving ${d}`, W.is("followup")], [AMZ, "Amazon", `Arriving ${d}: ${item}. Track your package`, W.is("followup")], [NOON, "noon", `Your order has been shipped and will arrive ${d}`, W.is("followup")],
    [JUM, "Jumia", `Good news! Your order ${ref()} was shipped. Expected delivery: ${d}`, W.is("followup")], [AMZ, "Delivered", `Your package with ${item} was delivered. It was handed to reception`, W.is("delivered")], [NOON, "noon", `Delivered! Your order ${ref()} has been delivered. Rate your experience`, W.is("delivered")],
    [AMZ, "Delayed", `Your order has been delayed. New delivery date: ${d}`, W.is("followup")], [TAL, "talabat", `Your order from ${r} is being prepared 👨‍🍳`, W.quiet], [TAL, "talabat", `Your order is on its way 🛵 Arriving in ${int(5, 40)} minutes`, W.quiet], [TAL, "talabat", `Your order has been delivered. Enjoy your meal!`, W.is("delivered")],
    [NOON, "noon", `تم شحن طلبك وهيوصل يوم ${pick(["الخميس", "الجمعة", "السبت", "الأحد"])}`, W.is("followup")], [NOON, "noon", `تم توصيل طلبك رقم ${ref()}. قيّم تجربتك`, W.is("delivered")], [SMS, "Bosta", `Your shipment from ${pick(["SHEIN", "Namshi", "Zara"])} will be delivered tomorrow. COD amount EGP ${m.s}`, W.is("followup")],
    [SMS, "Aramex", `Shipment ${ref()} is out for delivery today. Amount due on delivery: EGP ${m.s}`, W.is("followup")], [SMS, "Mylerz", `شحنتك من ${pick(["شي ان", "نمشي", "جوميا"])} خرجت للتوصيل. المبلغ المطلوب ${m.s} جنيه`, W.nomoney], [AMZ, "Out for delivery", `${item} is out for delivery and arriving today`, W.is("followup")],
    [{ app: "DHL", pkg: "com.dhl.exp.dhlmobile" }, "DHL", `Your shipment ${ref()} is scheduled for delivery ${d}`, W.is("followup")], [JUM, "Jumia", `Your order ${ref()} is ready for pickup at the station`, W.nomoney], [{ app: "Breadfast", pkg: "com.breadfast" }, "Breadfast", `Your order is arriving in ${int(5, 30)} minutes. Total EGP ${m.s} — cash on delivery`, W.nomoney],
    [AMZ, "Refund", `We've issued your refund for ${item}. It will arrive on your card in 5–7 days`, W.nomoney], [{ app: "SHEIN", pkg: "com.zzkko" }, "SHEIN", `Your order ${ref()} has been dispatched! Arriving ${d}`, W.is("followup")], [NOON, "noon", `Your order couldn't be delivered. We'll try again ${d}`, W.is("followup")]]);
  return [N(src, title, text), want, title === "Refund" ? "" : "delivery"]; });
// ---- 12 rides ---------------------------------------------------------------------------------------------------------------------
add("rides", 250, () => { const m = money(20, 400), n = pick(FIRST), [app, pkg] = pick([["Uber", "com.ubercab"], ["Careem", "com.careem.acma"], ["inDrive", "sinet.startup.inDriver"], ["DiDi", "com.didiglobal.passenger"], ["Bolt", "ee.mtakso.client"]]);
  const text = pick([`Your driver ${n} is arriving in ${int(1, 9)} minutes`, `${n} has arrived. Toyota Corolla · ${pick(["أ ب ج", "ABC", "س ص ع"])} ${int(100, 9999)}`, `Your trip was cancelled. You were not charged`, `الكابتن ${n} في الطريق اليك`, `Driver offered EGP ${m.s} for your ride. Accept?`, `Your ride fare is estimated at EGP ${m.s}`,
    `Your driver is waiting outside`, `Trip started. Share your trip with family`, `وصل الكابتن. العربية ${pick(["هيونداي", "تويوتا", "كيا"])} ${int(100, 9999)}`, `${n} is ${int(2, 9)} min away — meet at the pickup point`, `Rate your trip with ${n}`, `Looking for a driver near you…`]);
  return [N({ app, pkg }, app, text), W.nomoney, "ride"]; });
// ---- 13 calls -----------------------------------------------------------------------------------------------------------------------
add("calls", 300, () => { const n = pick(FIRST) + " " + pick(["", "Work", "Hassan", "Ali", "(Uncle)", "2"]).trim(), PHONE = { app: "Phone", pkg: "com.google.android.dialer" };
  const k = pick(["wa", "wa", "tg", "two", "one", "one_ar"]);
  if (k === "wa") return [N(WA, n, pick(["Missed voice call", "Missed video call", "مكالمة صوتية فائتة", `${int(2, 5)} missed voice calls`])), W.is("callback"), "call"];
  if (k === "tg") return [N({ app: "Telegram", pkg: "org.telegram.messenger" }, n, "Missed call"), W.is("callback"), "call"];
  if (k === "two") { const a = N(PHONE, "Missed call", n), b = { ...a, id: a.id + "b", ts: a.ts - 20 * 60000 }; return [a, W.is("callback"), "call", "", [a, b]]; }
  if (k === "one") return [N(PHONE, "Missed call", n), W.quiet, "call"];
  return [N(PHONE, "مكالمة فائتة", n), W.quiet, "call"]; });
// ---- 14–17 chats --------------------------------------------------------------------------------------------------------------------
const CHATS = [WA, WA, WA, { app: "Telegram", pkg: "org.telegram.messenger" }, { app: "Messenger", pkg: "com.facebook.orca" }, { app: "Signal", pkg: "org.thoughtcrime.securesms" }];
const PLAIN = ["See you at {h} 🙂", "ok", "lol 😂", "happy birthday! 🎂", "thanks a lot", "I'm on my way", "good morning", "did you see the match?", "el akl gahez", "ana gay", "تمام", "صباح الخير", "وحشتني", "انا في الطريق", "الف مبروك", "ربنا يخليك", "🙂", "haha exactly",
  "tonight was fun", "I'll call you tomorrow", "see you tomorrow", "thanks for calling", "we arrived safely", "the kids are asleep", "what a day", "حمد لله على السلامة", "اتفرجت على الماتش؟", "نورت", "miss you", "I just landed", "good night ❤️", "congrats on the new job!",
  "the weather is amazing today", "that restaurant was great", "I'm home", "Photo", "Sticker", "Voice message (0:{s})", "📷 Photo", "GIF", "This message was deleted", "{n} reacted 👍 to your message", "back in 5", "على خير", "يا رب", "ok see you there", "sounds good", "no worries"];
add("chat_plain", 450, () => { const n = pick(FIRST), g = rnd() < 0.3 ? pick(["Family", "العيلة", "Class of 2012", "Gym buddies", "شلة الجامعة", "Building 12"]) + ": " + n : n + pick(["", "", " 2", " Work"]);
  return [N(pick(CHATS), g, pick(PLAIN).replace("{h}", int(1, 11)).replace("{s}", int(10, 59)).replace("{n}", pick(FIRST)) + pick(["", "", "", " 😊", "!", "..", " 👍"])), W.quiet, "message"]; });
add("chat_asks", 300, () => { const n = pick(FIRST) + pick(["", "", " Work", " Hassan"]), th = pick(["the report", "the invoice", "the contract", "the photos", "the car papers", "the keys", "the charger", "your ID copy"]), tha = pick(["الورق", "العقد", "الصور", "الفاتورة", "المفاتيح", "الشاحن", "صورة البطاقة"]);
  return [N(pick(CHATS), n, pick([`send me ${th} tomorrow please`, `can you call me when you're free?`, `don't forget to bring ${th}`, `please pay the electricity bill today`, `could you send ${th} tonight?`, `call me please, it's urgent`, `bring bread on your way home`, `can you pick up the kids tomorrow?`,
    `ابعتلي ${tha} بكرة`, `هات معاك عيش وانت جاي`, `متنساش تدفع النت`, `كلمني لما تفضى`, `ممكن تبعتلي ${tha} النهارده؟`, `لو سمحت حول المبلغ بكرة`, `ماتنساش تجيب ${tha} معاك`, `please transfer the rent tomorrow`, `remind the plumber to come tomorrow`, `send ${th} to the accountant please`])), W.is("todo"), "message"]; });
add("chat_money", 400, () => { const m = money(50, 90000), n = pick(FIRST), work = rnd() < 0.3, g = work ? pick(["Site workers wages", "ما يخص المرتبات", "Company accounts", "الشغل - الموقع", "Payroll team", "حسابات الشركة"]) + ": " + n : n + pick(["", "", " Brother", " 2"]);
  const ar = rnd() < 0.5 ? m.s : m.ar;
  return [N(pick(CHATS.slice(0, 5)), g, pick([`I sent you ${m.s} EGP for the tickets`, `حولتلك ${ar} جنيه يا حبيبي`, `The car is ${m.s} EGP final`, `can you pay me back the ${m.s} EGP?`, `خد ${ar} جنيه من الخزنة`, `Petty cash today ${m.s} EGP`, `${pick(FIRST)} ${m.s} EGP, ${pick(FIRST)} ${money(50, 900).s} EGP for Thursday`,
    `الونش ${ar} جنيه في اليوم`, `your share is ${m.s} EGP`, `I paid ${m.s} EGP for the dinner, split it?`, `rent is going up to EGP ${m.s} next month`, `الحساب ${ar} جنيه على كل واحد`, `بعتلك ${ar} جنيه على انستاباي`, `the quote came back at $${m.s}`, `دفعت ${ar} جنيه عربون`, `غفره بليل ${ar} جنيه + ${money(50, 200).s} جنيه اعاشه`,
    `I transferred EGP ${m.s} to your account, check please`, `محتاج ${ar} جنيه ضروري`])), W.ask, "", "", null, work ? "work" : ""]; });
add("chat_numbers", 250, () => { const n = pick(FIRST);
  return [N(pick(CHATS), n, pick([`my new number is ${phone()}`, `the gate code is ${int(1000, 9999)}`, `Ahly won ${int(1, 5)}-${int(0, 3)}`, `be there at ${int(1, 12)}:${pick(["00", "15", "30", "45"])}`, `it's on page ${int(10, 400)}`, `flat ${int(1, 40)}, floor ${int(1, 15)}`, `flight MS${int(100, 999)} lands at ${int(1, 12)}`, `we are ${int(3, 20)} people`,
    `I ran ${int(3, 21)} km today!`, `رقمي الجديد ${phone()}`, `الدور ${int(1, 15)} شقة ${int(1, 40)}`, `الماتش خلص ${int(1, 5)} ${int(0, 3)}`, `هكون عندك الساعة ${int(1, 12)}`, `${int(2, 9)} new messages`, `the meeting moved to room ${int(100, 500)}`, `bus ${int(100, 999)} leaves in ${int(5, 50)} minutes`, `order number ${ref()}`, `it's ${int(15, 42)} degrees here`])), W.quiet, "message"]; });
// ---- 18 calendar / appointments ---------------------------------------------------------------------------------------------------------
add("calendar", 250, () => { const m = money(100, 1500), dr = pick(FIRST), d = pick(["tomorrow", "Thursday", "Sunday", "12 Nov"]), h = `${int(1, 12)}:${pick(["00", "30"])} ${pick(["AM", "PM"])}`;
  const [src, title, text, want] = pick([[{ app: "Calendar", pkg: "com.google.android.calendar" }, pick(["Site visit", "Team sync", "Dentist", "Parent meeting", "Gym", "Call with the bank"]), `${h} – ${int(1, 12)}:00`, W.quiet], [{ app: "Calendar", pkg: "com.google.android.calendar" }, "Meeting in 10 minutes", pick(["Weekly review", "1:1 with manager", "Client demo"]), W.quiet],
    [{ app: "Vezeeta", pkg: "com.vezeeta.patients.app" }, "Vezeeta", `Your appointment with Dr ${dr} is confirmed for ${d} at ${h}. Fees EGP ${m.s} to be paid at the clinic`, W.nomoney], [{ app: "Vezeeta", pkg: "com.vezeeta.patients.app" }, "فيزيتا", `تم تأكيد حجزك مع دكتور ${dr} يوم ${pick(["الخميس", "الأحد", "السبت"])} الساعة ${int(1, 9)}. سعر الكشف ${m.s} جنيه`, W.nomoney],
    [{ app: "Calendar", pkg: "com.samsung.android.calendar" }, pick(["Mama's birthday", "Wedding anniversary", "School trip"]), "All day · tomorrow", W.quiet], [{ app: "Google Meet", pkg: "com.google.android.apps.tachyon" }, "Meet", `${pick(FIRST)} is inviting you to a meeting at ${h}`, W.quiet],
    [{ app: "Outlook", pkg: "com.microsoft.office.outlook" }, "Reminder", `Budget review (EGP ${money(100000, 900000).s}) starts in 15 minutes — Room ${int(100, 400)}`, W.nomoney], [SMS, "CLEOPATRA", `Reminder: your appointment at Cleopatra Hospital is on ${d} at ${h}. Please arrive 15 minutes early`, W.nomoney]]);
  return [N(src, title, text), want, "appointment"]; });
// ---- 19 bills that are DUE (not paid yet) ---------------------------------------------------------------------------------------------
add("bills_due", 350, () => { const m = money(50, 4000), d = pick(["15 Nov", "20 Nov", "25 Nov", "1 Dec", "5 Dec"]), da = pick(["15 نوفمبر", "20 نوفمبر", "1 ديسمبر"]);
  const [src, title, text] = pick([[{ app: "Ana Vodafone", pkg: "com.emeint.android.myservices" }, "Vodafone", `Your bill of EGP ${m.s} is due on ${d}`], [{ app: "My WE", pkg: "com.ucare.we" }, "WE", `فاتورة الانترنت ${m.s} جنيه مستحقة يوم ${da}`], [SMS, "Electricity", `Your electricity bill for October is EGP ${m.s}. Due date ${d}`],
    [{ app: "valU", pkg: "com.valu.app" }, "valU", `Reminder: your installment of EGP ${m.s} is due on ${d}`], [SMS, "Orange", `فاتورتك ${m.s} جنيه مستحقة السداد قبل ${da}`], [{ app: "Fawry", pkg: "com.fawry.myfawry" }, "myFawry", `You have a new gas bill: EGP ${m.s} due ${d}`], [SMS, "NGC", `فاتورة الغاز لشهر اكتوبر ${m.s} جنيه. آخر ميعاد للسداد ${da}`],
    [{ app: "e&", pkg: "com.etisalat.flous" }, "e&", `Your postpaid bill EGP ${m.s} is now due. Pay before ${d} to avoid suspension`], [GMAIL, "School accounts", `Reminder: tuition fees of EGP ${m.s} are due by ${d}`], [SMS, "Water Co", `Your water bill of EGP ${m.s} is overdue. Please pay before ${d}`],
    [{ app: "Souhoola", pkg: "com.souhoola.app" }, "Souhoola", `قسطك القادم ${m.s} جنيه مستحق يوم ${da}`], [SMS, "STC", `فاتورتك لشهر اكتوبر بمبلغ ${m.s} ر.س مستحقة بتاريخ ${da}`]]);
  return [N(src, title, text), W.bill(m), ""]; });
// ---- 20 travel ----------------------------------------------------------------------------------------------------------------------
add("travel", 250, () => { const c = pick(["Jeddah", "Dubai", "Istanbul", "Paris", "London", "Riyadh"]), f = pick(["MS", "EK", "SV", "TK", "QR"]) + int(100, 999), h = pick(["Hilton Dubai Creek", "Ibis Istanbul", "Rixos Sharm", "Novotel Jeddah"]);
  const [src, title, text] = pick([[{ app: "EGYPTAIR", pkg: "com.linkdev.egyptair.app" }, "EGYPTAIR", `Check-in is now open for flight ${f} to ${c}`], [{ app: "Emirates", pkg: "com.emirates.ek.android" }, "Emirates", `Gate changed: flight ${f} now departs from gate B${int(1, 40)}`], [{ app: "Booking.com", pkg: "com.booking" }, "Booking.com", `Your booking at ${h} is confirmed. Check-in 3 Dec`],
    [{ app: "flydubai", pkg: "com.flydubai.booking" }, "flydubai", `Flight ${f} is delayed. New departure 18:${int(10, 55)}`], [GMAIL, "Turkish Airlines", `Your e-ticket for flight ${f} to ${c} — boarding closes 45 minutes before departure`], [{ app: "Airbnb", pkg: "com.airbnb.android" }, "Airbnb", `Your reservation in ${c} starts tomorrow. Check-in after 3 PM`],
    [{ app: "Saudia", pkg: "com.saudia.SaudiaApp" }, "السعودية", `رحلتك ${f} الى ${pick(["جدة", "الرياض", "المدينة"])} تفتح بوابة الصعود الساعة ${int(1, 12)}`], [{ app: "Wego", pkg: "com.wego.android" }, "Wego", `Boarding pass ready for ${f}. Seat ${int(1, 40)}${pick(["A", "C", "F"])}`], [SMS, "EGYPTAIR", `Dear passenger, flight ${f} to ${c} on 3 Dec has a new departure time 07:${int(10, 55)}`]]);
  return [N(src, title, text), W.quiet, "flight"]; });
// ---- 21 security ----------------------------------------------------------------------------------------------------------------------
add("security", 250, () => { const [app, pkg] = pick([["Google", "com.google.android.gms"], ["Facebook", "com.facebook.katana"], ["Instagram", "com.instagram.android"], ["Microsoft Authenticator", "com.azure.authenticator"], ["Apple", "com.apple.android"], ["Gmail", "com.google.android.gm"]]);
  return [N({ app, pkg }, pick([app, "Security alert", "Google"]), pick([`Security alert: new sign-in on ${pick(["Windows", "Mac", "iPhone 15", "Chrome on Linux"])}`, `Someone tried to log in to your account from ${pick(["Lagos", "Moscow", "Cairo", "Jakarta"])}`, `New login from ${pick(["Chrome", "Firefox", "Edge"])} on Windows`, `Your password was changed. If this wasn't you, secure your account`,
    `Is it you trying to sign in? Tap to confirm`, `2-Step Verification was turned on for your account`, `تنبيه أمني: تسجيل الدخول من جهاز جديد`, `A new device was added to your account`, `Suspicious sign-in prevented. Review your activity`, `Your recovery email was changed`])), W.quiet, "security"]; });
// ---- 22 the phone's own notices -----------------------------------------------------------------------------------------------------------
add("system", 200, () => { const [app, pkg, title, text] = pick([["Android System", "android", "Battery", `Battery at ${int(5, 20)}% — ${int(10, 59)} minutes left`], ["System update", "com.google.android.gms", "System update", `Android ${int(15, 17)} update available (${int(200, 2400)} MB)`], ["Files", "com.google.android.apps.nbu.files", "Storage", `Storage almost full: ${int(1, 9)}.${int(0, 9)} GB left of ${pick([128, 256, 512])} GB`],
    ["System UI", "com.android.systemui", "Screenshot saved", "Tap to view your screenshot"], ["Bluetooth", "com.android.bluetooth", "Connected", `Connected to ${pick(["JBL Flip 6", "AirPods Pro", "Galaxy Buds2", "Car Audio"])}`], ["Downloads", "com.android.providers.downloads", "Download complete", `${pick(["invoice", "report", "ticket", "contract"])}_${int(100, 9999)}.pdf`],
    ["Google Photos", "com.google.android.apps.photos", "Backup complete", `${int(20, 900)} items backed up`], ["Google Play Store", "com.android.vending", "Updates", `${int(2, 30)} apps updated`], ["Clock", "com.google.android.deskclock", "Alarm", `${int(5, 9)}:${pick(["00", "15", "30"])} AM — snoozed`], ["Wi-Fi", "com.android.settings", "Wi-Fi", `Connected to ${pick(["WE_5G", "Vodafone_Home", "Orange-", "TP-Link_"])}${int(1000, 9999)}`],
    ["Digital Wellbeing", "com.google.android.apps.wellbeing", "Screen time", `${int(2, 9)} h ${int(1, 59)} min today — ${int(5, 40)}% more than yesterday`], ["Phone", "com.android.phone", "Voicemail", `${int(1, 4)} new voicemail`], ["Gboard", "com.google.android.inputmethod.latin", "Gboard", "Clipboard: item pinned"], ["Samsung", "com.samsung.android.lool", "Device care", `${int(2, 30)} apps are using battery in the background`]]);
  return [N({ app, pkg }, title, text), W.quiet, ""]; });
// ---- 23 health / fitness ----------------------------------------------------------------------------------------------------------------
add("health", 150, () => { const [app, pkg, text] = pick([["Samsung Health", "com.sec.android.app.shealth", `You reached ${int(6, 15)},000 steps today 🎉`], ["Google Fit", "com.google.android.apps.fitness", `Heart points goal reached: ${int(20, 60)} today`], ["Strava", "com.strava", `${pick(FIRST)} ran ${int(3, 21)}.${int(0, 9)} km in ${int(18, 120)} minutes`], ["WaterMinder", "com.funnmedia.waterminder", `Time to drink water — ${int(300, 900)} ml to go`],
    ["Sleep", "com.urbandroid.sleep", `Sleep score ${int(55, 95)} — ${int(5, 9)} h ${int(1, 59)} min`], ["Huawei Health", "com.huawei.health", `Resting heart rate ${int(52, 80)} bpm this week`], ["Flo", "org.iggymedia.periodtracker", `Your cycle day ${int(1, 28)} — log your symptoms`], ["MyFitnessPal", "com.myfitnesspal.android", `You have ${int(200, 900)} calories left today`], ["Fitbit", "com.fitbit.FitbitMobile", `${int(100, 900)} steps left to hit ${int(8, 12)},000`]]);
  return [N({ app, pkg }, app, text), W.quiet, ""]; });
// ---- 24 scams ---------------------------------------------------------------------------------------------------------------------------
add("scam", 300, () => { const m = money(100, 9000), big = money(10000, 900000), link = pick(["http://cib-verify.xyz/login", "bit.ly/3xK9" + int(10, 99), "https://nbe-eg.support-id.top", "tinyurl.com/claim" + int(100, 999), "http://vodafone-gift.win", "https://instapay-eg.help/r" + int(10, 99)]), from = pick(["+2010" + int(10000000, 99999999), "+44 7" + int(100000000, 999999999), phone(), "INFO", "Notice", "+966 5" + int(10000000, 99999999)]);
  return [N(SMS, from, pick([`Congratulations! You won EGP ${big.s} from Vodafone. Call ${phone()} to claim your prize`, `مبروك كسبت ${big.s} جنيه من مسابقة اتصالات اتصل على ${phone()} لاستلام الجايزة`, `Your CIB card has been suspended. Verify now: ${link}`, `Your package is held at customs. Pay EGP ${m.s} fee: ${link}`,
    `Dear customer your account will be closed today, update your data: ${link}`, `تم ايقاف بطاقة الصراف الخاصة بك لتحديث بياناتك اتصل ${phone()}`, `You have received EGP ${m.s}! Claim it here: ${link}`, `URGENT: EGP ${m.s} was debited from your account. If not you, cancel here ${link}`, `عزيزي العميل تم خصم ${m.s} جنيه من حسابك لالغاء العملية اضغط ${link}`,
    `Your InstaPay transfer of EGP ${m.s} is pending. Confirm your PIN at ${link}`, `You are selected for a part-time job, EGP ${m.s} per day. WhatsApp ${phone()}`, `Your Netflix payment failed. Update your card at ${link} to avoid suspension`, `ربحت ايفون 16 برو! ادفع ${m.s} جنيه رسوم الشحن فقط: ${link}`, `Final notice: unpaid toll EGP ${m.s}. Pay now to avoid a fine ${link}`,
    `Hi mum, I lost my phone, this is my new number. Can you send me EGP ${m.s} today?`, `Your bank account has been credited with EGP ${big.s} by mistake. Please refund via ${link}`, `تم تحويل ${m.s} جنيه لمحفظتك بالخطأ برجاء اعادة المبلغ على الرقم ${phone()}`])), W.nomoney, ""]; });
// ---- 25 fines / government / notices -----------------------------------------------------------------------------------------------------
add("gov", 200, () => { const m = money(50, 3000);
  return [N(SMS, pick(["Traffic", "MOI", "Egypt Post", "Tax Authority", "Tamween", "NTRA"]), pick([`تم تسجيل مخالفة مرورية بقيمة ${m.s} جنيه على لوحة ${pick(["أ ب ج", "س ص ع"])} ${int(100, 9999)}. سدد قبل 30 نوفمبر`, `A traffic fine of EGP ${m.s} was recorded on your vehicle. Pay before 30 Nov to avoid doubling`, `Your tax return is due by 31 March 2027`,
    `Your national ID renewal appointment is on 14 Nov at 10:00, Abbassia office`, `Your registered parcel ${ref()} is waiting at the post office. Customs fee EGP ${m.s}`, `رخصة السيارة تنتهي يوم 20 ديسمبر 2026. جددها قبل الميعاد`, `Electricity meter reading is due this week. Submit it through the app`, `تم صرف مقررات التموين لشهر نوفمبر`,
    `Your passport is ready for collection. Fees EGP ${m.s} already settled at the office`, `Property tax notice: EGP ${m.s} for 2026 is payable before 31 Dec`])), W.nomoney, ""]; });
// ---- 26 points / prices / stocks / crypto ----------------------------------------------------------------------------------------------
add("points_prices", 200, () => { const m = money(10, 99000);
  const [app, pkg, text] = pick([["Carrefour", "com.aswat.carrefouruae", `You earned ${int(20, 900)} points on your last purchase`], ["Binance", "com.binance.dev", `BTC is up ${int(1, 9)}% — now $${money(60000, 120000).s}`], ["Thndr", "com.thndr.app", `COMI is up ${int(1, 5)}.${int(0, 9)}% today at EGP ${money(60, 110).s}`], ["Starbucks", "com.starbucks.mobilecard", `You're ${int(1, 9)} stars away from a free drink`],
    ["Investing.com", "com.fusionmedia.investing", `Gold 21k now EGP ${money(3000, 5000).s} per gram`], ["XE", "com.xe.currency", `USD/EGP reached ${money(45, 55).s}`], ["Vodafone", "com.emeint.android.myservices", `You have ${int(100, 9000)} Vodafone points expiring this month`], ["TradingView", "com.tradingview.tradingviewapp", `AAPL crossed $${money(150, 300).s}`],
    ["Amazon Shopping", "com.amazon.mShop.android.shopping", `An item in your cart dropped to EGP ${m.s}`], ["Coinbase", "com.coinbase.android", `ETH fell ${int(1, 9)}% in the last hour to $${money(2000, 5000).s}`], ["EGX", "com.egx.app", `EGX30 closed at ${money(25000, 40000).s} points`], ["Lucky", "com.dsquares.lucky", `You have EGP ${m.s} cashback waiting — use it before it expires`]]);
  return [N({ app, pkg }, app, text), W.quiet, ""]; });
// ---- 27 emails that mention money but are not payments -------------------------------------------------------------------------------------
add("email_misc", 200, () => { const m = money(500, 90000);
  const [from, text] = pick([["LinkedIn Job Alerts", `${int(3, 30)} new jobs: ${pick(["Accountant", "Civil engineer", "Product designer"])} — up to EGP ${m.s}/month`], ["Hany (Supplier)", `Invoice #${ref()} for EGP ${m.s} is attached. Payment due within 14 days`], ["HR", `Your salary slip for October is attached (net EGP ${m.s})`], ["Coursera", `Financial aid available — courses worth $${money(30, 400).s} for free`],
    ["Ahmed Contractor", `Quote: the total would be EGP ${m.s} including materials`], ["Substack", `New post: how I paid off $${m.s} of debt`], ["Property Finder", `Price reduced: 3-bed apartment in New Cairo now EGP ${money(2000000, 9000000).s}`], ["Medium Daily Digest", `Why a $${m.s} salary is not what it used to be`],
    ["Upwork", `New job invitation: budget $${money(50, 2000).s} — logo design`], ["The landlord", `Reminder that the rent will be EGP ${m.s} starting January`], ["Kickstarter", `A project you follow reached $${m.s} of its goal`], ["Insurance broker", `Your renewal quote: EGP ${m.s} per year. Reply to accept`]]);
  return [N(GMAIL, from, text), W.nomoney, ""]; });

// ---- make exactly TOTAL different notifications and judge each ---------------------------------------------------------------------------
const full = G.reduce((s, g) => s + g[1], 0); if (full !== 10000) throw new Error("the areas add up to " + full + ", not 10000");
const near = (x, y) => Math.abs((x || 0) - (y || 0)) < 0.006;
function judge(want, g, guessWant) {
  const moneyish = !!g.money || ["subscription", "expense", "income"].includes(g.card) || g.ask === "paid";
  const cards = g.card && g.card !== "delivered" ? g.card : "";
  switch (want.t) {
    case "money": { if (!g.money) return g.card === (want.dir === "in" ? "income" : "expense") && near(g.cardAmount, want.a) ? "" : "not read as a payment"; if (!near(g.money.amount, want.a)) return "amount " + g.money.amount + " ≠ " + want.a; if (g.money.dir !== want.dir) return "direction " + g.money.dir + " ≠ " + want.dir; return want.cur && g.money.cur !== want.cur ? "currency " + g.money.cur + " ≠ " + want.cur : ""; }
    case "sub": return g.card !== "subscription" ? "no subscription card" + (g.money ? " (only a payment)" : "") : g.cardTitle !== want.svc ? "service “" + g.cardTitle + "” ≠ " + want.svc : near(g.cardAmount, want.a) ? "" : "amount " + g.cardAmount + " ≠ " + want.a;
    case "paid": { const a = g.money && g.money.dir === "out" ? g.money.amount : g.ask === "paid" ? g.askAmount : ["expense", "subscription"].includes(g.card) ? g.cardAmount : null; return a == null ? (g.money ? "read as money IN" : "the receipt was missed") : near(a, want.a) ? "" : "amount " + a + " ≠ " + want.a; }
    case "bill": return moneyish ? "a bill that is only DUE became money" : g.card === "bill" ? (near(g.cardAmount, want.a) ? "" : "bill amount " + g.cardAmount + " ≠ " + want.a) : g.deadline ? "" : "the bill was missed (no card, no date)";
    // v9.9.30 (Ali, 13 Nov: "not keep asking like a stupid … really smart"): money talk in a chat is never money AND never a question
    case "ask": return g.money ? "chat talk became money" : g.ask ? "asked about chat talk" : "";
    case "quiet": return moneyish ? "became money" : cards ? "made a “" + cards + "” card" : g.ask ? "asked about it" : g.deadline ? "made a deadline" : "";
    case "nomoney": return moneyish ? "became money" : "";
    default: return g.card === want.t ? "" : moneyish ? "became money" : "no “" + want.t + "” (" + (g.card || "nothing") + ")";
  } }
const seen = new Set(), rows = [], texts = [];
for (const [name, n0, maker] of G) { const n = Math.round(n0 * TOTAL / 10000); let made = 0, tries = 0;
  while (made < n) { if (tries++ > n * 400) throw new Error(name + ": only " + made + " different notifications of " + n);
    const m = maker(); if (!m) continue; const [note, want, kind, cc, recent, guessWant] = m;
    // v10.2 (Ali: "harder and all unique"): HARD=1 → each notification gets 1–4 real-world changes that keep its meaning (tests/lib/hard.mjs)
    if (HARD) { const a = want && want.a ? String(Math.floor(want.a)).replace(/\B(?=(\d{3})+$)/g, "[,.]?") : ""; note.text = harden(note.text, rnd, { keep: a ? new RegExp(a) : null, human: /^chat|calls/.test(name) && !/^(?:Phone|Missed)/.test(note.title) && !/مكالمة|missed/i.test(note.text), sms: note.app === "Messages" }); }
    // v10.9 (the HARD run had 42 % different shapes — Ali's bar is 60 %; the generator's fault): what banks, wallets and apps really put
    // AROUND a message — a greeting, "Not you? Call 19666", «للاستفسار 19623», a line break instead of a full stop, a 🔔 — never its meaning
    if (HARD && !/^chat|calls/.test(name)) {
      const ar = /[\u0600-\u06ff]/.test(note.text), sms = note.app === "Messages";
      const pre = sms ? pick(["", "", "", ar ? "عميلنا العزيز، " : "Dear Customer, ", ar ? "عزيزي العميل: " : "Dear Client: ", "[" + note.title + "] ", ar ? "تنبيه: " : "Alert: "]) : pick(["", "", "🔔 ", "📌 ", "• "]);
      // (a bank's sign-off only on a bank's message, and the "(2)" count is in a notification's title, not its words — the first wrap
      // put them anywhere: the generator's fault)
      const bank = /^bank/.test(name);
      const post = sms ? pick(["", "", "", bank ? (ar ? " للاستفسار اتصل 19623" : " Not you? Call 19666") : "", bank ? (ar ? " شكرا لاستخدامكم خدماتنا" : " Thank you for banking with us.") : "", ar ? "\nخدمة العملاء 19666" : "\nHelpline 19666", " -"]) : pick(["", "", " ›", "\n" + note.app]);
      note.text = pre + (rnd() < 0.3 ? note.text.replace(/\. (?=\S)/g, () => pick([".\n", " | ", ". ", " - "])) : note.text) + post;
    }
    const key = note.app + "|" + note.title + "|" + note.text; if (seen.has(key)) continue; seen.add(key); made++; texts.push(note.title + ": " + note.text);
    setCountry(cc || "eg"); let g, why; try { g = act(note, recent ? { recent } : {}); why = judge(want, g, guessWant); } catch (e) { g = { kind: "" }; why = "THROW " + e.message; }
    const falseMoney = why && ["quiet", "nomoney", "ask", "bill", "followup", "delivered", "todo", "callback"].includes(want.t) && /became money|chat talk became/.test(why);
    rows.push({ interrupt: !!(g.ask || (g.card && g.card !== "delivered" && !g.cardAuto && !(g.money && g.money.auto))), g: name, n: note, want: want.t, ok: !why, why: why.replace(/\d[\d.,]*/g, "N").replace(/“[^”]*”/g, (x) => (/card|talk|…/.test(x) ? x : "“…”")), falseMoney, auto: !!(falseMoney && g.money && g.money.auto), kindWant: kind, kindOk: !kind || g.kind === kind, kindGot: g.kind }); } }
const by = {}; for (const r of rows) { const b = (by[r.g] = by[r.g] || { n: 0, bad: 0, ex: {}, kn: 0, kbad: 0, kex: {} }); b.n++; if (!r.ok) { b.bad++; (b.ex[r.why] = b.ex[r.why] || []).push(r.n); } if (r.kindWant) { b.kn++; if (!r.kindOk) { b.kbad++; (b.kex[r.kindGot] = b.kex[r.kindGot] || []).push(r.n); } } }
const total = rows.length, bad = rows.filter((r) => !r.ok).length, fm = rows.filter((r) => r.falseMoney).length, fa = rows.filter((r) => r.auto).length, kn = rows.filter((r) => r.kindWant).length, kb = rows.filter((r) => r.kindWant && !r.kindOk).length;
const show = (x) => "«" + x.app + " · " + x.title + ": " + x.text.replace(/\n/g, " ⏎ ").slice(0, 110) + "»";
const SR = shapeReport(texts);
// (v10.9.12: the cards that interrupt — so a new interruption can be seen, not only counted)
if (process.env.INTERRUPTS) { const ex = rows.filter((r) => r.interrupt).slice(0, 40).map((r) => r.g + " · " + JSON.stringify(r.n).slice(0, 200)); console.log("INTERRUPTS\n" + ex.join("\n")); }
let md = `# Notification run${HARD ? " (HARD)" : ""} — ${total} notifications, ${total - bad} handled right (${(100 * (total - bad) / total).toFixed(1)}%) — ${SR.shapes} different shapes [${(100 * SR.share).toFixed(0)} of 100]\n\n- Became money when it is NOT a payment: **${fm}** (added by itself, without a tap: **${fa}**)\n- Interruptions (v9.9.30 — a question, or a card waiting for a tap, for something Attune could do itself): **${rows.filter((r) => r.interrupt).length}**\n- What it is (the kind Recall files it under): ${kn - kb} of ${kn} right (${(100 * (kn - kb) / kn).toFixed(1)}%)\n\n| area | notifications | wrong | right % | kind wrong |\n|---|---|---|---|---|\n`;
for (const [g, b] of Object.entries(by).sort((a, b) => b[1].bad / b[1].n - a[1].bad / a[1].n)) md += `| ${g} | ${b.n} | ${b.bad} | ${(100 * (b.n - b.bad) / b.n).toFixed(1)} | ${b.kn ? b.kbad + " of " + b.kn : "–"} |\n`;
md += "\n## What went wrong (examples of each)\n";
for (const [g, b] of Object.entries(by)) if (b.bad || b.kbad) { md += `\n### ${g}\n`; for (const [why, ex] of Object.entries(b.ex).sort((a, b) => b[1].length - a[1].length)) md += `- **${why}** × ${ex.length}: ${ex.slice(0, 4).map(show).join(" · ")}\n`;
  for (const [k, ex] of Object.entries(b.kex).sort((a, b) => b[1].length - a[1].length)) md += `- kind read as **${k}** × ${ex.length}: ${ex.slice(0, 3).map(show).join(" · ")}\n`; }
if (TOTAL === 10000) fs.writeFileSync(new URL(+process.env.SEED_SHIFT ? "../onemillion/B-notifs-s" + process.env.SEED_SHIFT + ".md" : HARD ? "./report-hard.md" : "./report.md", import.meta.url), md);
if (process.env.NOTIF_JSON) fs.writeFileSync(process.env.NOTIF_JSON, JSON.stringify(rows));
console.log(md.split("\n## What")[0]); console.log(TOTAL === 10000 ? "report: tests/notifs/report.md" : "(a smaller run — the report file is written only by the full 10,000)");
