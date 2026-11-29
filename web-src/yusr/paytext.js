/* =========================================================================
   PAYTEXT — turn a payment message into a proposed transaction
   ---------------------------------------------------------------------------
   Share an InstaPay confirmation, a bank SMS or a wallet receipt to the app,
   and it works out the amount, the direction, who it was, and the reference.

   Drop-in for both Yusr and Attune: no imports, no DOM, no network.

   DESIGN RULES, in order of importance:

   1. MONEY NEVER MOVES ON A GUESS. This function PROPOSES. The user picks the
      account and confirms. Nothing is ever posted automatically, because a
      wrong balance is worse than no balance — you stop trusting the ledger.

   2. DETERMINISTIC FIRST, MODEL ONLY FOR THE REMAINDER. Amounts, dates and
      reference numbers are found with patterns, not by a language model.
      A model that "reads" 1,500 as 1,050 is a silent, unrecoverable error.
      The model is only asked for the messy part — a counterparty name in
      free text — and even then its answer must appear verbatim in the source.

   3. EVERY FIELD CARRIES THE TEXT IT CAME FROM. If the app got it wrong the
      user can see exactly where, instead of hunting a number.

   4. LOW CONFIDENCE IS AN ANSWER. Unsure is reported, not hidden behind a
      plausible default.
   ========================================================================= */

// Arabic-Indic and Persian digits → ASCII, so every later pattern is simple.
const AR_DIGITS = { "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9",
                    "۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9" };
function payNormalize(s) {
  return String(s || "")
    .replace(/[٠-٩۰-۹]/g, (d) => AR_DIGITS[d])
    .replace(/٫/g, ".")      // Arabic decimal separator
    .replace(/٬/g, ",")      // Arabic thousands separator
    .replace(/‏|‎/g, "")
    // v9.9.16 (the world corpus): "NGN15,000.00", "Rs.1,200", "Rp1.500.000" — a currency glued to its number (or with a dot) is read apart
    // v10.4 (the bank-check run): a bank SMS in CAPITALS — "RS.2500.00 DEBITED" — is "Rs" / "Rp" all the same
    .replace(/(?<![A-Za-z])(RS|RP)(?=\.?\s?\d)/g, (m) => m[0] + m[1].toLowerCase())
    .replace(/(?<![A-Za-z])([A-Z]{3})(?=\d)/g, "$1 ").replace(/(?<![A-Za-z])(Rs|Rp|RM|INR|PKR|Dhs?|AED|SAR|R|N|Tk)\.\s?(?=\d)/g, "$1 ")
    .replace(/[  ]/g, " ");
}

// Currencies as they actually appear in messages (v6.27: worldwide). Order matters: the most specific first ("R$" before
// "$", "د.ك" before "د"); codes are checked before symbols. A bare "$", "kr", "¥" or "Rs" is ambiguous — opts.home
// (the person's own currency) decides when it is one of that family.
const CURRENCIES = [
  ["EGP", /\b(EGP|E\.?G\.?P)\b|جنيه|ج\.?م\.?|جنيهاً|جنيها/i],
  ["EGP", /(?<=\d\s?)L\.?E\b|\bL\.?E\.?(?=\s?\d)(?!\s?\d{1,2}[\/.-]\d{1,2}[\/.-]\d)/],   // (v10.2: not French «LE 10/11/2026»)
  ["SAR", /\bSAR\b|ريال سعودي|ر\.\s?س(?![ء-ي])|(?<![ء-ي])رس(?![ء-ي])/i],
  ["AED", /\bAED\b|درهم إماراتي|د\.?إ\b/i],
  ["KWD", /\bKWD\b|دينار كويتي|د\.ك/i],
  ["QAR", /\bQAR\b|ريال قطري|ر\.ق/i],
  ["BHD", /\bBHD\b|دينار بحريني|د\.\s?ب(?![ء-ي])/i],
  ["OMR", /\bOMR\b|ريال عماني|ر\.ع/i],
  ["JOD", /\bJOD\b|دينار أردني|دينار اردني|د\.\s?أ(?![ء-ي])/i],
  ["MAD", /\bMAD\b|درهم مغربي|(?<=\d\s?)DHS?\b|\bDHS?(?=\s?\d)/],
  ["TND", /\bTND\b|دينار تونسي|(?<=\d\s?)DT\b/i],
  ["DZD", /\bDZD\b|دينار جزائري|(?<=\d\s?)DA\b/],
  ["IQD", /\bIQD\b|دينار عراقي/i],
  ["LBP", /\bLBP\b|ليرة لبنانية/i],
  ["BRL", /\bBRL\b|R\$/],
  ["CAD", /\bCAD\b|C\$|CA\$/],
  ["AUD", /\bAUD\b|A\$|AU\$/],
  ["NZD", /\bNZD\b|NZ\$/],
  ["MXN", /\bMXN\b|MX\$/],
  ["SGD", /\bSGD\b|S\$/],
  ["HKD", /\bHKD\b|HK\$/],
  ["USD", /\bUSD\b|US\$|دولار/i],
  ["EUR", /\bEUR\b|€|euros?\b|يورو/i],
  ["GBP", /\bGBP\b|£|ج\.إ\.س|جنيه إسترليني/i],
  ["INR", /\bINR\b|₹|रु/],   // v9.9.16: "Rs" alone is ambiguous (INR / PKR / LKR / NPR) — the person's own currency decides (AMBIGUOUS)
  ["PKR", /\bPKR\b|روپے|روپیہ/],
  ["BDT", /\bBDT\b|৳|Tk\.?(?=\s?\d)/],
  ["LKR", /\bLKR\b/],
  ["NPR", /\bNPR\b/],
  ["IDR", /\bIDR\b|\bRp\.?(?=\s?\d)/],
  ["MYR", /\bMYR\b|\bRM(?=\s?\d)/],
  ["PHP", /\bPHP\b|₱/],
  ["THB", /\bTHB\b|฿|บาท/],
  ["VND", /\bVND\b|₫/],
  ["KRW", /\bKRW\b|₩|(?<=\d\s?)원/],
  ["CNY", /\b(CNY|RMB)\b|(?<=\d\s?)元/],
  ["JPY", /\bJPY\b|(?<=\d\s?)円/],
  ["TRY", /\bTRY\b|₺|(?<=\d\s?)TL\b|\bTL(?=\s?\d)/],
  ["RUB", /\bRUB\b|₽|руб/i],
  ["UAH", /\bUAH\b|₴|грн/i],
  ["PLN", /\bPLN\b|zł/i],
  ["CZK", /\bCZK\b|Kč/],
  ["HUF", /\bHUF\b|(?<=\d\s?)Ft\b/],
  ["RON", /\bRON\b|(?<=\d\s?)lei\b/],
  ["CHF", /\bCHF\b/],
  ["SEK", /\bSEK\b/],
  ["NOK", /\bNOK\b/],
  ["DKK", /\bDKK\b/],
  ["ZAR", /\bZAR\b/],
  ["NGN", /\bNGN\b|₦|(?<![A-Za-z])N(?=\d{1,3}(?:,\d{3})+)/],
  ["KES", /\bKES\b|\bKsh(?=\s?\d)/i],
  ["GHS", /\bGHS\b|GH₵|₵/],
  ["ILS", /\bILS\b|₪/],
  ["CLP", /\bCLP\b/],
  ["COP", /\bCOP\b/],
  ["ARS", /\bARS\b/],
  ["PEN", /\bPEN\b|S\/\s?\d/],
];
// the ambiguous signs and the currencies they can mean (the first is the default)
const AMBIGUOUS = [
  [/\$/, ["USD", "CAD", "AUD", "NZD", "MXN", "SGD", "HKD", "CLP", "COP", "ARS"]],
  [/¥|￥/, ["JPY", "CNY"]],
  [/\bkr\.?(?=\s?\d)|\d\s?kr\b|\bkr\b/i, ["SEK", "NOK", "DKK"]],
  [/\bRs\.?(?=\s?\d)/, ["INR", "PKR", "LKR", "NPR"]],
  [/\bR\s?(?=\d)/, ["ZAR"]],
  [/ريال/, ["SAR", "QAR", "OMR"]],
  [/درهم/, ["AED", "MAD"]],
  [/دينار/, ["KWD", "JOD", "BHD", "TND", "DZD", "IQD"]],
  [/جنيه/, ["EGP"]],
];
// currencies written with 3 decimals (fils / millimes): "12.500 KWD" is twelve and a half
const THREE_DEC = /^(KWD|BHD|OMR|JOD|TND|LYD|IQD)$/;

// Direction. Ordered: the most specific wording wins, and "received" is
// checked before generic transfer words so "تم تحويل مبلغ إليك" is not read
// as money leaving.
// v6.27: the same verbs in the world's common banking languages. Words are matched with letter-aware edges (JavaScript's
// \b only knows ASCII, so "débité\b" would never match).
const W = (words, flags = "iu") => new RegExp("(?<![\\p{L}])(?:" + words + ")(?![\\p{L}])", flags);
const DIRECTION = [
  // v10.9 (Ali: "notifications to 100 %" — real Egyptian bank / wallet SMS from public SMS-parser projects): «تحويل إنستاباي وارد»,
  // «إيداع تحويل لحظي … بحسابك», «تم إضافة تحويل لحظي لبطاقتكم», «إشعار إيداع: استلام تحويل فوري» — money IN, though «تحويل» is in them
  ["in",  /تحويل(?:\s+[^\s.،]+){0,2}\s+وارد|(?:إيداع|ايداع)\s+تحويل|استلام\s+تحويل|تم\s+(?:إضافة|اضافة)\s+تحويل|إشعار\s+(?:إيداع|ايداع)|اشعار\s+(?:إيداع|ايداع)/],
  // v9.9.16 (Ali: "your code should deal with any type of notification" — tests/corpus/world-bank-messages.mjs): wordings from the
  // banks of all 30 countries that the lists below read wrongly or not at all. In first: an INCOMING transfer / salary / "paid you".
  ["in",  /حوال[ةه]\s+وارد|وارد[ةه]\s+(?:محلي|دولي|سريع)|إيداع\s+راتب|ايداع\s+راتب|تم\s+(?:إيداع|ايداع|استلام)/],
  ["out", /حوال[ةه]\s+صادر|تم\s+تنفيذ\s+تحويل(?![^\n]{0,40}(?:الي|إلى|الى|ل)\s*حساب(?:ك|كم))|تم\s+الدفع|شراء\s+(?:عبر|إنترنت|انترنت|دولي)/],
  // v10.2 (the HARD composed run): «وصلك تحويل … على بطاقتك» is money IN; «تم تحويل … لصالح …» / «… من حسابك / بطاقتك» is money OUT —
  // unless it says the money went TO your account / card / wallet
  ["in",  /وصلك|وصل لك|وصلتك|استلمت مبلغ|تم\s+استلام/],
  ["out", /لصالح|تم\s+تحويل(?!(?:[^.;\n]|\.(?=\d|م)){0,80}(?:(?:[اأإآ]لى|[اأإآ]لي)\s*|ل)(?:حسابك|حسابكم|بطاقتك|بطاقتكم|محفظتك))(?!\s+(?:راتب|مرتب))|(?:من|بـ?)\s*(?:حسابك|حسابكم|بطاقتك)(?:\s|$|[.,،;])/],
  ["in",  /\b(?:paid you|sent you|you(?:'ve| have)? received|has been credited|was credited|credited (?:to|with|by)|credit amt|direct deposit|automatically deposited|salary of)\b/i],
  ["in",  /\bCR\b(?=\s|$|[:.,])/],
  ["out", /\b(?:debited by|has been debited|was debited|debit amt|you paid|you have paid|purchase of|a purchase|pos purchase|spent on)\b/i],
  // v10.9.12 REPAIR P1 (tests/adverts/gen.mjs): a card's "Transaction approved: EGP 800 at …", "your card was charged", "renewed for 295 EGP",
  // "your order total EGP 350 has been confirmed", «تم تجديد باقتك بنجاح بقيمة 85 جنيه» — money out (they had an amount but no direction)
  ["out", /\b(?:transaction (?:approved|successful|completed)|(?:was|were|been|has been|got) charged|charged (?:to|on) your|amount charged|total charged|(?:has been |was )?renewed (?:for|at|with|successfully)|renewal (?:of|for) (?:egp|usd|le|sar|aed|\$|€|£)?\s?\d|order total|total paid|thanks for your (?:purchase|payment|order))\b|تم\s+(?:تجديد|التجديد)[^\n]{0,40}(?:بقيمة|بمبلغ|ب\s?[\d٠-٩])/i],
  ["out", /\bDR\b(?=\s|$|[:.,])/],
  ["in",  W("gelmi[sş]tir|yat[ıi]r[ıi]lm[ıi][sş]t[ıi]r|yat[ıi]r[ıi]ld[ıi]|hesab[ıi]n[ıi]za[^.]{0,80}(?:havale|eft|fast|para)|menerima|dikreditkan|dana masuk|uang masuk|virement re[cç]u|vous avez re[cç]u|accredito|accreditato|has recibido|recibiste|voc[eê] recebeu|recebeu um pix|je hebt[^.]{0,30}ontvangen|du hast[^.]{0,40}erhalten|erhalten|received from|ontvangen")],
  ["out", W("kart[ıi]n[ıi]zdan[\\s\\S]{0,60}?i[sş]yerinden|al[ıi][sş]veri[sş]|harcama|[oö]deme yap[ıi]lm[ıi][sş]t[ıi]r|didebet|telah didebet|transfer ke|pembelian|kartenzahlung|pagou|compra (?:de|por|aprovada)|paiement (?:par carte|de)|effectu[ée] un paiement|d[ée]bit[ée] de|pagamento di|je hebt[^.]{0,30}betaald|betaald aan|paid from|paid to")],
  // STRONGEST FIRST: an explicit debit/credit verb beats any preposition.
  // This ordering is not cosmetic. "تم خصم 250 من حسابك" contains "من حساب",
  // and an earlier version read that as money arriving — it would have ADDED
  // money that was taken out. Explicit verbs are checked before prepositions
  // for exactly that reason.
  // NOTE: no \b anywhere near Arabic. JavaScript's \b is defined on ASCII word
  // characters, so it never matches at an Arabic word edge — a silent failure
  // that makes the pattern dead.
  // v9.9.17 (the 10,000-notification run): «تم رد مبلغ ٥٨٬٦٣١ جنيه الى بطاقتك» is a refund — money back IN (the «الى» made it "out")
  ["in",  /تم\s+(?:رد|استرداد|ارجاع|إرجاع)\s|رد مبلغ|استرداد مبلغ|مبلغ مسترد/],
  ["out", /(تم\s+)?(خصم|سحب|دفع|شراء|سداد)|حولت|قمت بتحويل|تم التحويل/],
  // v10.9.8: a wallet's «تم شحن رصيد 100 جنيه لرقم …» is airtime bought — money out (the wallet's balance line comes after it)
  ["out", /(?:تم\s+)?شحن\s+(?:رصيد|كارت|باقة)|recharge (?:of|successful)|top[- ]?up (?:of|successful)/i],
  ["in",  /(تم\s+)?(استلام|إضافة|اضافة|ايداع|إيداع|توريد)|اضيف|أضيف|وردك/],
  // v9.9.17: «تم تحويل راتبك بمبلغ … الى حسابك» — a transfer TO your account / card / wallet is money in
  ["in",  /تحويل (?:راتبك|مرتبك)|(?:الى|إلى)\s*(?:حسابك|حسابكم|بطاقتك|محفظتك)(?!\s*(?:الاخر|الآخر))/],
  // "payment received" in other languages before their "payment" (out) words
  ["in",  W("payment received|received a payment|paiement reçu|virement reçu|pago recibido|transferencia recibida|pagamento recebido|transferência recebida|pix recebido|zahlung erhalten|zahlungseingang|überweisung erhalten|ödeme alındı|gelen (?:havale|eft|fast)|pembayaran diterima|transfer masuk|dana masuk|pagamento ricevuto|bonifico ricevuto|betaling ontvangen")],
  // v9.9.17: "Incoming transfer: EGP 30,481 from OMAR KHALED" was read as money OUT (the bare word "transfer")
  ["in",  /\b(incoming (?:transfer|payment|remittance|funds)|inward (?:transfer|remittance)|transfer received)\b/i],
  ["out", /\b(sent|paid|debited|deducted|charged|withdraw(n|al)?|transferred to|purchase|payment to|spent|you made a|transaction (?:with|at|of)|pos transaction|payment of|was used (?:for|at|to pay))\b/i],
  // v9.0 (the notifications bank: an Uber receipt "Your trip total: EGP 85.40" was not read): a ride / order receipt's total was paid
  ["out", /\b(trip total|ride total|your total|total charged|total paid|amount charged|order total|fare total)\b/i],
  ["in",  /\b(received|credited|deposit(ed)?|refund(ed)?|you have received)\b/i],
  ["out", W("débité|débitée|payé|paiement|achat|prélèvement|retrait|virement émis|cargo|cargado|pagado|pagaste|compra|retiro|débito|debitado|pago con|pagamento|saque|pix enviado|transferência enviada|belastet|bezahlt|zahlung an|abbuchung|lastschrift|abgehoben|kartenzahlung|harcama|ödeme|çekildi|tahsil edildi|gönderildi|pembayaran|pembelian|tarik tunai|transfer keluar|addebitato|addebito|pagato|acquisto|prelievo|afgeschreven|betaald|списан[оа]?|оплата|покупка|снятие|zapłacono|płatność|obciążenie|支付|付款|消费|支出|결제|출금|支払|ご利用")],
  ["in",  W("crédité|créditée|reçu|remboursement|dépôt|abonado|recibido|recibiste|abono|depósito|reembolso|creditado|recebido|recebeu|estorno|gutgeschrieben|erhalten|eingang|gutschrift|rückerstattung|yatırıldı|alındı|iade|diterima|masuk|pengembalian dana|accreditato|ricevuto|rimborso|bijgeschreven|ontvangen|зачислен[оа]?|поступление|получен[оа]?|возврат|wpłata|uznanie|收到|入账|到账|退款|입금|入金|返金")],
  // Then prepositions — but "من حسابك/حسابي" (from YOUR/MY account) is money
  // leaving, while a bare "من <name>" is money arriving.
  ["out", /من\s+حساب(ك|ي|نا)/],
  ["out", /(إلى|الى)\s*\S/],
  ["in",  /(إليك|اليك)/],
  ["in",  /من\s+(?!حساب)\S/],
  // Last resort: a transfer with no other clue at all.
  ["out", /\b(transfer)\b/i],
  ["out", /تحويل/],
];

// Amount. The trick is that a payment message contains several numbers —
// the amount, the remaining balance, a reference, a date, a phone. Candidates
// are scored by what sits next to them, and a "balance" number is pushed down
// hard because mistaking it for the amount is the classic failure.
// v6.27: every common way of writing a number — 1,500.00 · 1.500,00 · 1 500,00 · 1'500.00 · 1,23,456.00 (India) · 12,50
// v10.9.12 REPAIR P1 (tests/adverts/gen.mjs: "on 15/11 at 1:23\n120 EGP was charged" was read as 23,120): the minutes of a time never
// start an amount — a number right after "h:" is not a candidate (the space-grouped thousands "23 120" glued the time to the amount)
const AMOUNT_RE = /(?:^|[^\d.,:])((?:\d{1,2}(?:,\d{2})+,\d{3}|\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:[ '’]\d{3})+|\d+)(?:[.,]\d{1,3})?)(?=[^\d]|$)/g;
const NEAR_AMOUNT = /(\b[A-Z]{3}\b|[$€£¥₹₺₽₩₦₱฿₫৳₪₴₵]|R\$|zł|Kč|جنيه|ج\.?م|ريال|درهم|دولار|دينار|يورو|مبلغ|amount|bedrag|montant|importe|monto|valor|betrag|tutar|jumlah|nominal|importo|сумма|kwota|金额|금액|金額|بمبلغ|قيمة)/i;
const NEAR_BALANCE = /(balance|available|avl\.? ?bal|\bbal\b|solde|saldo|disponible|disponível|disponibile|kontostand|verfügbar|bakiye|kullanılabilir|остаток|доступно|余额|잔액|残高|رصيد|الرصيد|المتاح|المتبقي)/i;
const NEAR_REF = /(ref|reference|transaction\s*(?:no|id|#|ref|number)|txn|réf|referencia|referência|referenz|riferimento|işlem no|no\.? ?ref|рнн|номер|رقم|مرجع|العملية|المرجعية|order(?!\s*(?:total|amount|value|sum))(?:\s*(?:no|number|#|id))?\.?\s*[A-Z]{0,3}|invoice\s*(?:no|#)\.?\s*[A-Z]{0,3}|طلب رقم|call|hotline|اتصل(?:\s*بـ?)?|للاستفسار|برجاء الاتصال)/i;   // v10.2: "call 19666" is not the amount;: "Order no. N6731580" was read as the amount

/** "1.500,00" → 1500 · "12,50" → 12.5 · "1,23,456" → 123456 · "150.000" → 150000 — but "12.500" KWD → 12.5 (3 decimals). */
function payNumber(raw, cur) {
  const s = String(raw).replace(/[ '’]/g, "");
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  if (last < 0) return Number(s);
  const sep = s[last], tail = s.length - last - 1, once = s.indexOf(sep) === last;
  let dec = tail <= 2;
  if (tail === 3 && cur === "TND" && sep === "," && once) return Number(s.replace(",", "."));   // "85,500 TND" (French style, millimes)
  if (tail === 3 && cur === "TND" && sep === "," && once && /^\d{1,3}(?:\.\d{3})+$/.test(s.slice(0, last))) return Number(s.slice(0, last).replace(/\./g, "") + "." + s.slice(last + 1));   // "1.716,000 TND"
  // v9.9.17: "BHD 2,983.250", «2,004.250 د.ك» — thousands with a comma AND three decimals (the comma used to switch the decimals off → 2,983,250)
  if (tail === 3) dec = once && sep === "." && !!cur && THREE_DEC.test(cur) && (!/,/.test(s.slice(0, last)) || /^\d{1,3}(?:,\d{3})+$/.test(s.slice(0, last)));
  if (dec) return Number(s.slice(0, last).replace(/[.,]/g, "") + "." + s.slice(last + 1));
  return Number(s.replace(/[.,]/g, ""));
}

function payAmount(text, home) {
  const t = payNormalize(text), cur = payCurrency(text, home);
  const cands = [];
  let m;
  AMOUNT_RE.lastIndex = 0;
  while ((m = AMOUNT_RE.exec(t)) !== null) {
    const raw = m[1];
    let val = payNumber(raw, cur);
    if (!isFinite(val) || val <= 0) continue;
    const at = m.index + m[0].indexOf(raw);
    const before = t.slice(Math.max(0, at - 28), at);
    const after = t.slice(at + raw.length, at + raw.length + 28);
    if (/^(?:st|nd|rd|th)\b/i.test(after)) continue;   // (an ordinal — "2nd payment 300", "the 1st" — is never the amount)
    // REPAIR P2 (the sentence bank: "3atet Sara 1500" was read as 3): a single 2 / 3 / 5 / 6 / 7 / 8 / 9 glued to the letters of a word
    // is a Franco letter (3atet = عطيت, 7aga, 2abadt), never an amount — a unit glued on ("3k", "5pm", "2nd", "3kg", "9egp") stays a number
    if (/^[235-9]$/.test(raw) && !/[\p{L}\d]$/u.test(before) && /^[a-z]{2,}/i.test(after) && !/^(?:k|m|bn|mn|st|nd|rd|th|am|pm|kg|gm?|ml|mb|gb|hrs?|mins?|egp|le|usd|eur|gbp|sar|aed|x|pounds?|dollars?)\b/i.test(after)) continue;
    // v9.9.15 (the 10,000-sentence run): "spent 2k on rent", "2 thousand", «٣ الاف», «2 مليون» were read as 2 / 3
    { const mul = /^\s?(k|thousand|grand|الف|ألف|الاف|آلاف|ألاف)(?![\p{L}])/iu.test(after) ? 1e3 : /^\s?(m|mn|million|مليون)(?![\p{L}])/iu.test(after) ? 1e6 : 1;
      if (mul > 1 && val < 1e4) val = Math.round(val * mul * 100) / 100; }
    const ctx = before + " " + after;

    let score = 0;
    if (NEAR_AMOUNT.test(ctx)) score += 5;
    // A number sitting right after "balance"/"الرصيد" is not the amount. The
    // penalty is heavy enough that a message containing ONLY a balance yields
    // no amount at all, rather than proposing to move the balance.
    // v10.9 (real SMS: «رصيدك 5000 جم. تم إيداع 150 جم» — the 150 was punished for the balance word of the sentence before): only
    // the words since the last sentence end count; «رصيد حسابك في فودافون كاش الحالي 4221.58» — "الحالي / الجديد" is the balance too
    const bSeg = before.split(/[.،;\n!](?=\s)|\.\s/).pop();
    if (NEAR_BALANCE.test(bSeg)) score -= 14;
    if (/(?:الحالي|الحالى|الجديد|المتبقي)\s*:?\s*$/.test(before) && /رصيد/.test(t.slice(Math.max(0, at - 60), at))) score -= 14;
    // a fee next to a purchase ("fees EGP 15.00 and purchase EGP 300.00", «مصاريف الخدمة 1 جنيه») is not the payment
    if (/(?:fees?|charges?|commission|رسوم|مصاريف|عموله|عمولة)[^\d]{0,14}$/iu.test(before)) score -= 6;
    if (NEAR_BALANCE.test(after.split(/[.،;\n!](?=\s)|\.\s/)[0])) score -= 3;
    // v10.9.12 REPAIR P1 (tests/adverts/gen.mjs: "charged EGP 150 at CARREFOUR … get 20% off" was read as 20): a percentage is never the amount
    if (/^\s?[%٪]|^\s?(?:percent|per cent|بالمية|بالمائة|في المية)(?![\p{L}])/iu.test(after)) continue;
    // …and a number glued to letters is a code, not money: "SAVE20", "EID50", "NEW100" (a currency glued on — "LE450", "EGP800" — stays)
    // (only a real code: 4+ letters "SAVE20", or 3 that are no currency "EID50"; "Rp69.955", "R2,292", "RM45", "Rs500", "EGP800" are money)
    if (/[A-Za-z]{4,}$/.test(before) || (/(?<![A-Za-z])[A-Za-z]{3}$/.test(before) && !/(?:EGP|USD|EUR|GBP|SAR|AED|KWD|QAR|BHD|OMR|JOD|TRY|INR|IDR|MYR|ZAR|NGN|KES|PKR|BDT|CNY|RMB|JPY|KRW|THB|VND|PHP|BRL|MXN|RUB|CHF|CAD|AUD|LKR|MAD|TND|DZD|LBP|IQD|SDG|ETB|GHS|TZS|UGX|IRR|AFN|KSH|TSH|USH|SHS|DHS|PHP|RPS)$/i.test(before)) && !/(?:Kshs?|TShs?|UShs?|Dhs|Php|Rp|RM|Rs|TL|SR|QR|KD|BD|JD)$/i.test(before)) continue;   // (v10.9.8: a balance in the NEXT sentence says nothing about this number)
    // v10.9.13 (tests/subslist/gen.mjs: Spotify's real bank descriptor "Spotify P0F2A" was read as a 2 EGP charge): a digit inside a
    // code of letters and digits — a letter right before it AND right after it ("P0F2A", "X9Y") — is never an amount
    if (/[A-Za-z]$/.test(before) && /^[A-Za-z]/.test(after) && !/^(?:k|m|bn|mn)\b/i.test(after)) continue;
    // reference numbers — v10.9 (real NBE SMS: «حسابكم رقم 0130 بمبلغ 3000.0 جم» lost its amount to the «رقم» of the account): only a
    // reference word with no other number between it and this one counts
    if (NEAR_REF.test(before.replace(/^[\s\S]*\d/, ""))) score -= 9;
    // v10.9: "iCloud+ 50 GB", "Google One (100 GB)", «باقة 10 جيجا», "a 6.7-inch", "5000 mAh" — a size is not the price
    if (/^\s?(?:gb|mb|tb|kb|gbps|mbps|ghz|mhz|mp|mah|wh|kwh|inch(?:es)?|cm|mm|ml|kg|جيجا|ميجا|تيرا|جيجابايت|ميجابايت|بوصه|بوصة|مللي)/iu.test(after)) score -= 12;
    // v10.9 (the HARD run: SBI's "A/C X1234 debited by 296 … SMS BLOCK 1234 to 9223008333" read 1234): the number right after the
    // money verb is the payment; a number in an instruction ("SMS BLOCK 1234", "call 19666", «اتصل 19623») is not
    if (/(?:debited by|credited by|debited with|credited with|debited for|charged|withdrawn|spent|paid|purchase of|بمبلغ|بقيمة|مبلغ|خصم|سحب|ايداع|إيداع|دفع)\s*(?:[A-Z]{3}|Rs\.?|INR|جنيه|ج\.م)?\s*$/i.test(before)) score += 4;
    // v10.9.12 REPAIR P1: "Transaction approved: EGP 800", "Order total: 450", "Amount: 99", "renewed for 295", "Total 120" — the number after them is the payment
    if (/(?:transaction (?:approved|successful|completed)|order total|total(?: paid| charged| amount)?|amount(?: charged| paid)?|renewed (?:for|at|successfully)|purchase)\s*:?\s*(?:[A-Z]{3}|L\.E\.?|LE|US\$|E£|Rs\.?|جنيه|ج\.م)?\s*$/i.test(before)) score += 4;
    if (/(?:\bsms|\bsend|\bblock|\bstop|\bcall|\bdial|\bhelpline|اتصل|ارسل|أرسل|للاستفسار|خدمة العملاء)\s*(?:[A-Z]+\s+)?$/i.test(before)) score -= 8;
    // v10.9: a product's number — "Microsoft 365", "iPhone 15", "Galaxy S24", "PS5", "Windows 11" — is its name, not the price
    if (/(?:microsoft|office|xbox|windows|iphone|ipad|galaxy|pixel|playstation|ps|redmi|honor|huawei|oppo|vivo|realme|macbook|airpods|series|model|version|ios|android)\s?[a-z]?$/i.test(before) && !/^\s?(?:[A-Z]{3}\b|جنيه|ج\.م|جم|\$)/.test(after)) score -= 9;
    // "APR 14, 2026" / "on 14 NOV": a day next to a month name (any case) is a date, not money
    if (val <= 31 && !/[.,]\d{2}$/.test(raw) && (/(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*$/i.test(before) || /^\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(after))) score -= 10;
    if (/[.,]\d{2}$/.test(raw)) score += 3;            // 1,500.00 / 12,50 look like money
    if (/[,. '’]\d{3}/.test(raw)) score += 2;
    if (raw.replace(/[^\d]/g, "").length >= 9 && !/[,. '’]\d{3}/.test(raw)) score -= 9;   // phone / reference length (not 1,250,000.00)
    if (/^(19|20)\d{2}$/.test(raw) && /[\/.-]\s*$|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s*$/i.test(before)) score -= 8;   // a year
    if (/^0/.test(raw)) score -= 4;                     // leading zero: phone number
    if (/\d:\s?$/.test(before) || /^\s?:\d/.test(after)) score -= 8;   // v10.2: a time (18:36) is not the amount
    if (/^[-\/.]\d{1,2}[-\/.]\d{1,2}/.test(after) && /^(?:19|20)\d{2}$/.test(raw)) score -= 12;   // v10.2: the year of 2026-07-26 is not the amount
    // v9.9.16 (the world corpus): "A/c **3545", "card ending 4521", "kart 1234", «بطاقة *4321», "Acct XX789" — a tail is not money
    if (/(?:a\/c|acc(?:oun)?t|acct?|card(?:\s+no\.?)?|ending|ends? (?:in|with)|biten|nolu|kart\w*|rek(?:ening)?|conto|carta|tarjeta|terminaci[oó]n|cuenta|compte|carte|konto|cheq|بطاقة|بطاقتك|حساب\w*|المنتهي[ةه]?\s*(?:ب|بـ|برقم)\s*|المنتهي[ةه]?|ينتهي\s*(?:ب|بـ)|رقم\s+(?:الحساب|البطاقة|المحفظة))[\s.:#-]*[xX*•.]*\s*$/iu.test(before) || /[*•xX]{1,6}\s?$/.test(before.slice(-7))) score -= 12;
    if (/(?:avl\.?|avail(?:able)?|limit|lmt|kullan[ıi]labilir|bakiye|saldo|solde|kontostand|رصيد|الرصيد|المتاح|المتوفر|\bbal\b)[^\d]{0,22}$/iu.test(before) && !/شحن\s+رصيد\s*$/.test(before)) score -= 10;   // (v10.9.8: «شحن رصيد 100» — the 100 is the top-up, not a balance)
    if (/شحن\s+(?:رصيد|كارت|باقة)\s*$/.test(before)) score += 4;
    if (/^\s*(?:today|so far|this (?:week|month))\b/i.test(after) && /spent\s[^\d]{0,6}$/i.test(before)) score -= 6;   // "You've spent £48.20 today"
    // the number that TOUCHES a currency is the amount ("Rs 2500.00", "245,90 TL", «45.00 ر.س») — a date or a count beside it is not
    if (/(?:(?<![A-Za-z])(?:(?!ATM|POS|REF|PIN|OTP|TXN|ACC|NUM|SMS|VAT|ID\b|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]{3}|Rs|Rp|RM|R|N|Dhs?|L\.E\.?|LE)|R\$|[$€£₹₺₦¥])\s?$/.test(before) || /^\s?(?:[A-Z]{3}(?![A-Za-z])|TL\b|DHS?\b|DT\b|DA\b|€|ر\.\s?[سقع]|د\.\s?[كبأإ]|جنيه|ريال|درهم|دينار|ج\.م|جم(?![\u0621-\u064A])|ج(?![\u0621-\u064A]))/.test(after)) score += 4;
    if (/^[.\/-]\d{1,4}(?!\d)/.test(after) && val <= 31 || /\d[.\/-]$/.test(before) && val <= 2100 && !/[.,]\d{2}$/.test(raw)) score -= 8;   // a piece of a date: 10-11-26, 10.11.2026
    if (!cands.length) score += 0.5;                    // …and of two equal candidates, the first written is the payment
    // v9.9.15: a day of the month ("on 20 December", «يوم 20 ديسمبر») or a count of minutes / nights / people is not an amount
    if (/^\s*(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|^\s*(?:يناير|فبراير|مارس|ابريل|أبريل|مايو|يونيو|يونيه|يوليو|يوليه|اغسطس|أغسطس|سبتمبر|اكتوبر|أكتوبر|نوفمبر|ديسمبر)/i.test(after) && val <= 31) score -= 8;
    if (/^\s*(?:min(?:ute)?s?|hours?|hrs?|days?|nights?|weeks?|months?|years?|km|people|persons?|adults?|guests?|pages?|دقيقه|دقيقة|دقايق|ساعه|ساعة|ساعات|يوم|ايام|أيام|ليله|ليلة|ليالي|اسبوع|أسبوع|شهر|شهور|سنه|سنة|سنين|كيلو|افراد|أفراد)(?![\p{L}])/iu.test(after) && !NEAR_AMOUNT.test(before)) score -= 8;
    cands.push({ value: val, raw, score, ctx: (before + raw + after).trim() });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => b.score - a.score || b.value - a.value);
  return cands[0].score > -3 ? cands[0] : null;
}

function payCurrency(text, home) {
  const t = payNormalize(text);
  for (const [code, re] of CURRENCIES) if (re.test(t)) return code;
  for (const [re, family] of AMBIGUOUS) if (re.test(t)) return home && family.includes(home) ? home : family[0];
  return null;
}

// v10.2 (the HARD run: «تم أيداع» was missed): أ / إ / آ / ا are written for each other — every word is also checked with one alef,
// so a rule that knows «ايداع» or «إيداع» knows «أيداع» too (the same for every word, not one at a time)
const alef = (s) => s.replace(/[أإآ]/g, "ا");
function payDirection(text) {
  const t = payNormalize(text), ta = alef(t);
  for (const [dir, re] of DIRECTION) if (re.test(t) || re.test(ta)) return dir;
  // v6.10 — a plain note: "+250 EGP from my cousin", "-80 EGP to the shop". Strict on purpose: a phone number
  // ("+20 100 123 4567"), a sum ("… + 14% VAT"), "Convert 500 USD to EGP" or "at 9 to call Ahmed" are NOT payments.
  if (/^\s*\+(?:\d{1,3}(?:,\d{3})+|\d{1,9})(?:\.\d+)?(?![\d%])(?!(?:\s+\d+){2,})(?!\s*%)/.test(t)) return "in";
  if (/^\s*[-−–](?:\d{1,3}(?:,\d{3})+|\d{1,9})(?:\.\d+)?(?![\d%])(?!\s*%)/.test(t) && payCurrency(text)) return "out";
  // from / to count only right after the amount (and a currency): "250 EGP from …", "80 جنيه إلى …"
  const CUR_OR_LANG = "(?:[A-Z]{3}\\b|dollars?|pounds?|euros?|arabic|english|french|turkish|german|spanish)";
  if (payCurrency(text)) {
    if (new RegExp("\\d[\\d,.]*\\s*(?:[A-Za-z]{3}|جنيه|دولار|ريال|درهم|[$€£₹¥₺₽₩])?\\s+(?:from|من)\\s+(?!" + CUR_OR_LANG + ")\\S", "i").test(t)) return "in";
    if (new RegExp("\\d[\\d,.]*\\s*(?:[A-Za-z]{3}|جنيه|دولار|ريال|درهم|[$€£₹¥₺₽₩])?\\s+(?:to|إلى|الى)\\s+(?!" + CUR_OR_LANG + ")\\S", "i").test(t)) return "out";
  }
  return null;
}

function payRef(text) {
  const t = payNormalize(text);
  const m = t.match(/(?:ref(?:erence)?|txn|transaction|رقم العملية|الرقم المرجعي|مرجع)\D{0,6}([A-Z0-9-]{6,})/i);
  return m ? m[1] : null;
}

// v6.27: day-first unless the person's region writes month-first (US, Philippines…) — or the numbers say so (13/02 is
// day-first anywhere, 02/13 month-first anywhere).
function payDate(text, now, order) {
  const t = payNormalize(text);
  let m = t.match(/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]).getTime();
  m = t.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    let d = +m[1], mo = +m[2];
    if (mo > 12 || (order === "mdy" && d <= 12)) { d = +m[2]; mo = +m[1]; }
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return new Date(y, mo - 1, d).getTime();
  }
  return now || Date.now();
}

// The counterparty. Patterns only — a name invented by a model and written
// into a ledger is a lie that persists.
// v6.10 — "from my cousin Youssef", "to my brother Ahmed", "من ابن عمي يوسف": the person is the party,
// the relation is kept for the note (the user picks gift / repayment / loan — it is not guessed).
const REL_EN = "cousin|brother|sister|father|dad|mother|mom|mum|uncle|aunt|friend|neighbou?r|boss|colleague|son|daughter|wife|husband|partner|client|customer";
const REL_AR = "ابن عمي|ابن عمتي|ابن خالي|ابن خالتي|بنت عمي|بنت خالتي|اخويا|أخويا|اختي|أختي|أبويا|ابويا|امي|أمي|عمي|خالي|خالتي|عمتي|صاحبي|جاري|زميلي|صديقي|مراتي|جوزي|ابني|بنتي|عميلي";
const REL_RE = [
  new RegExp("(?:to|from)\\s+my\\s+(" + REL_EN + ")\\s+([A-Z][A-Za-z'’-]+(?:\\s+[A-Z][A-Za-z'’-]+)?)", "i"),
  new RegExp("(?:إلى|الى|ل|من)\\s*(" + REL_AR + ")\\s+([ء-ي]+|[A-Z][A-Za-z'’-]+)"),
];
function payRelation(text) {
  const t = payNormalize(text).replace(/\s+/g, " ");
  for (const re of REL_RE) {
    const m = t.match(re);
    if (m && m[2] && m[2].length >= 2 && !PARTY_STOP.test(m[2])) {
      const name = m[2].replace(/^[a-z]/, (c) => c.toUpperCase());
      return { party: name, relation: m[1].toLowerCase() };
    }
  }
  return null;
}

const PARTY_RE = [
  // v10.9.12 REPAIR P1 (the money audit: «تم تحويل 500 جنيه إلى حساب أحمد علي» had no payee → the note said "InstaPay", two transfers to two
  // people became "Charged twice at Instapay"; «من حسابكم … عملية شراء من سعودي ماركت» named «حسابكم»): the payee after «إلى حساب»,
  // a shop after «شراء من / لدى», after «لصالح», and "to the account of …"
  /(?:[إأا]لى|الي|ل)\s*حساب\s+(?!(?:ك|كم|ي|نا)(?![ء-ي]))((?:[ء-يA-Za-z'’-]+\s*){1,4})/,
  /شراء\s+(?:من|لدى|لدي|عند|في)\s+((?:[ء-يA-Za-z0-9'’&.-]+\s*){1,3})/,
  /(?:حسابك|حسابكم|محفظتك|بطاقتك|بطاقتكم)\s+من\s+((?:[ء-يA-Za-z'’-]+\s*){1,4})/,   // «… إلى حسابك من أحمد علي» — who sent it
  /لصالح\s+((?:[ء-يA-Za-z0-9'’&.-]+\s*){1,3})/,
  /\bto (?:the )?account of\s+((?:[A-Za-z'’-]+\s*){1,4})/i,
  /\b(?:chez|bei|presso|bij)\s+([A-Z][A-Za-z0-9'’&-]+(?:\s+[A-Z][A-Za-z0-9'’&-]+){0,3})/,
  // persona 4 (a bank SMS shared to Attune): «… من حسابك بطاقة رقم **1234 لدى كارفور في 28/10» — the shop follows «لدى» / «عند»
  /(?:لدى|لدي|عند)\s+((?:[ء-يA-Za-z0-9'’&-]+\s*){1,3})/,
  // A Latin name inside an Arabic sentence is the ordinary InstaPay case, and
  // it is followed by an Arabic word rather than punctuation — so the list of
  // terminators has to include those words.
  /(?:\b(?:to|TO|To|from|FROM|From)\b|[إأا]لى|من)\s+((?:[A-Z][A-Za-z'’-]+\s*){1,4})/,   // (v10.9.8: «ألى», and a bank that writes in CAPITALS)
  /(?:[إأا]لى|من)\s+((?:[ء-ي]+\s*){1,4})/,
  /(?:\b(?:at|AT|At)\b|في)\s+([A-Z][A-Za-z0-9'’&-]+(?:\s+[A-Z][A-Za-z0-9'’&-]+){0,3})/,
];
// Words that are grammar, not a counterparty. "من حسابك" means "from your
// account" — writing "حسابك" into the ledger as the person you paid is the
// kind of small wrongness that makes a user stop trusting the whole feature.
const PARTY_STOP = /^(egp|usd|eur|sar|aed|gbp|kwd|qar|arabic|english|حساب|حسابك|حسابكم|حسابي|حسابنا|بطاقة|بطاقتك|بطاقتكم|محفظة|محفظتك|محفظتي|رصيد|الرصيد|account|your account|wallet|balance|ref|reference)$/i;
// Trailing fragments the greedy capture can pick up.
const PARTY_TRIM = /\s+(?:(on|at|ref|reference|successfully|via)\b|(في|بتاريخ|رقم|بنجاح|عبر|بقيمة|بمبلغ|بطاقة|ببطاقة|بطاقتك|يوم|الرصيد|رصيدك|برجاء|لو|من|المنتهي|المنتهية|شكرا|شكراً)(?![ء-ي]))[\s\S]*$/i;   // v10.9.8: «إلى محمد سامي بنجاح» → «محمد سامي»   // (\b doesn't end an Arabic word: «كارفور في 28/10» kept «في»)

function payParty(text) {
  const t = payNormalize(text).replace(/\s+/g, " ");
  // v10.9.8 (new-user walk-through): cash from a machine is "ATM", never «ماكينة الصراف الآلي فرع» cut half-way
  if (/(?<![A-Za-z])ATM(?![A-Za-z])|ماكين[ةه] (?:ال)?صراف|(?:ال)?صراف (?:ال)?[آا]لي|cash withdrawal|سحب نقدي/i.test(t)) return "ATM";
  // (every match of each pattern, not only the first: «إلى حسابك من أحمد علي» — «إلى حسابك» is your own account, «من أحمد علي» the payer)
  for (const re of PARTY_RE) for (const m of t.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"))) {
    if (!m || !m[1]) continue;
    let name = m[1].trim().replace(PARTY_TRIM, "").replace(/[.,;:]+$/, "").trim();
    name = name.replace(/\s+\d[\d/\-.]*$/, "").trim();   // drop a trailing date or number
    if (name.length < 3) continue;
    if (/^\d+$/.test(name)) continue;
    if (PARTY_STOP.test(name) || PARTY_STOP.test(name.split(" ")[0])) continue;   // («حسابك بطاقة رقم» is still "your account")
    return name;
  }
  return null;
}

// The whole thing. Returns a PROPOSAL — never a posted transaction.
// A failed, declined, cancelled or reversed payment is not a payment. This is
// checked before anything else: proposing a transaction for money that never
// moved is the one error that silently corrupts a balance in the user's favour
// and is hardest to notice later.
const DECLINED = /\b(declined|failed|unsuccessful|cancell?ed|reversed|rejected|insufficient)\b|فشل|مرفوض|لم يتم|ملغا|ملغي|غير كاف|إلغاء|(?<![\p{L}])(refusée?|échouée?|annulée?|rechazad[oa]|fallid[oa]|cancelad[oa]|recusad[oa]|negad[oa]|abgelehnt|fehlgeschlagen|storniert|reddedildi|başarısız|ditolak|gagal|dibatalkan|rifiutat[oa]|annullat[oa]|отклонен[оа]?|失败|拒绝|거절|실패)(?![\p{L}])/iu;

function parsePayment(text, opts) {
  const o = opts || {};
  const src = String(text || "").trim();
  if (!src) return null;
  if (DECLINED.test(payNormalize(src))) {
    return { ok: false, declined: true, amount: null, currency: payCurrency(src),
             direction: null, party: null, ref: payRef(src), date: payDate(src, o.now, o.order),
             missing: ["this payment did not go through"], confidence: "low",
             source: src.slice(0, 1200) };
  }
  const amt = payAmount(src, o.home);
  const dir = payDirection(src);
  const cur = payCurrency(src, o.home);
  const rel = payRelation(src);
  const party = rel ? rel.party : payParty(src);
  const ref = payRef(src);
  const date = payDate(src, o.now, o.order);

  const missing = [];
  if (!amt) missing.push("amount");
  if (!dir) missing.push("direction");
  if (!cur) missing.push("currency");

  // Confidence is about what we can defend, not how the text felt.
  let confidence = "low";
  if (amt && dir && cur) confidence = party ? "high" : "medium";
  else if (amt && (dir || cur)) confidence = "low";

  return {
    ok: !!amt && !!dir,
    amount: amt ? amt.value : null,
    amountSource: amt ? amt.ctx : null,      // the text it was read from
    currency: cur, direction: dir,           // "in" adds, "out" deducts
    party, relation: rel ? rel.relation : null, ref, date,
    missing, confidence,
    source: src.slice(0, 1200),
    // Deliberately absent: account. The user picks it. A guessed account is
    // a wrong balance on two accounts at once.
  };
}

if (typeof module !== "undefined") module.exports = {
  parsePayment, payAmount, payDirection, payCurrency, payParty, payRef, payDate, payNormalize, payNumber,
};
