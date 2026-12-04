/* =========================================================================
   LOGTEXT — "write it and Yusr logs it"
   ---------------------------------------------------------------------------
   Ali (v6.13): "I want Yusr to be AI powered: I write to it, it understands
   and automatically logs everything." He types the way he talks:
     "lunch 150, taxi 60 and got my salary 30000"
     «فطار ٨٠ وبنزين ٥٠٠ امبارح وقبضت ١٢ ألف»
   and every item becomes a transaction.

   The same rules as PAYTEXT:
   1. EVERY AMOUNT MUST BE IN HIS WORDS. The model may sort and name things;
      a number it writes that is not in the text (or not "12 ألف" → 12000)
      is dropped and reported — never logged.
   2. CODE FIRST. The plain reader below works with no model at all (the
      model only makes the categories and notes better), so logging never
      waits on a model that is still loading.
   Pure, no DOM, no network. Tests: tests/unit/v714yusrlog.test.mjs.
   ========================================================================= */
import { fitItem } from "../moneycat.js";   // v10.8: his own categories named in the words + a clean note

const AR_DIGITS = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9", "٫": ".", "٬": "," };
export const normDigits = (s) => String(s || "").replace(/[٠-٩۰-۹٫٬]/g, (c) => AR_DIGITS[c]);

// Yusr's own category ids (BASE_CATS in index.new.html) and the words that point to each.
// (persona 9: «فول وطعمية» was a water bill — «مية» inside «طعمية»; short Arabic words now match only as whole words,
//  with و / ب / ال in front allowed)
export const CAT_WORDS = {
  food: /تورتة|تورته|كيكة|سوشي|حلويات|\b(sushi|cake|cakes|dessert|desserts|food|eating|lunch|dinner|breakfast|food|meal|restaurant|pizza|burger|shawarma|koshary|sandwich|snack|delivery|talabat|kfc|mcdonald'?s?)\b|غدا|غداء|عشا(?!ن)|عشاء|فطار|فطور|أكل|اكل|مطعم|بيتزا|برجر|شاورما|كشري|سندوتش|ساندوتش|طلبات|دليفري|\b(?:akl|a2l|ghada|8ada|3asha|fetar|fe6ar)\b|فول|طعمية|طعميه|فلافل|كبدة|كبده|حواوشي|مكرونة|مكرونه|فطير|كباب|كفتة|كفته/i,
  groceries: /\b(groceries|grocery|supermarket|market|vegetables|fruit|milk|bread|eggs|carrefour|spinneys|hyper)\b|بقال[ةه]|سوبر ?ماركت|خضار|فاكه[ةه]|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?لبن(?![ء-ي])|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?عيش(?![ء-ي])|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?بيض(?![ء-ي])|كارفور|هايبر/i,
  transport: /\b(transport|transportation|commute|taxi|uber|careem|didi|indrive|bus|metro|train|fuel|petrol|gas|benzine|parking|toll|car wash|ticket)\b|تاكسي|أوبر|اوبر|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?كريم(?![ء-ي])|ميكروباص|اتوبيس|أتوبيس|مترو|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?قطر(?![ء-ي])|بنزين|سولار|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?جاز(?![ء-ي])|ركنة|باركينج|كارتة|غسيل العربية|مواصلات/i,
  // (v10.9.13: "we" alone was the company WE — "how much did we spend this month?" became Bills; now only "WE internet / bill / recharge")
  bills: /\b(bill|bills|electricity|water|internet|wifi|phone|mobile|recharge|subscription|netflix|spotify|we (?:internet|bill|recharge|home|landline|space)|telecom egypt|vodafone|orange|etisalat|gas bill)\b|فاتورة|فواتير|كهرباء|كهربا|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?مية(?![ء-ي])|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?ماء(?![ء-ي])|انترنت|إنترنت|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?نت(?![ء-ي])|رصيد|شحن|اشتراك|نتفلكس/i,
  rent: /\b(rent|landlord|lease)\b|إيجار|ايجار|الإيجار|الايجار/i,
  shopping: /شاحن|بامبرز|حفاضات|كتب المدرسة|كراسات|ادوات مدرسية|أدوات مدرسية|لعب الاطفال|\b(charger|cables?|phone cover|phone case|diapers|pampers|nappies|school books|textbooks|stationery|notebooks|toys|shopping|clothes|shirt|shoes|jeans|dress|amazon|noon|jumia|bought|watch|bag)\b|تسوق|هدوم|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?لبس(?![ء-ي])|قميص|جزمة|كوتشي|بنطلون|فستان|أمازون|امازون|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?نون(?![ء-ي])|جوميا|اشتريت|شنطة|ساعة/i,
  health: /\b(health|medical|pharmacy|medicine|doctor|clinic|hospital|dentist|lab|x-?ray|gym|vitamins?)\b|صيدلية|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?دوا(?![ء-ي])|دواء|علاج|دكتور|طبيب|عيادة|مستشفى|دكتور سنان|تحاليل|أشعة|اشعة|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?جيم(?![ء-ي])/i,
  fun: /\b(entertainment|cinema|movie|game|games|playstation|outing|trip|concert|club|fun)\b|سينما|فيلم|(?<![ء-ي])(?:و|ب|ال|بال|وال|لل)?لعب(?![ء-ي])|بلايستيشن|خروجة|فسحة|رحلة|حفلة|نادي/i,
  coffee: /\b(coffee|tea|cafe|café|starbucks|latte|cappuccino|espresso|juice)\b|قهوة|شاي|كافيه|ستاربكس|لاتيه|عصير/i,
  gifts: /\b(flowers|bouquet|gifts|gift|present|eidiya|charity|donation|sadaqa)\b|هدية|هدايا|عيدية|صدقة|تبرع/i,
  salary: /\b(salary|paycheck|payroll|wage|wages)\b|مرتب|راتب|المرتب|الراتب|قبضت/i,
};
const INCOME = /\b(salary|paycheck|got paid|received|receive|earned|income|refund(ed)?|sold|bonus|commission|someone paid me|paid me|gave me|got \d+|got back)\b|قبضت|مرتب|راتب|استلمت|جالي|جاتلي|اخدت|أخدت|خدت|دخل|بعت|بيعت|ارتجعلي|رجعلي|عمولة|مكافأة|مكافاة|حد ادانى|اداني|ادّاني/i;
const EXPENSE = /\b(spent|paid|bought|cost|pay|for|da3et|dafa3t|dafa3et|saraft|sraft|shtaret|eshtaret)\b|صرفت|دفعت|اشتريت|دفعت|بـ|ب /i;

/** The money amounts written in one piece of text, with the multiplier words. "12 ألف" → 12000, "1.5k" → 1500. */
export function amountsIn(text) {
  const t = normDigits(text);
  const out = [];
  // v8.6: a Franco letter-digit inside a word ("da3et", "3ala", "7aga") is not an amount
  const re = /(?<![A-Za-z])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?![A-Za-z](?<![kKmM]))\s*(k|K|(?:ألف|الف|آلاف|الاف|مليون)(?![ء-ي])|thousand|million|m\b|M\b)?/g;   // v9.9.18: «950 الفطار» is 950, not 950,000
  let m;
  while ((m = re.exec(t))) {
    // v8.6: "1.500" / "12.000" written the European / Egyptian way is thousands (three digits after one dot), not 1.5
    let v = /^\d{1,3}(\.\d{3})+$/.test(m[1]) ? parseFloat(m[1].replace(/\./g, "")) : parseFloat(m[1].replace(/,/g, ""));
    const mul = m[2] || "";
    if (/^(k|ألف|الف|آلاف|الاف|thousand)$/i.test(mul)) v *= 1000;
    else if (/^(مليون|million|m)$/i.test(mul)) v *= 1e6;
    // a time ("at 5"), a date ("on the 3rd"), a count without money words is still money here: he is logging money
    out.push({ value: Math.round(v * 100) / 100, raw: m[0].trim(), at: m.index, end: m.index + m[0].length });
  }
  // v9.9.15 (the 10,000-sentence run: "paid 300 for 3 nights at the hotel" saved 3): when another number is there, a count of
  // nights / days / people / hours / km is not the amount
  const UNIT = /^\s*(?:nights?|days?|weeks?|months?|years?|hours?|hrs?|min(?:ute)?s?|people|persons?|adults?|guests?|km|kg|ليالي|ليله|ليلة|ايام|أيام|يوم|شهور|ساعات|ساعه|ساعة|افراد|أفراد|كيلو)(?![\p{L}])/iu;
  const keep = out.filter((x) => !UNIT.test(t.slice(x.end)));
  if (keep.length && keep.length < out.length) return keep;
  return out;
}

/** Split "lunch 150, taxi 60 and got salary 30000" into one piece per item. */
export function clauses(text) {
  const t = normDigits(text).replace(/\r/g, "");
  // v10.9.19: the Chinese / Japanese comma and list mark («午饭 15，打车 12», 「昼食 12、タクシー 18」) part items too
  return t.split(/\n|[;؛،，、；]|,(?!\d{3}\b)|\s+(?:and|then|also|plus|ثم|وبعدين|وكمان|كمان)\s+|\s+و(?=\s*\S*\s*\d)|\s+و(?=(?:قبضت|دفعت|صرفت|اشتريت|استلمت|جالي|اخدت|خدت|بنزين|تاكسي|اوبر|أوبر|غدا|عشا|فطار|قهوة|شاي)\b)/)
    .map((x) => (x || "").trim()).filter(Boolean);
}

/** "yesterday" / «امبارح» / "2 days ago" / «من يومين» / "on 3/10" → an ISO date, or null. */
export function dateIn(text, today) {
  const t = normDigits(text), d0 = new Date(today + "T12:00:00");
  const back = (n) => { const d = new Date(d0); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  if (/\b(day before yesterday)\b|أول امبارح|اول امبارح/i.test(t)) return back(2);
  if (/\byesterday\b|امبارح|أمس|امس/i.test(t)) return back(1);
  let m = /\b(\d{1,2}) days? ago\b|من (\d{1,2}) (?:أيام|ايام|يوم)/i.exec(t);
  if (m) return back(+(m[1] || m[2]));
  if (/من يومين/.test(t)) return back(2);
  // v8.6 (the 2-month test: "last friday paid 500 for the doctor" was dated today): last <weekday> / «الجمعة اللي فاتت»
  { const W = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, "الحد": 0, "الأحد": 0, "الاحد": 0, "الاتنين": 1, "الإثنين": 1, "التلات": 2, "الثلاثاء": 2, "الاربع": 3, "الأربعاء": 3, "الخميس": 4, "الجمعه": 5, "الجمعة": 5, "السبت": 6 };
    const lm = /\blast\s+(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i.exec(t) || /(الحد|الأحد|الاحد|الاتنين|الإثنين|التلات|الثلاثاء|الاربع|الأربعاء|الخميس|الجمعه|الجمعة|السبت)\s+(?:اللي\s+)?(?:فات|فاتت|الماضي|الماضية)/.exec(t);
    if (lm) { const w = W[lm[1].toLowerCase()]; let n = (d0.getDay() - w + 7) % 7; if (n === 0) n = 7; return back(n); }
    // REPAIR P3 (the sentence bank: "car wash 700 on Tuesday" was dated today): a spending said "on <weekday>" / «يوم التلات» is the
    // last such day — today when today is that day (something paid is in the past)
    const om = /\bon\s+(sun|mon|tue|wed|thu|fri|sat)[a-z]*day\b(?!s)/i.exec(t) || /^\s*(sun|mon|tue|wed|thu|fri|sat)[a-z]*day\s*[:,\-—]/i.exec(t) || /(?:^|\s)يوم\s+(الحد|الأحد|الاحد|الاتنين|الإثنين|التلات|الثلاثاء|الاربع|الأربعاء|الخميس|الجمعه|الجمعة|السبت)(?=$|[\s,،.!؟?\p{Extended_Pictographic}])/u.exec(t);   // ("on Saturday", "Saturday: car wash 700", «يوم السبت»)
    if (om && !/كل\s|\bevery\b/i.test(t)) { const w = W[om[1].toLowerCase()]; if (w != null) return back((d0.getDay() - w + 7) % 7); } }
  if (/\btoday\b|النهارده|انهارده|اليوم/i.test(t)) return today;
  m = /\b(?:on|يوم)\s+(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/i.exec(t);
  if (m) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : d0.getFullYear();
    const d = new Date(Date.UTC(y, +m[2] - 1, +m[1]));
    if (!isNaN(d)) return d.toISOString().slice(0, 10);
  }
  return null;
}

const NOT_TYPO = new Set(["charged", "charges", "charge", "debited", "credited", "balance", "account", "accounts", "purchase", "payment", "payments", "transaction", "approved", "available", "total", "order", "orders", "receipt", "invoice", "transfer", "transferred", "received", "refund", "refunded", "deposit", "withdrawal", "card", "cards", "ending", "amount", "limit", "dear", "customer", "thank", "thanks", "successful", "successfully", "your", "with", "from", "that", "this", "have", "been", "will", "date", "time"]);
// v10.9.19 C1A (the examples per country, tests/unit/v10919examples.test.mjs: «обед 150, такси 60», «almoço 15, táxi 12», «makan siang
// 15, taksi 12» were not recorded at all — no word in them was a known kind of spending): meals and rides in the other 18 languages.
// Words in scripts with spaces are whole words; Chinese / Japanese / Thai have no spaces, so there the word itself is enough.
const W_ = (list) => new RegExp("(?<![\\p{L}])(?:" + list + ")(?![\\p{L}])", "iu");
export const WORLD_CAT = {
  food: new RegExp(W_("almuerzo|comida|cena|desayuno|restaurante|déjeuner|dîner|petit[- ]déjeuner|resto|restaurant|mittagessen|abendessen|frühstück|essen|almoço|jantar|café da manhã|lanche|pranzo|colazione|ristorante|обед|ужин|завтрак|еда|ресторан|кафе|öğle yemeği|akşam yemeği|kahvaltı|yemek|restoran|makan siang|makan malam|sarapan|makan|दोपहर का खाना|रात का खाना|खाना|नाश्ता|دوپہر کا کھانا|کھانا|ناشتہ|ناهار|شام|صبحانه|رستوران|দুপুরের খাবার|খাবার|নাস্তা|chakula cha mchana|chakula|mgahawa|ăn trưa|bữa trưa|ăn tối|ăn sáng|점심|저녁|아침|식사").source + "|午饭|午餐|晚饭|晚餐|早餐|吃饭|昼食|ランチ|夕食|朝食|昼ご飯|อาหารกลางวัน|อาหารเย็น|อาหาร", "iu"),
  transport: new RegExp(W_("taxis?|táxi|taksi|такси|метро|автобус|métro|u-bahn|autobús|ônibus|autobus|otobüs|ojek|टैक्सी|ٹیکسی|تاکسی|ট্যাক্সি|teksi|xe ôm|택시").source + "|出租车|打车|タクシー|แท็กซี่", "iu"),
};
/** The category id for a piece of text (one of `ids`, else "other"). */
export function catOf(text, ids = Object.keys(CAT_WORDS).concat("other")) {
  for (const [id, re] of Object.entries(CAT_WORDS)) if (ids.includes(id) && re.test(text)) return id;
  for (const [id, re] of Object.entries(WORLD_CAT)) if (ids.includes(id) && re.test(text)) return id;
  // REPAIR P2 (tests/p2/gen.mjs: «الصيدليه» was Other, «الصيدلية» Health): ه / ة at a word's end and the alef forms are the same word —
  // the way people really type them
  { const v = String(text || "").replace(/ه(?=$|[\s,،.!؟?\d])/g, "ة").replace(/[أإآ]/g, "ا"), v2 = String(text || "").replace(/ة(?=$|[\s,،.!؟?\d])/g, "ه");
    for (const x of [v, v2]) if (x !== text) for (const [id, re] of Object.entries(CAT_WORDS)) if (ids.includes(id) && re.test(x)) return id; }
  // persona 1 ("spnt 200 on lunh"): a word one letter away from a category word ("lunh" → lunch, "texi" → taxi)
  const words = String(text || "").toLowerCase().match(/[a-z]{4,}/g) || [];
  // (v10.9.12 the money audit: "Your card was charged … at ZYXSHOP" was Shopping — "charged" is one letter from "charger". A bank's own
  // words are never a typo of a category word.)
  for (const w of words) if (!NOT_TYPO.has(w)) for (const [id, list] of CAT_LIST) if (ids.includes(id) && list.some((k) => k.length >= 4 && near1(w, k))) return id;
  return ids.includes("other") ? "other" : ids[0];
}
// the plain English words of each category (from CAT_WORDS), for the one-letter-off match above
const CAT_LIST = Object.entries(CAT_WORDS).map(([id, re]) => [id, ((re.source.match(/\\b\(([^)]*)\)\\b/) || [])[1] || "").split("|").filter((w) => /^[a-z]+$/.test(w))]);
function near1(a, b) {
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return d + (a.length - i) + (b.length - j) <= 1;
}
/** persona 1: the money verbs as people mistype them — "spnt", "payed", "boght" — and Franco «3ala» before a food word. */
export function fixTypos(text) {
  return String(text || "").replace(/\b(spnt|spnet|sepnt|spet|spemt|soent|spentt)\b/gi, "spent").replace(/\b(payed|paied|piad|pyd)\b/gi, "paid")
    .replace(/\b(boght|bougth|bougt|baught|brought(?= \d))\b/gi, "bought");
}

/** The account named in the text ("from the bank", «من الكاش»), matched against his account names. */
export function accountIn(text, accounts = []) {
  const t = String(text || "").toLowerCase();
  let best = null;
  for (const a of accounts) {
    const n = String(a || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
    if (n && n.length >= 2 && t.includes(n) && (!best || n.length > best.length)) best = a;
  }
  return best;
}

// (persona 1: notes kept "last friday", "da3et 3ala el", a "-" — the words that say when / paid are not what it was)
const noteOf = (clause, amountRaw) => clause.replace(amountRaw, " ").replace(/(^|\s)[-–−](?=\s|$)/g, " ")
  .replace(/\b(last|this|next) (sun|mon|tue|wed|thu|fri|sat)[a-z]*\b|\b(last|this) (week|month|night)\b|\b\d+ days? ago\b|\b(on )?(sun|mon|tues?|wed(nes)?|thu(rs)?|fri|satur)day\b/gi, " ")
  .replace(/(?<![\p{L}\p{N}_])(da3et|dafa3t|dafa3et|saraft|sraft|shtaret|eshtaret|3ala|3la|el|fe|f|b)(?![\p{L}\p{N}_])/giu, " ").replace(/(?<![\p{L}\p{N}_])(EGP|LE|L\.E\.?|pounds?|egp|usd|\$|sar|aed|جنيه|ج\.م|جم|ج|ريال|درهم|دولار)(?![\p{L}\p{N}_])/giu, " ")
  .replace(/(?<![\p{L}\p{N}_])(spent|paid|bought|for|on|today|yesterday|got|received|i|my|the|a)(?![\p{L}\p{N}_])|صرفت|دفعت|اشتريت|النهارده|امبارح|على|في|ب(?=\s)/giu, " ")   // (v10.9.19: whole words in every script — "öğle yemeği" was "öğ yemeğ")
  .replace(/\s+/g, " ").trim().slice(0, 80);

/**
 * Code-only reading → { items: [{ type, amount, cat, date, note, account }], skipped: [clause] }.
 * opts: { today: "YYYY-MM-DD", cats: [ids], accounts: [names] }
 */
export function readLocal(text, { today, cats, accounts = [] } = {}) {
  const items = [], skipped = [];
  const lead = normDigits(text).split(/\d/)[0];
  const whole = dateIn(lead, today);   // "yesterday: lunch 150, taxi 60" → both yesterday (only a date said BEFORE the first item)
  for (const c of clauses(text)) {
    const am = amountsIn(c).filter((a) => a.value > 0);
    if (!am.length) { if (/\p{L}/u.test(c)) skipped.push(c); continue; }
    // "taxi 60" → 60; "3 coffees 90" → the last number is the money
    const a = am[am.length - 1];
    const type = INCOME.test(c) && !/\b(paid for|spent)\b|صرفت|دفعت/i.test(c) ? "income" : "expense";
    const cat = type === "income" ? (CAT_WORDS.salary.test(c) && (cats || ["salary"]).includes("salary") ? "salary" : catOf(c, cats)) : catOf(c, cats);
    items.push({ type, amount: a.value, cat: type === "income" && cat !== "salary" && !(cats || []).includes(cat) ? "other" : cat,
      date: dateIn(c, today) || whole || today, note: noteOf(c, a.raw) || c.slice(0, 60), account: accountIn(c, accounts) || "", src: c });
  }
  return { items, skipped };
}

/** The model's instructions. The categories and accounts are his own. */
export function logPrompt(text, { today, cats = [], accounts = [], currency = "" } = {}) {
  return `Turn the user's note about money into transactions to log. Today is ${today}.${currency ? " Currency: " + currency + "." : ""}
Categories (use the id): ${cats.map((c) => (typeof c === "string" ? c : c.id + " = " + c.name)).join(", ")}.
${accounts.length ? "Accounts: " + accounts.join(", ") + ". Put the account only when the note names it." : ""}
Rules:
- One item per thing bought, paid or received. "lunch 150 and taxi 60" is TWO items.
- amount: exactly the number the user wrote for that item ("12 ألف" = 12000, "1.5k" = 1500). Never add, split or guess an amount; skip an item with no amount.
- type: "income" for money that came in (salary, got paid, sold, refund, قبضت, جالي), otherwise "expense".
- date: YYYY-MM-DD ("yesterday"/«امبارح» = the day before today); today when not said.
- note: 2–6 words in the user's language saying what it was.
Reply with ONLY this JSON: {"items":[{"type":"expense","amount":150,"cat":"food","date":"${today}","note":"lunch","account":""}]}

The user's note:
<<<
${String(text).slice(0, 2000)}
>>>`;
}

/** Every value an amount in the text may stand for (as written, and with its multiplier). */
function allowedAmounts(text) {
  const s = new Set();
  for (const a of amountsIn(text)) { s.add(a.value); const plain = parseFloat(normDigits(a.raw).replace(/,/g, "")); if (isFinite(plain)) s.add(plain); }
  return s;
}

/**
 * The model's reply, checked → { ok, items, warnings }. An item whose amount is not in the text is dropped
 * and named in `warnings`. When the model gave nothing usable, the code reading is used.
 */
export function parseLog(raw, text, opts = {}) {
  const { today, cats, accounts = [] } = opts;
  const ids = (cats || []).map((c) => (typeof c === "string" ? c : c.id));
  const local = readLocal(text, { today, cats: ids.length ? ids : undefined, accounts });
  let j = null;
  try { const m = String(raw || "").match(/\{[\s\S]*\}/); j = m ? JSON.parse(m[0]) : null; } catch (e) { j = null; }
  const allowed = allowedAmounts(text), warnings = [];
  let items = [];
  if (j && Array.isArray(j.items)) {
    for (const x of j.items.slice(0, 40)) {
      const amount = Math.round(Number(x && x.amount) * 100) / 100;
      if (!(amount > 0)) continue;
      if (!allowed.has(amount)) { warnings.push(`Skipped ${amount}${x.note ? " (" + String(x.note).slice(0, 30) + ")" : ""}: that number is not in what you wrote.`); continue; }
      const type = x.type === "income" ? "income" : "expense";
      const cat = ids.includes(x.cat) ? x.cat : catOf(String(x.note || ""), ids.length ? ids : undefined);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || "")) && String(x.date) <= today ? String(x.date) : today;
      const acc = accounts.find((a) => String(a).toLowerCase() === String(x.account || "").toLowerCase()) || "";
      items.push({ type, amount, cat, date, note: String(x.note || "").slice(0, 80), account: acc });
    }
    // the model may not drop a whole item the code clearly saw (e.g. it merged "taxi 60" into lunch)
    const used = items.map((i) => i.amount);
    for (const l of local.items) { const k = used.indexOf(l.amount); if (k >= 0) used.splice(k, 1); else items.push({ ...l, src: undefined }); }
  }
  if (!items.length) items = local.items.map((x) => ({ ...x, src: undefined }));
  // v10.8 (Ali: "… under masroof nada for shopping winter clothes" → Others): his own category named in the words + a clean note — each item
  // read against its own clause (found by its amount), or the whole text
  if (opts.ledger) { const left = local.items.slice(); items = items.map((x) => { const k = left.findIndex((l) => l.amount === x.amount); const src = k >= 0 ? left.splice(k, 1)[0].src : text; return fitItem(x, src || text, opts.ledger); }); }
  items = items.map(({ src, ...x }) => x);
  return items.length ? { ok: true, items, warnings, via: j && Array.isArray(j.items) ? "model" : "code" }
    : { ok: false, items: [], warnings, why: "No amount found. Write it like: lunch 150, taxi 60, got salary 30000." };
}

/** Is this a question to answer (not something to log)? "how much on food this week?", «كام صرفت النهارده». */
export function isQuestion(text) {
  const t = String(text || "").trim();
  if (/[?؟]\s*$/.test(t)) return true;
  return /^(how|what|when|which|where|why|did|do|does|is|are|show|list|tell|compare|كام|بكام|قد ايه|قد إيه|ازاي|إزاي|ايه|إيه|امتى|إمتى|فين|هل|وريني|ورّيني|اعرض|قولي|قوللي|مين)\b/i.test(t)
    || /^(كام|قد ايه|وريني)/.test(t);
}
