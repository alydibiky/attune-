/* ---- REPAIR P1 (29 Nov) — ONE decision: which Money account a payment message belongs to. Before, every reader put a bank SMS into
   "the first account of its currency", so a CIB card charge and an NBE debit both landed in Cash (or in whichever account came first).
   Now the shared writers (paylog.appendToLedger, the notifications inbox) ask accountFor():
     1. the card / account digits the message names ("ending with 4417", «رقم ***1234», "x-5355", "•• 4417") = an account holding them
        (its last4 field, or its name: "CIB •• 4417", "Visa 4417")
     2. else the bank / wallet it comes from (the app or the words: CIB, NBE / «البنك الأهلي», Banque Misr, QNB, Vodafone Cash, InstaPay…)
        = an account named after it
     3. else "" — the writer keeps its old rule (the first account of the currency). Two accounts that fit equally → "" (never a guess).
   The currency must agree when both are known (a USD card is never the EGP account). Pure. Tests: tests/unit/v10914accounts.test.mjs. */

/** The banks and wallets of Attune's countries: [key, the words / apps that name it]. */
export const BANKS = [
  ["cib", /\bcib\b|commercial international bank|البنك التجاري الدولي|com\.cib\./i],
  ["nbe", /\bnbe\b|national bank of egypt|\bahly\b|al ?ahly bank|البنك الأهلي|البنك الاهلي|الأهلي المصري|الاهلي المصري|(?<![\p{L}])(?:الأهلي|الاهلي)(?![\p{L}])|com\.ofss\.nbe|nbe\.mobile/iu],
  ["banquemisr", /banque ?misr|\bbm\b(?= ?(?:card|online|wallet))|بنك مصر|bm\.?online|com\.banquemisr/i],
  ["qnb", /\bqnb\b|qnb al ?ahli|كيو إن بي|كيو ان بي/i], ["hsbc", /\bhsbc\b|اتش اس بي سي/i], ["aaib", /\baaib\b|arab african|العربي الأفريقي|العربي الافريقي/i],
  ["alexbank", /alex ?bank|بنك الإسكندرية|بنك الاسكندرية/i], ["adib", /\badib\b|abu dhabi islamic|مصرف أبوظبي الإسلامي/i], ["fab", /\bfab\b(?= |$)|first abu dhabi/i],
  ["emiratesnbd", /emirates ?nbd|الإمارات دبي الوطني/i], ["mashreq", /mashreq|المشرق/i], ["cae", /credit agricole|كريدي أجريكول|كريدي اجريكول/i],
  ["faisal", /faisal islamic|بنك فيصل/i], ["banqueducaire", /banque du caire|بنك القاهرة/i], ["saib", /\bsaib\b/i], ["adcb", /\badcb\b/i],
  ["vodafonecash", /vodafone ?cash|فودافون ?كاش|com\.emeint\.android\.myservices|vf ?cash/i], ["etisalatcash", /(?:etisalat|e&) ?cash|اتصالات ?كاش/i],
  ["orangecash", /orange ?(?:cash|money)|اورنج ?كاش|أورنج ?كاش/i], ["wecash", /\bwe ?pay\b|وي ?باي/i],
  ["instapay", /instapay|انستا ?باي|إنستاباي|com\.egyptianbanks\.instapay/i], ["telda", /\btelda\b|تيلدا/i], ["valu", /\bvalu\b|فاليو/i],
  ["meeza", /meeza|(?:كارت|بطاقة|بطاقه) ميزة/i], ["fawry", /fawry|ماي فوري|my fawry/i], ["khazna", /khazna|خزنة/i], ["paymob", /paymob/i],
  ["stcpay", /stc ?pay/i], ["alrajhi", /al ?rajhi|الراجحي/i], ["snb", /\bsnb\b|saudi national bank|الأهلي السعودي/i], ["paypal", /paypal/i],
];
/** The bank / wallet a message (or an account's name) names → its key, or "". */
const alef = (s) => String(s || "").replace(/[أإآ]/g, "ا");   // («البنك الإهلي» = «البنك الأهلي» — banks and phones write every form)
export function bankOf(...texts) { const t = texts.filter(Boolean).join(" "), t2 = alef(t); for (const [k, re] of BANKS) if (re.test(t) || re.test(t2)) return k; return ""; }
/** The card / account digits a message names → the last 4, or "". ("ending with 4417", «رقم ***1234», "x-5355", "•• 4417", «المنتهية بـ 3061») */
export function cardOf(text) {
  const t = String(text || "").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c]/g, "").replace(/\s+/g, " ").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
  const m = /(?:ending(?: with| in)?|ends? (?:with|in)|last (?:4|four)(?: digits)?|card(?: no\.?| number)?|a\/c|acc(?:oun)?t(?: no\.?)?|x-?|المنتهية ب(?:ـ|رقم)?|المنتهي ب(?:ـ)?|رقم|ينتهي ب(?:ـ)?)\s*[:#]?\s*(?:[*•·xX.]{1,12}\s?)?(\d{4})(?!\d)/i.exec(t)
    || /[*•·xX]{2,12}\s?(\d{4})(?!\d)/.exec(t);
  return m ? m[1] : "";
}
const fold = (s) => String(s || "").toLowerCase();
/** The account a payment message belongs to → an account id, or "" (the writer's old rule then). */
export function accountFor(ledger, { text = "", app = "", from = "", currency = "" } = {}) {
  const A = ((ledger && ledger.accounts) || []).filter((a) => a && a.id && a.unit !== "g");
  if (A.length < 2) return "";
  const cur = (a) => a.currency || (ledger && ledger.currency) || "";
  const fits = A.filter((a) => !currency || !cur(a) || cur(a) === currency);
  // 1. the digits
  const l4 = cardOf(text);
  if (l4) { const holds = (a) => String(a.last4 || "") === l4 || new RegExp("(?<!\\d)" + l4 + "(?!\\d)").test(String(a.name || "") + " " + String(a.note || ""));
    const by4 = fits.filter(holds);
    if (by4.length === 1) return by4[0].id;
    if (by4.length > 1 || A.some(holds)) return "";   // (the digits of an account in another currency: that card, never this one's bank)
  }
  // 2. the bank / wallet
  const b = bankOf(app, from, text);
  if (b) { const byB = fits.filter((a) => bankOf(a.name, a.bank, a.note) === b); if (byB.length === 1) return byB[0].id; }
  return "";
}

/** Every bank / wallet a text names, in the order it names them → keys. */
export function banksIn(text) {
  const t = alef(text), out = [];
  for (const [k, re] of BANKS) { const m = new RegExp(re.source, re.flags.replace("g", "") + "g").exec(t); if (m) out.push([m.index, k]); }
  return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]).filter((k, i, a) => a.indexOf(k) === i);
}
// money moved between two of the person's own accounts: a wallet topped up from a bank, a transfer to "your own account"
const MOVE = /top(?:ped)?[\s-]?up|to your own\b|your own (?:account|wallet)|\bto your\b.{1,30}\bwallet\b|\bfrom your\b.{1,30}\baccount\b.{0,40}\bto your\b|recharg(?:e|ed)\s+(?:your\s+)?wallet|added to your (?:wallet|account)|(?:to|from|into) your (?:own )?(?:account|wallet|vodafone cash|instapay)|own account|between your accounts|شحن\s+(?:ال)?محفظ|(?:إضافة|اضافة)\s+(?:رصيد|مبلغ)\s+(?:ل|إلى|الى)?\s*محفظ|(?:إلى|الى|ألى|ل)\s*محفظتك|لمحفظتك|من حسابك (?:في|ب|لدى)|(?:إلى|الى)\s+حسابك|بين حساباتك/i;
// …never airtime / a bundle / someone else's number
const NOT_MOVE = /لرقم|for (?:the )?number|to (?:mobile|number|\+?\d{6,})|airtime|mobile recharge|كارت شحن|باق[ةه]|bundle|(?:ل|إلى|الى)\s*(?:رقم\s*)?0?1[0125]\d{8}/i;
/** A message that moves money between two of the person's own accounts → { from, to } (account ids), else null.
 *  dir: "in" (the message is the receiving side) / "out" (the sending side), from the money reader. */
export function ownMove(ledger, { text = "", app = "", from = "", dir = "" } = {}) {
  const t = String(text || "").replace(/[‎‏‪-‮⁦-⁩؜]/g, "").replace(/\s+/g, " ");
  if (!MOVE.test(t) || NOT_MOVE.test(t)) return null;
  const A = ((ledger && ledger.accounts) || []).filter((a) => a && a.id && a.unit !== "g");
  const one = (k) => { const xs = A.filter((a) => bankOf(a.name, a.bank, a.note) === k); return xs.length === 1 ? xs[0].id : ""; };
  const self = bankOf(app, from), named = banksIn(t).filter((k) => k !== self);
  const here = self ? one(self) : "", there = named.map(one).find(Boolean) || "";
  if (here && there && here !== there) return dir === "in" ? { from: there, to: here } : { from: here, to: there };
  // (no sender known: the account named after "from" / «من» sends, the one after "to" / «إلى» receives)
  const ks = banksIn(t).map(one).filter(Boolean).filter((x, k, a) => a.indexOf(x) === k);
  if (!self && ks.length >= 2) {
    const side = (re) => { const m = re.exec(t); if (!m) return ""; const k = banksIn(t.slice(m.index + m[0].length, m.index + m[0].length + 45))[0]; return k ? one(k) : ""; };
    const f = side(/\bfrom\b\s*(?:your\s+)?|من\s+(?:حسابك\s+)?(?:في|ب|لدى)?\s*/i), to = side(/\b(?:to|into)\b\s*(?:your\s+)?|(?:إلى|الى)\s*(?:محفظتك|حسابك)?\s*/i);
    if (f && to && f !== to) return { from: f, to };
    if (f) return { from: f, to: ks.find((x) => x !== f) };
    if (to) return { from: ks.find((x) => x !== to), to };
    return null;   // (both named, neither side said — never a guess)
  }
  return null;
}
