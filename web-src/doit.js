/* ---- v6.28 "Do it from Home" — type (or say) it once, it happens in the right tool (Ali: "when I'm too lazy to do anything I just
   type on the Home page 'I ate that for breakfast' and it happens in the food app — apply this for the whole app").
   CODE reads the sentence with each tool's own reader (no new guessing): food → Fit & Food (fitread.readMealText), money → Money
   (yusr/logtext.readLocal), a reminder / alarm / timer (actions.quickAction), a debt or installment → People & plans (life.parseLife),
   a deadline → Deadline Radar (deadlines.chatDeadlineIntent), water / weight / a workout → Fit, a dose taken / blood sugar → Family
   health, a period → Cycle, a note → Mind, a question about your own data → Ask your life. One sentence can do two things
   ("koshary for lunch, 80 pounds" → Fit AND Money). Anything else goes to Chat, as before.
   understand(text, ctx) → { actions: [{ kind, ... }], ask?: answer, chat?: true }   (pure)
   apply(action, stores, ctx) → { stores: { key: newValue }, done: { en, ar }, open }   (pure; the page writes the keys, keeps the old
   values for Undo, and does what code can't do alone: schedule a reminder, file a note in Mind, log a period).
   Tests: tests/unit/v731doit.test.mjs, tests/e2e_v731doit.py.                                                                    */
import { tidyOrder } from "./askwords.js";   // REPAIR P2
import { sameService } from "./services.js";   // REPAIR P1
import { ungroup } from "./numfmt.js";
import { fitItem, catNamed, saidAsCategory, SPENT, francoSafe } from "./moneycat.js";   // v10.8: his own categories named in the sentence + a clean note   // v10.8: "12.000" / "12 000" = twelve thousand
import { numWords, notSpent, splitOrders, tidy } from "./sense.js";   // v9.9.17
import { tr } from "./i18n.js";
import { readMealText } from "./fitread.js";
import { makerOf } from "./makers.js";
import { readLocal, CAT_WORDS, WORLD_CAT, catOf, fixTypos, isQuestion } from "./yusr/logtext.js";
import { potIntent, addPot, loadPots, planMonth, POTS_KEY } from "./planner.js";
import { morningCard } from "./morning.js";
import { billsIntent, billsAnswer } from "./bills.js";
import { familyIntent, addItems as famItems, addExpense as famExpense, balances as famBalances, listNow as famList, FAMILY_KEY } from "./family.js";
import { quickAction, looksLikeAction } from "./actions.js";
import { chatLifeIntent, splitOf, addCommitment, scheduleOf, payAmount, togglePaid, progressOf, amountsIn } from "./life.js";
import { subPay } from "./subpay.js";
import { chatDeadlineIntent, addDeadline } from "./deadlines.js";
import { EXERCISES, burned, today as fitToday } from "./fit.js";
import { markTaken, addGlucose, addBloodPressure, bpLevel, isInsulin, isoDay } from "./care.js";
import { appendToLedger } from "./paylog.js";
import { chatAsk, askLife } from "./lifeask.js";
import { homeCurrency } from "./locale.js";
import { savedCountry } from "./country.js";
import { missingAmounts } from "./numguard.js";
import { editIntent, applyEdit, editDone } from "./lifeedit.js";
import { readTeach, applyTeach, understood as teachLine, loadTeach } from "./noteteach.js";
import { loadDir } from "./entities.js";
import { loadWatch, newRule } from "./watch.js";

const AR_D = "٠١٢٣٤٥٦٧٨٩";
const latin = (s) => String(s || "").replace(/[٠-٩]/g, (d) => AR_D.indexOf(d)).replace(/٫/g, ".");
const fold = (s) => latin(s).replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة(?=\s|$)/g, "ه").toLowerCase();
const num = (v) => (Math.round(v * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });

// ---- the words ----------------------------------------------------------------------------------------------------------------------
const QUESTION = /[?؟]\s*$|^(how|what|who|when|which|where|why|is|are|did|do|does|can|should|show|list|tell me)\b|^(كام|ايه|إيه|مين|امتى|إمتى|امتي|فين|هل|ليه|ازاي|إزاي)(?![؀-ۿ])/i;
const EAT = /\b(ate|eat|eaten|had|have|having|breakfast|lunch|dinner|supper|snack|drank|ate for)\b|اكلت|أكلت|كلت|فطرت|اتغديت|اتعشيت|فطار|فطاري|غدا|غدايا|عشا|عشايا|سناك|تصبيره/i;
const MEAL_OF = [["breakfast", /\bbreakfast\b|فطار|فطرت|الصبح/i], ["lunch", /\blunch\b|غدا|اتغديت|الضهر|الظهر/i], ["dinner", /\b(dinner|supper)\b|عشا|اتعشيت|بالليل/i], ["snacks", /\bsnacks?\b|سناك|تصبيره/i]];
const MONEY_VERB = /\b(spent|spend|paid|pay|bought|buy|cost|costs|received|got paid|got|earned|salary|refund|sold|transferred|sent|da3et|dafa3t|dafa3et|saraft|sraft|shtaret|eshtaret|2abadt|abadt|3atet|a3tet|edeet|edet|eddet)\b|صرفت|دفعت|اشتريت|بكام|قبضت|المرتب|مرتبي|استلمت|حولت|بعت فلوس|اخدت فلوس|عطيت|اديت|ادّيت|إديت|إدّيت|أديت|أدّيت|\bgave\s+(?!me\b|him a\b|her a\b|up\b|it\b|a\b)[\p{L}@"“'][\p{L}"”'’-]*\s+(?:(?:egp|le|l\.e\.?)\s*)?[\d٠-٩][\d٠-٩,.]*[\d٠-٩]/iu;   // (REPAIR P2: "gave Hana 1000 tonight" — never "gave me a call at 5")
const CURRENCY = /\b(egp|le|l\.e|pounds?|usd|dollars?|eur|euros?|sar|riyals?|aed|dirhams?|kd|qr)\b|\$|€|£|جنيه|جنية|ج\.م|ريال|درهم|دولار|يورو/i;
const WATER = /(\d+(?:\.\d+)?|a|an|one|two|three|four|five|half|كوبايه|كوبايتين|كوب|كاسه|ازازه|نص|واحد|اتنين|تلاته|اربعه|خمسه)?\s*(glass(?:es)?|cups?|bottles?|litres?|liters?|l|ml|كوب|كوبايه|كوبايات|كوبايتين|كاسات|كاسه|ازازه|ازايز|لتر|مل)?\s*(?:of\s+)?(water|(?<![ء-ي])(?:و|ال|بال|وال)?(?:مي[هة]|مياه|ماء)(?![ء-ي]))/i;   // («طعمية» is not water — persona 9)
const WEIGHT = /\b(weigh|weighs|weighed|weight|scale)\b|وزني|وزنت|الميزان/i;
const WORKOUT = [["walk-brisk", /\b(brisk walk|power walk)\b|مشي سريع/i], ["walk", /\b(walk|walked|walking|steps)\b|مشيت|مشي|اتمشيت/i], ["run-8", /\b(ran|run|running|jog|jogged|jogging)\b|جريت|جري/i],
  ["cycle", /\b(cycled|cycling|bike ride|biked)\b|عجله|عجلة|بسكلته/i], ["swim", /\b(swam|swim|swimming)\b|عومت|سباحه|عوم/i], ["football", /\b(football|soccer)\b|كوره|ماتش/i], ["padel", /\b(padel|tennis)\b|بادل|تنس/i],
  ["yoga", /\byoga\b|يوجا/i], ["hiit", /\b(hiit|circuit|crossfit)\b|كروس فيت/i], ["rope", /\b(jump rope|skipping)\b|نط الحبل/i], ["weights", /\b(gym|weights|lifted|lifting|worked out|workout|training|trained)\b|جيم|حديد|اتمرنت|تمرين/i]];
const DOSE = /\b(took|taken|take|had)\b[^.]{0,30}\b(pills?|tablets?|meds?|medicine|medication|dose|insulin|shot|injection)\b|\b(took|taken)\s+my\b|خدت|اخدت|أخدت|خدت الدوا|اخدت الحقنه|ضربت الحقنه|خدت الانسولين|خدت الإنسولين/i;
const SUGAR = /\b(blood sugar|glucose|sugar(?: level| reading| was| is)?)\b|سكري|السكر|قست السكر|نسبه السكر/i;
const NOTE = /^(note|remember|keep in mind|save this|write down)\b[:\s]|^(افتكر|خلي في بالك|احفظ|سجل ملاحظه|ملاحظه)\s*[:\s]/i;
const EVENT = /\b(meeting|appointment|dentist|doctor'?s?|interview|call with|call|visit|pick up|collect|meet|class|lesson|exam|flight|match)\b|اتصل|كلم|اكلم|زياره|زيارة|اقابل|اجيب|اروح|ميعاد|موعد|معاد|اجتماع|دكتور|الدكتور|امتحان|مقابله|مقابلة|درس|طياره|طيارة/i;
// v8.6: «سكر 110», "sugar 140 this morning" — a reading, not 110 g of sugar (no grams / spoons after the number)
const SUGAR_N = /(^|\s)(سكر|sugar)\s*[:=]?\s*\d{2,3}(?:\.\d)?(?!\s*(?:g\b|gm|gr|grams?|جم|جرام|معلق|spoons?|tsp|tbsp|cubes?|مكعب))/i;
// v8.6: "milk tomorrow", «فراخ بكرة» — something for later is not eaten now
const FUTURE = /\b(tomorrow|tonight|next (week|month)|later|need to buy|to buy)\b|بكره|بكرة|بعدين|الاسبوع الجاي|الأسبوع الجاي|محتاج اشتري|لازم اشتري/i;
const PERIOD = /\b(period|menstruation|my cycle)\b|الدوره|الدورة|البيريود/i;

function minutesIn(t) {
  const s = fold(t);
  if (/نص ساعه|half (an )?hour|30 ?min/.test(s)) return 30;
  if (/ربع ساعه|quarter (of an )?hour/.test(s)) return 15;
  if (/ساعه ونص|an hour and a half|1\.5 ?h/.test(s)) return 90;
  let m = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|ساعه|ساعات|ساعتين)/.exec(s); if (m) return Math.round(+m[1] * 60);
  if (/ساعتين|two hours/.test(s)) return 120;
  if (/(^|\s)(an? hour|one hour|ساعه)(\s|$)/.test(s)) return 60;
  m = /(\d+)\s*(m|min|mins|minutes?|دقيقه|دقايق|دقائق)/.exec(s); if (m) return +m[1];
  m = /(\d+(?:\.\d+)?)\s*(km|كيلو)/.exec(s); if (m) return null;   // a distance: worked out by the caller
  return null;
}
function mealOf(t, now) {
  for (const [m, re] of MEAL_OF) if (re.test(t)) return m;
  const h = new Date(now).getHours();
  return h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 22 ? "dinner" : "snacks";
}
function waterMl(t) {
  const m = WATER.exec(fold(t)); if (!m) return 0;
  const W = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, half: 0.5, "نص": 0.5, "واحد": 1, "اتنين": 2, "تلاته": 3, "اربعه": 4, "خمسه": 5, "كوبايتين": 2 };
  const q = m[1] == null ? 1 : W[m[1]] != null ? W[m[1]] : +m[1] || 1;
  const unit = m[2] || (m[1] === "كوبايتين" ? "كوب" : tr("glass"));
  if (/^(l|litres?|liters?|لتر)$/.test(unit)) return Math.round(q * 1000);
  if (/^(ml|مل)$/.test(unit)) return Math.round(q);
  if (/^(bottles?|ازازه|ازايز)$/.test(unit)) return Math.round(q * 500);
  return Math.round((m[1] === "كوبايتين" ? 2 : q) * 250);
}

/** Persona 9 (a year of daily use, 28 Oct): "vegetables 460", «خضار 415», "koshari 85" were logged as a 300 g mahshi, a vegetable
    soup, a 450 g koshari — the number thrown away. When the food reader can't use the number (not the grams it took — a "count" of 460 vegetables is not one),
    the number is the price. "rice 200" (200 g taken) stays food. */
function numLost(t) {
  const n = +latin(t).replace(/,/g, "").match(/\d+(?:\.\d+)?/)?.[0];
  if (!(n >= 20)) return false;
  const items = readMealText(t).items.filter((x) => x.kcal != null);
  return items.length > 0 && !items.some((x) => Math.abs((x.grams || 0) - n) < 1);
}
// (persona 2: the Arabic message said «احمد · debt»)
// v9.9.15 U2 (Ali picked it): a date reads "3 Mar 2027" / «3 مارس 2027», never 2027-03-03
const dayWords = (isoDate, loc) => { try { const d = new Date(String(isoDate) + "T12:00:00"); return isNaN(d) ? String(isoDate) : d.toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return String(isoDate); } };
const KIND_AR = { debt: "دين", installment: "قسط", subscription: "اشتراك", circle: "جمعية", savings: "تحويش", regular: "كل فترة", bill: "فاتورة" };
const GENERAL_Q = /^\s*(?:how (?:do|does|can|could|should|would|to|long|far|tall|old|many (?!.*\b(?:i|my|me|we)\b))|should i\b|can i\b|could i\b|would it\b|is it\b|is \d|are there\b|why\b|who (?:is|was|were|won|invented|made|wrote)\b|what (?:is|are|was|were|does|do) (?:a|an|the)\b(?!.*\b(?:my|mine|our)\b)|what did (?!i\b|we\b|my\b)|which is (?:better|best|cheaper)\b)|ازاي\s*[?؟]?\s*$|إزاي\s*[?؟]?\s*$|^\s*(?:ازاي|إزاي|ليه|يعني (?:ايه|إيه))|^\s*هو\s+[\d٠-٩]|(?:كتير|غالي|كويس)\s+(?:على|علي)\s/i;
// v9.9.15: what a number in a sentence is when it is NOT money — a time, a distance, a count, a page, a code… (doSure / strictCheck)
const UNIT_AFTER = "(?:min(?:ute)?s?|hours?|hrs?|km|kms|kilomet(?:er|re)s?|miles?|steps?|pages?|years?(?: old)?|people|persons?|kids?|children|kg|kilos?|%|days?|nights?|weeks?|months?|times|floors?|books?|squared|cubed|to the power(?: of)? \\d+|دقيقه|دقيقة|دقايق|ساعه|ساعة|ساعات|كيلو|خطوه|خطوة|صفحه|صفحة|صفحات|سنه|سنة|سنين|يوم(?!\\s+(?:ال)?(?:احد|حد|اتنين|اثنين|تلات|ثلاثاء|اربع|اربعاء|خميس|جمعه|جمعة|سبت))|ايام|أيام|مره|مرة|مرات|عيال|اولاد|أولاد|افراد|أفراد)";
const LEAD_BEFORE = "(?:invoice|receipt|order|order number|order no\\.?|ref|reference|table|platform|ticket|طلب|الطلب|رقم الطلب|فاتوره رقم|فاتورة رقم|ترابيزه|ترابيزة|رصيف|page|room|floor|chapter|code|pin|password|passcode|number|no\\.?|flat|apartment|gate|seat|bus|line|flight|الرحله|الرحلة|رحله|رحلة|version|model|iphone|galaxy|pixel|ps|size|aged?|score|صفحه|صفحة|اوضه|أوضة|الدور|شقه|شقة|الكود|كود|الرقم|رقم|الباسورد|باسورد|باب|مقاس|ايفون|آيفون)";
const FUTURE_PAY = /\b(?:will|going to|gonna|should|need to|have to|must|want to|plan to|about to)\s+(?:pay|buy|spend|give|send|transfer|get)\b|(?<![ء-ي])(?:هدفع|هشتري|هحول|هبعت)(?![ء-ي])|(?:لازم|عايز|عاوز|محتاج|ناوي)\s+(?:ادفع|اشتري|احول|ابعت)/i;
const NOT_A_LOG = /\bremind(?:er)?\b|فكرني|ذكرني|نبهني|^\s*(?:watch|track|follow|monitor|compare|search|find|look up|google)\b|^\s*(?:we|he|she|they|i)\s+(?:are|is|am|were|was)\b|^\s*(?:تابع|راقب|دور|قارن)/i;
// v9.9.38: what counts or names things in a story — taken out before a payment in the same sentence is read again (dropNoise)
const COUNT_AFTER = "(?:meetings?|calls?|emails?|messages?|tasks?|items?|guests?|rounds?|laps?|sets?|reps?|classes?|lessons?|episodes?|games?|matches?|stops?|tickets? sold|hours? long|-?hours?|-?minutes?|-?days?|-?weeks?|-?months?|-?years?|اجتماعات|اجتماع|مكالمات|مكالمه|مكالمة|رسايل|رسالة|رسالتين|ضيوف|حصص|حصه|حصة)";
const NOISE_LEAD = "(?:invoice|receipt|order|order number|order no\\.?|ref|reference|table|platform|ticket|page|room|floor|chapter|code|gate|seat|flat|apartment|bus|line|flight|building|block|office|اوضة|اوضه|أوضة|غرفة|غرفه|فاتورة رقم|فاتوره رقم|فاتورة|فاتوره|رقم الطلب|طلب رقم|ترابيزة|ترابيزه|دور|عمارة|عماره|شقة رقم|شقه رقم|رصيف|بوابة|بوابه|كرسي|مقعد|رحلة رقم|رحله رقم)";
const PAID_HINT = /\bfor\s+[\d٠-٩]|\b(?:paid|spent|bought|grabbed|got|picked up|ordered)\b|دفعت|اشتريت|صرفت|جبت|طلبت|(?:^|\s)ب\s?[\d٠-٩]/i;
// "long day, 7 meetings, then a cake for 780" · "after the meeting I grabbed breakfast for 1750" · «بعد الاجتماع اشتريت …»: the story
// before the payment is not part of it
function storyTrim(t) {
  const s = String(t || "");
  const a = /^(?:[^.!?]{0,80}?[,،]\s*)?(?:and\s+)?then\s+(?=\S)/i.exec(s);
  if (a && PAID_HINT.test(s.slice(a[0].length))) return s.slice(a[0].length);
  const b = /^(?:right\s+|just\s+)?after\s+[^,.!?]{2,70}?[,]?\s+(?=i\s+(?:grabbed|bought|paid|got|spent|ordered|picked up)\b)/i.exec(s);
  if (b) return s.slice(b[0].length);
  const c = /^بعد\s+[^،,.!؟]{2,60}?[،,]?\s+(?=(?:انا\s+)?(?:اشتريت|دفعت|جبت|صرفت|طلبت)(?![ء-ي]))/.exec(s);
  if (c) return s.slice(c[0].length);
  return s;
}
function dropNoise(t) {
  const s0 = String(t || ""); if ((s0.match(/[\d٠-٩]+/g) || []).length < 2) return s0;
  let s = s0.replace(new RegExp("(?<![\\p{L}])" + NOISE_LEAD + "\\s*#?\\s*(?:no\\.?\\s*|رقم\\s*)?[\\d٠-٩][\\d٠-٩,./-]*", "giu"), " ")
    .replace(new RegExp("(?<![\\d.,\\p{L}])[\\d٠-٩]+\\s*(?:-\\s*)?" + COUNT_AFTER + "(?![\\p{L}])", "giu"), " ")
    .replace(new RegExp("(?<![\\d.,\\p{L}])[\\d٠-٩]+\\s*" + UNIT_AFTER + "(?![\\p{L}])", "giu"), " ")
    .replace(/\s+([,،.])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,،.]+/, "").trim();
  return (s.match(/[\d٠-٩]/) && s !== s0.trim()) ? s : s0;
}
/** Is this amount really money? → false when the number that would be saved is a time, a count, a page, a model number… */
function amountIsMoney(t, amount) {
  const n = String(amount).replace(/\.0+$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), s = latin(t).replace(/(\d),(?=\d{3})/g, "$1");
  if (new RegExp("(?:^|[^\\d.])" + n + "\\s*" + UNIT_AFTER + "(?![\\p{L}])", "iu").test(s)) return false;
  // v9.9.18: a year after a month ("before December 2027", «في يناير 2027») is a date, not money
  if (/^(?:19|20)\d\d$/.test(n) && new RegExp("(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s*(?:\\d{1,2},?\\s*)?" + n + "|(?:يناير|فبراير|مارس|ابريل|أبريل|مايو|يونيو|يوليو|اغسطس|أغسطس|سبتمبر|اكتوبر|أكتوبر|نوفمبر|ديسمبر)\\s*" + n + "|\\b(?:in|by|before|until|end of|since)\\s+" + n, "i").test(s)) return false;
  // v9.9.18 ("the maid comes at 9" was 9 spent): an hour after "at" / «الساعة» is a time, not money ("bought it at 500" still is)
  if (+amount <= 24 && new RegExp("(?<![\\p{L}])(?:at|around|by|until|till|from|الساعة|الساعه|ساعة)\\s*" + n + "(?:[:.]\\d\\d)?\\s*(?:am|pm|o'?clock|ص|م|الصبح|بالليل)?(?![\\d.])", "iu").test(s)) return false;
  if (new RegExp("(?<![\\p{L}])" + LEAD_BEFORE + "\\s*#?\\s*(?:is\\s+|=\\s*)?" + n + "(?![\\d.])", "iu").test(s)) return false;
  return true;
}
/** What the sentence asks Attune to do. ctx: { now, stores } */
// a request ("give me…", "tell me…", «اديني…») — the person wants an answer, not something recorded
const REQ = /^\s*(please\s+)?(give|show|tell|suggest|recommend|explain|write|make|find|help|teach|list|plan|create|send|search|look up|notify|let me know|alert|remind|ask)\b|^\s*(اديني|إديني|ادّيني|قولي|اقترح|اقترحلي|اشرح|اشرحلي|اكتب|اكتبلي|اعملي|ساعدني|علمني|دورلي|هاتلي)/i;
/** v9.1 (Ali, 4 Nov 2026: Fit & Food leaves Attune for its own app, Attune Fit — archive/fit/): meals, water, weight, workouts and
 *  sleep are no longer recorded from Chat or Home (a priced meal still records its money). Set to false to bring them back. */
export const FIT_ARCHIVED = true;
const FIT_KINDS = new Set(["food", "water", "weight", "workout", "sleep", "period"]);
// v10.8 (Ali, 22 Nov: "25000 egp expense under masroof nada for shopping winter clothes" → Others, the whole sentence as the note): every
// money item, from any reading, goes to the category the sentence names (his own first) with a note of only what it was (moneycat.js)
function ledgerOf(stores) { const L = stores && stores["ledger.v3"]; if (L) return typeof L === "string" ? (() => { try { return JSON.parse(L); } catch (e) { return null; } })() : L;
  try { return typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem("ledger.v3") || "null") : null; } catch (e) { return null; } }
function fitMoney(u, text, stores, now = Date.now()) {
  if (!u || !Array.isArray(u.actions)) return u;
  const L = ledgerOf(stores);
  if (!u.actions.some((a) => a && a.kind === "money")) {
    // one amount + one of HIS categories named ("monthly fee 850 L.E. for Gym", «امبارح ٨٥٠ بند العربية عشان …») is an expense even when the
    // rest of the reading sent it to Chat or found nothing — never a question, a reminder or a plan
    const own = L && (L.customCats || []).length ? catNamed(text, L) : null;
    const am = own && own.own ? amountsIn(ungroup(francoSafe(text))).filter((a) => a.value > 0) : [];
    // …also over a savings goal / a subscription / a meal the other readers made ("1200 under Umrah Fund" is not a goal of 1,200; «دفعت 300
    // تحت Gym عشان الاشتراك الشهري» was spent) — when the category was said AS a category or the sentence says it was spent
    // (a subscription whose "person" is only his category's name — "paid, to Gym monthly fee" — is not a debt with a person)
    // (also a reminder no one asked for — "monthly fee: today" — and a workout read from "spent 300 … on gym": Fit is archived)
    const asked = /\bremind|alarm|wake me|فكرني|ذكرني|نبهني|صحيني/i.test(String(text || "").replace(/\u0651/g, ""));
    const soft = u.actions.every((a) => a && (a.kind === "pot" || a.kind === "food" || a.kind === "workout" || (a.kind === "reminder" && !asked) || (a.kind === "life" && a.c && (!a.c.person || (own && catNamed(a.c.person, L) && catNamed(a.c.person, L).id === own.id)))));
    const strong = own && own.own && (saidAsCategory(text, own) || SPENT.test(text));
    if (own && own.own && am.length === 1 && (!u.actions.length || (soft && strong)) && !isQuestion(text) && !/\bremind|فكرني|ذكرني|نبهني|owes?\b|عليه|سلف|lent|borrow/i.test(text)) {
      const today = isoDay(now), income = /\b(got|received|earned|income|salary)\b|قبضت|جالي|استلمت/i.test(text);
      return { actions: [{ kind: "money", items: [fitItem({ type: income ? "income" : "expense", amount: am[0].value, cat: own.id, date: (/\byesterday\b|امبارح/i.test(text) ? isoDay(now - 864e5) : today), note: "", account: "", src: text }, text, L)] }] };
    }
    return u;
  }
  // one money item → the whole sentence decides its category and note ("1,200 EGP, category masroof nada, yesterday": the commas cut it
  // into clauses and the amount's clause never saw the category); several → each item's own clause
  return { ...u, actions: u.actions.map((a) => { if (!(a && a.kind === "money" && Array.isArray(a.items))) return a;
    const one = a.items.length === 1; return { ...a, items: a.items.map((x) => fitItem(x, one ? text : x.src || text, L)) }; }) };
}
export function understand(text0, opts = {}) { return fitMoney(understandRaw(text0, opts), text0, opts && opts.stores, (opts && opts.now) || Date.now()); }
export function understandAll(text, opts = {}) { return fitMoney(understandAllRaw(text, opts), text, opts && opts.stores, (opts && opts.now) || Date.now()); }

function understandRaw(text0, opts = {}) {
  text0 = ungroup(text0);
  { const td = tidyOrder(text0); if (td && td.length >= 2) text0 = td; }   // REPAIR P2: "gave Hana 4860 xx", "attune …  🔔 ok" — the words around it (askwords.js)
  // v9.9.17 (the 10,000 hard sentences): number words are read as numbers («دفعت ميتين جنيه تاكسي», "spent three hundred on lunch");
  // two orders in one sentence are both done ("paid 300 for lunch and remind me to call Ahmed at 5" was ONE reminder titled "paid
  // 300 for lunch and call Ahmed"); and a sentence that says nothing was paid ("I didn't pay the 300 yet", "the driver wanted 200
  // but I refused", "he said the price is 300", "translate 'I paid 180…'") is never recorded as money (sense.js)
  let text = numWords(String(text0 || ""));
  // v9.9.18 ("the laundry 720 + tolls 650"): each number with its own thing joined by "+" is a list of spendings, not a sum
  if (/^\s*(?:[\p{L}][\p{L}\s'’-]*?\s+[\d٠-٩][\d٠-٩,.]*\s*\+\s*)+[\p{L}][\p{L}\s'’-]*?\s+[\d٠-٩][\d٠-٩,.]*\s*$/u.test(text)) text = text.replace(/\s*\+\s*/g, /[\u0600-\u06ff]/.test(text) ? " و" : " and ");
  { const parts = splitOrders(text);
    if (parts) { const a = understand(parts.pay, opts); let b = understand(parts.remind, opts);
      // v9.9.18 (the hard run: "spent 85 on parking, also remind me in an hour and a half to water the plants" kept only the reminder)
      if (!(b && b.actions && b.actions.length === 1 && b.actions[0].kind === "reminder")) { const q = quickAction(parts.remind, (opts && opts.now) || Date.now()); if (q && ["reminder", "alarm", "timer"].includes(q.kind) && !q.problems.length) b = { actions: [{ kind: "reminder", action: q }] }; }
      if (a && b && a.actions && b.actions && a.actions.length && a.actions.every((x) => x.kind === "money") && b.actions.length === 1 && b.actions[0].kind === "reminder") return { actions: [...a.actions, ...b.actions], two: true }; } }
  let u = understand1(text, opts);
  // v9.9.38 (the 1M test: "long day, 7 meetings, then a cake for 780 at Starbucks", "pizza for 175, invoice 4999", «بعد اجتماع 5 ساعات في
  // اوضة 424 اشتريت الجيم ب45»): numbers that only count or name things are taken out and the payment is read again
  { const dn = dropNoise(storyTrim(text));
    if (dn !== text && PAID_HINT.test(dn)) { const u2 = understand1(dn, opts);
      const money2 = u2 && u2.actions && u2.actions.length && u2.actions.every((a) => a.kind === "money");
      const n1 = (u && u.actions || []).reduce((a, x) => a + (x.kind === "money" ? (x.items || []).length : 0), 0), n2 = money2 ? u2.actions.reduce((a, x) => a + (x.items || []).length, 0) : 0;
      const remindSaid = /\bremind|\bforget\b|\bheads up\b|\balarm\b|فكرني|ذكرني|نبهني|متنسانيش|ماتنسانيش|منبه/i.test(text);
      const firstOther = (u && u.actions || []).some((x) => x.kind !== "money");
      if (money2 && (!(u && u.actions && u.actions.length) || (!firstOther && n2 < n1) || (firstOther && !remindSaid))) u = { ...u2, actions: u2.actions.map((a) => ({ ...a, items: (a.items || []).map((x) => ({ ...x, src: x.src || String(text0 || "").trim() })) })) }; } }
  // a spending line written with signs — "lunch (350)", "mechanic: 320", "haircut 1750/-", «تورتة 15ج», "😋 charger 25" — is read without them
  if (u && !u.ask && !(u.actions || []).length) { const t2 = tidy(text); if (t2 && t2 !== text.trim()) { const u2 = understand1(t2, opts); if (u2 && u2.actions && u2.actions.length && u2.actions.every((a) => a.kind === "money")) u = u2; } }
  if (u && u.actions && u.actions.length && u.actions.every((a) => a.kind === "money") && notSpent(text)) return { actions: [], chat: true };
  // v9.9.32 (the 100,000 chat orders: "the barber for 1750, invoice 5622", "2 of us went to Carrefour at 10 pm and I paid 25 for
  // parking" saved the invoice number and the hour too): when one item is money and another is an hour / an invoice / a room, the
  // other is dropped
  if (u && u.actions) for (const a of u.actions) if (a.kind === "money" && a.items && a.items.length > 1) {
    const keep = a.items.filter((x) => amountIsMoney(text, x.amount));
    if (keep.length && keep.length < a.items.length) a.items = keep;
  }
  return u;
}
function understand1(text, opts = {}) {
  const u = understandAll(text, opts);
  if (!FIT_ARCHIVED || !u || !u.actions) return u;
  // v9.9.15: a request ("give me 5 ideas for a gift"), a search ("watch the price of iPhone 16") or a number that is not money
  // ("the code is 4821", "we are 4 people", "I ran 5 km") is not a payment at all — it goes to the answer, not to "Which did you mean?"
  if (u.actions.length && u.actions.every((a) => a.kind === "money")) {
    const t0 = String(text || "").trim();
    // v10.9 (the real phone model run: "15% tip on 640 pounds" was saved as a 640 expense): a percentage OF an amount, with no word saying
    // it was paid, is a sum to work out — «خصم 10% على 500», "20% of 3000", "15% tip on 640"
    if (/\d\s*[%٪]\s*(?:tip|of|on|off|discount|vat|tax|from|خصم|من|على|ضريب[ةه]|بقشيش)|(?:tip|discount|خصم|بقشيش)\s+(?:of\s+)?\d+\s*[%٪]/i.test(t0.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))) && !MONEY_VERB.test(t0)) return { actions: [], chat: true };
    if (!CURRENCY.test(t0) && !MONEY_VERB.test(t0) && (REQ.test(t0) || (NOT_A_LOG.test(t0) && !/\bremind(?:er)?\b|فكرني|ذكرني|نبهني/i.test(t0)) || u.actions.every((a) => (a.items || []).every((x) => !amountIsMoney(t0, x.amount))))) return { actions: [], chat: true };
  }
  const actions = u.actions.filter((a) => !FIT_KINDS.has(a.kind));
  // v9.4 (the sentence battery: "uber 120, lunch 200, coffee 60" went to Chat — "lunch" made it a meal, the meal was dropped with Fit,
  // and the money was lost): when only a food reading was dropped and the sentence is amounts with spending words, it is money
  if (!actions.length && u.actions.some((a) => a.kind === "food") && !/\b(ate|eaten|drank)\b|اكلت|أكلت|كلت|شربت/i.test(text)) {
    const r = readLocal(fixTypos(String(text || "").trim()), { today: isoDay(opts.now || Date.now()) });
    const items = (r.items || []).filter((x) => x.amount >= 1 && x.cat && x.cat !== "other");
    const t1 = String(text || "").trim();   // v9.9.15: "page 120 of the book is missing" (read as «بانيه», then as 120 spent) — a page, a code, a time is not money
    if (items.length && items.length === (r.items || []).length && !(r.skipped || []).length && (CURRENCY.test(t1) || MONEY_VERB.test(t1) || items.every((x) => amountIsMoney(t1, x.amount))) && !REQ.test(t1)) return { actions: [{ kind: "money", items }] };
  }
  // v9.9.15 (the 10,000-sentence run: "320 dinner", «7500 غدا», "breakfast 300 cash", "lunch 60 and a haircut 85" went to the AI and
  // the money was lost — a meal word made it "food", and food left with Fit): a short list of "thing amount" / "amount thing" where
  // at least one thing is a known kind of spending is money (anything unsure in it is asked, never guessed — doSure)
  if (!actions.length && !u.ask) {
    const t0 = fixTypos(String(text || "").trim()), parts = t0.split(/\s*(?:,(?!\d{3}\b)|،|;|\band\b|\s+و\s*)\s*/i).filter(Boolean);
    const PART = /^\s*(?:[\p{L}][\p{L}\s'’-]{1,30}\s+[\d٠-٩][\d٠-٩,.]*\s*(?:k|egp|le|pounds?|جنيه|ج|cash|كاش)?|[\d٠-٩][\d٠-٩,.]*\s*(?:k|egp|le|pounds?|جنيه|ج)?\s+[\p{L}][\p{L}\s'’-]{1,30})(?:\s+(?:with|for|at|from|to|in|on|مع|عند|في|من|يوم)\s+[\p{L}][\p{L}\s'’-]{1,30})?\s*$/iu;   // (REPAIR P2: "lunch 150 with omar" — who it was with / where)
    if (parts.length && parts.length <= 6 && parts.every((x) => PART.test(x)) && !QUESTION.test(t0) && !REQ.test(t0) && !NOT_A_LOG.test(t0) && !/\b(ate|eaten|drank)\b|اكلت|أكلت|كلت|شربت/i.test(t0)) {
      const r = readLocal(t0, { today: isoDay(opts.now || Date.now()) }), items = (r.items || []).filter((x) => x.amount >= 1);
      if (items.length && items.length === (r.items || []).length && !(r.skipped || []).length && items.some((x) => x.cat && x.cat !== "other") && items.every((x) => amountIsMoney(t0, x.amount))) return { actions: [{ kind: "money", items }] };
    }
  }
  return actions.length === u.actions.length ? u : { ...u, actions, ...(actions.length ? {} : { chat: true }) };
}
/** The full reader (meals, water, weight… too) — what Chat used before Fit was archived; Attune Fit can use it as is. */
function understandAllRaw(text, { now = Date.now(), stores = {} } = {}) {
  const t = fixTypos(ungroup(String(text || "")).trim());   // persona 1: "spnt 200 on lunh"
  if (!t) return { actions: [] };
  // v9.9 (Ali, with FU6: "edit anything by talking — the maid is now taking 700 and it gets done"): a change to something already in
  // People & plans, from today on (lifeedit.js) — before anything reads it as a new expense or a new plan
  { const ed = editIntent(String(text || "").trim(), (stores.life && stores.life.items) || [], now);
    if (ed && ed.change) return { actions: [{ kind: "lifeEdit", e: ed, amount: ed.change.amount }] };
    if (ed) return { actions: [], ask: { kind: "life-edit", en: editDone(ed, { tr, now }), ar: editDone(ed, { ar: true, now }), open: ed.blocked ? "life" : "" } }; }
  // v9.9.3 L1/L2 (Ali: "Nada is my wife … it learns"): what you teach Attune — who someone is, or a rule for notifications. Short
  // sentences only (a debt like "Ahmed my friend owes me 500" stays a debt); not sure → Attune asks instead of saving a guess
  { const raw = String(text || "").trim(), short = raw.split(/\s+/).length <= 7 && !/[\d٠-٩۰-۹]/.test(raw);   // v10.8: «٤٢٠٠ بند ماما» has a number too
    let tx = null; try { tx = readTeach(raw, stores.people || loadDir()); } catch (e) {}
    // v10.8 (persona 6 re-run: "remind me every Monday to call mum" asked «Who do you mean? Write the name, e.g. “Nada is my wife”») —
    // a reminder is a reminder; who "mum" is can be taught another time
    if (tx && tx.kind !== "rule" && /\bremind\s+me\b|(?:^|[\s،,:])(?:فكرني|فكّرني|ذكرني|ذكّرني)(?=\s|$|[،,:.!؛])/i.test(raw)) tx = null;
    if (tx && (tx.kind === "rule" || (short && tx.kind === "who"))) return { actions: [{ kind: "teach", x: tx }] };
    if (tx && tx.kind === "ask" && !/^\s*tell me (?:a|an|about|how|why|what|the|more|something)\b/i.test(raw) && (short || /\b(tell|notify|alert|hide|never show)\b|قولي|نبهني|اخفي/i.test(raw))) return { actions: [], ask: { kind: "teach", en: teachLine(tx, { tr }), ar: tx.qAr } }; }
  // v9.1 (e2e_v513: "Crane hire 25000 each day, the 1st to the 5th… Give me the rent and the rent with the 14 tax added" was recorded as
  // two expenses, 25,000 and 14): a request in a LATER sentence makes it a question too — unless money was clearly spent / paid
  if (!EAT.test(t) && !MONEY_VERB.test(t) && !/\bremind\s+me\b|فكرني|ذكرني/i.test(t.replace(/\u0651/g, "")) && t.split(/[.!?؟\n]+/).slice(1).some((x) => REQ.test(x))) return { actions: [], chat: true };   // v10.8: "Hi! Remind me…", "Every Saturday... remind me" are reminders
  // v9.1 (e2e_v700auto: "Lynk and co 900" — a car's name — was recorded as a 900 expense called "co"): a car maker's name with a
  // number and no spending word or currency is a question about the car ("fuel for the Hyundai 500" is still money)
  if (makerOf(t) && !MONEY_VERB.test(t) && !CURRENCY.test(t) && !Object.entries(CAT_WORDS).some(([k, re]) => re.test(t))) return { actions: [], chat: true };
  // v8.7 (persona 4, idea 12 — voice in the car and the kitchen): "what's left today?", «إيه اللي فاضل النهارده؟» → the day in a few
  // lines, by code (the morning card's reader), ready to be read out
  // v8.7 the family space (family.js): "add milk to the family list", "I paid 450 for the family groceries", "who owes whom?"
  { const fi = familyIntent(t); if (fi) {
    const fam = stores.family || null;
    if (fi.kind === "show") {
      if (!fam || !fam.me) return { actions: [], ask: { kind: "family", en: "No family space yet — open Family to start one.", ar: "لسه مفيش مساحة للعيلة — افتح «العيلة» وابدأ." } };
      const { moves } = famBalances(fam), items = famList(fam).filter((x) => !x.done).map((x) => x.what);
      const en = [items.length ? `List: ${items.join(", ")}` : "The list is empty", moves.length ? moves.map((m) => `${m.fromName} owes ${m.toName} ${num(m.amount)}`).join("; ") : "Nobody owes anybody"];
      const ar = [items.length ? `القايمة: ${items.join("، ")}` : "القايمة فاضية", moves.length ? moves.map((m) => `${m.fromName} عليه لـ${m.toName} ${num(m.amount)}`).join("؛ ") : "محدش عليه حاجة لحد"];
      return { actions: [], ask: { kind: "family", en: en.join(". ") + ".", ar: ar.join(". ") + "." } };
    }
    return { actions: [{ kind: "family", fam: fi }] };
  } }
  // v8.7 bills autopilot: "my bills" / «فواتيري» — when each home bill comes and how much, learned by code from Money
  if (billsIntent(t)) { const cur = homeCurrency(stores.ledger); return { actions: [], ask: { kind: "bills", en: billsAnswer(stores.ledger, now, "en", cur), ar: billsAnswer(stores.ledger, now, "ar", cur) } }; }
  if (/\b(what'?s left (for )?today|what is left today|how'?s my day|how is my day|my day today|what do i have today|what'?s on today)\b|(?:ايه|إيه)\s+(?:اللي\s+)?(?:فاضل|ورايا|عندي)\s+(?:النهارده|انهارده)|يومي\s+(?:عامل|شكله)\s+(?:ايه|إيه)/i.test(t)) {
    const c = morningCard({ ledger: stores.ledger, life: stores.life, radar: stores.radar, fit: stores.fit, reminders: stores.reminders }, now, "en"), ca = morningCard({ ledger: stores.ledger, life: stores.life, radar: stores.radar, fit: stores.fit, reminders: stores.reminders }, now, "ar");
    const en = c.lines.filter((l) => !/^Yesterday/.test(l)), ar = ca.lines.filter((l) => !/^امبارح/.test(l));
    { const fd = stores.fit && stores.fit.days && stores.fit.days[isoDay(now)], goal = stores.fit && (stores.fit.goal || (stores.fit.profile && stores.fit.profile.kcal));
      if (fd && goal) { const k = Math.round(Object.values(fd.meals || {}).flat().reduce((a, x) => a + (+(x && x.kcal) || 0), 0)), left = Math.max(0, Math.round(goal - k));
        en.push(`${num(k)} of ${num(goal)} kcal eaten — ${num(left)} left`); ar.push(`أكلت ${num(k)} من ${num(goal)} سعرة — فاضل ${num(left)}`); } }
    return { actions: [], ask: { kind: "today", en: en.length ? en.join(". ") + "." : "Nothing due today — a free day.", ar: ar.length ? ar.join(". ") + "." : "مفيش حاجة مستحقة النهارده — يوم فاضي.", open: "timeline", sources: ["life", "money"] } };
  }
  // v9.9.15 (the 10,000-sentence run): "how do I make koshary?" was answered "Nothing is recorded in Money yet", "should I pay 850 for
  // a Samsung S24?" → "Nothing in Money mentions Samsung S24", "is 120 too much for medicine?" → the medicines list. A how-to, an
  // advice or a general-knowledge question is for the AI — only a question about the person's OWN data is answered from it.
  // (the 1M test: "attune is an Apple Watch worth 3500?", "pls is an Apple Watch worth 5500? ty" — a general "is X worth N?", and the
  // filler words in front hid "how do / should I…")
  { const tq = t.replace(/^\s*(?:(?:yo|um+|uh+|ok(?:ay)?|so|pls|please|hey|hi|btw|attune)[\s,!:.]+)+/i, "");
    if (QUESTION.test(t) && (GENERAL_Q.test(tq) || /^\s*(?:is|are) (?:a|an|the|this|that)?\s*[^?]{1,40}\bworth\b(?!.*\b(?:my|mine)\b)/i.test(tq)) && !/\bcan i afford\b/i.test(t)) return { actions: [], chat: true }; }
  // a question: about your own data → answered here; otherwise → Chat
  if (QUESTION.test(t) && !looksLikeAction(t)) {
    const a = chatAsk(t, stores, { now }) || (() => { const r = askLife(t, stores, { now }); return r && r.kind !== "search" ? r : null; })();
    return a ? { actions: [], ask: a } : { actions: [], chat: true };
  }
  if (NOTE.test(t)) return { actions: [{ kind: "note", text: t.replace(NOTE, "").trim() || t }] };
  // v9.0 (the bank: "explain inflation like I'm 10" was logged as 10 spent): an explain / write / describe request is for Chat
  if (/^\s*(please\s+)?(explain|describe|write|summari[sz]e|translate|compare|teach me|help me (understand|write)|tell me (about|how|why|a))\b|^\s*(اشرح|اشرحلي|اوصف|أوصف|لخص|لخصلي|ترجم|ترجملي|قارن|اكتب|اكتبلي|علمني|فهمني|احكيلي)/i.test(t)) return { actions: [], chat: true };
  // v9.0 (the full test run: the marble riddle — "an empty glass … the coffee table" — logged water and a coffee): a long sentence
  // with no amount that doesn't say something was eaten or drunk is a question or a story for Chat, not something to log
  if (!/\b(ate|eaten|eat|eating|breakfast|lunch|dinner|supper|snack|drank|drink|drinking)\b|اكلت|أكلت|كلت|فطرت|اتغديت|اتعشيت|فطار|غدا|عشا|شربت|بشرب/i.test(t) && !/[\d٠-٩]/.test(t) && t.split(/\s+/).filter(Boolean).length > 6
    && !/\bremind|فكرني|فكّرني|ذكرني|ذكّرني|نبهني|نبّهني/i.test(t)) return { actions: [], chat: true };   // v10.8 (persona 6 re-run): "remind me every Friday to pay rent" (7 words, no number) is a reminder
  // v9.0 (the sentence bank: "buy me AirPods Pro 2 under 9000" was logged as 9,000 spent): a wish with a price limit is for an agent,
  // never money already spent
  if (/\b(under|below|less than|cheaper than|at most|max)\b|أقل من|اقل من|تحت|بحد أقصى/i.test(t) && /\b(buy me|get me|find me|tell me when|notify me|let me know when|alert me|watch)\b|اشتريلي|هاتلي|دورلي|نبهني|قولي لما|عرفني لما/i.test(t)) return { actions: [], chat: true };
  // v8.7 the money planner (Ali): «حوّش ٢٠ الف للسفر لحد يونيو», "save 20000 for travel by June", "emergency fund" → a pot
  { const p = potIntent(t, now); if (p) return { actions: [{ kind: "pot", pot: p }] }; }
  // "plan my month", «خطط مصاريف الشهر», «خطة الشهر» → the month's plan, worked out here
  if (/\b(plan my (month|money|spending|budget)|my (monthly )?(plan|budget)|budget (for )?(this|the|next) month|monthly plan)\b|خطة الشهر|خطه الشهر|خطط (مصاريف|فلوس|ميزانية|ميزانيه)|ميزانية الشهر|ميزانيه الشهر|ظبطلي الشهر/i.test(t)) {
    const pl = planMonth({ ledger: stores.ledger, life: stores.life, pots: loadPots(), now }), ar = /[\u0600-\u06FF]/.test(t), f = (v) => num(v);
    const CAT_AR = { food: "الأكل", groceries: "البقالة", transport: "المواصلات", shopping: "التسوق", health: "الصحة", fun: "الخروج", coffee: "القهوة", gifts: "الهدايا", other: "حاجات تانية" };
    const rows = [[ar ? "الدخل" : tr("Income"), f(pl.income)], [ar ? "ثابت (فواتير وأقساط)" : tr("Fixed (bills, instalments)"), f(pl.fixedTotal)],
      ...pl.pots.map((p) => [(ar ? "تحويش: " : tr("Save: ")) + p.name, f(p.monthly)]), ...pl.flexible.slice(0, 6).map((x) => [ar ? CAT_AR[x.cat] || x.cat : x.cat[0].toUpperCase() + x.cat.slice(1), f(x.plan)]),
      [ar ? "حر تصرفه" : tr("Free to spend"), f(pl.free)]];
    const tip = pl.tips[0] ? " " + pl.tips[0][0].replace(/\{(\w+)\}/g, (_, k) => f(pl.tips[0][1][k])) : "";
    return { actions: [], ask: { kind: "plan", en: `Your plan for ${pl.month}: ${f(pl.income)} in — ${f(pl.fixedTotal)} fixed, ${f(pl.potsTotal)} to savings goals, ${f(pl.flexTotal)} everyday, ${f(pl.free)} free.${tip}`,
      ar: `خطة ${pl.month}: دخل ${f(pl.income)} — ${f(pl.fixedTotal)} ثابت، ${f(pl.potsTotal)} للتحويش، ${f(pl.flexTotal)} مصاريف عادية، ${f(pl.free)} حر.`, rows, open: "money", sources: ["money", "life"] } };
  }
  // a reminder / alarm / timer
  if (looksLikeAction(t) && /remind|alarm|wake me|timer|فكرني|ذكرني|صحيني|منبه|تايمر|نبهني/i.test(t.replace(/\u0651/g, ""))) {   // v10.8: «فكّرني» with a shadda too
    const a = quickAction(t, now);
    if (a && ["reminder", "alarm", "timer"].includes(a.kind) && !a.problems.length) return { actions: [{ kind: "reminder", action: a }] };
    // v10.8 (persona 6, Ali: "fix both"): "remind me every month to pay the internet" — a month but no day: ask which day, not Chat
    if (a && a.kind === "reminder" && a.problems.some((p) => /^When\?/.test(p)) && /\b(?:every|each)\s+month\b|\bmonthly\b|كل\s+شهر|شهريا|شهريًا/i.test(t))
      return { actions: [], ask: { kind: "remind-day", en: "Which day of the month? Say it again with the day — e.g. “every month on the 5th to pay the internet”.",
        ar: "أنهي يوم في الشهر؟ قولها تاني باليوم — مثلاً «كل شهر يوم ٥ ادفع النت»." } };
    return { actions: [], chat: true };
  }
  // v8.6 (the whole-app test): "meeting with Ali Tuesday 3pm", «ميعاد الدكتور بكرة الساعة 5» — an appointment with a day and a time
  // is a reminder even without "remind me" (it did nothing before)
  if (EVENT.test(t) && /\d/.test(latin(t)) && !MONEY_VERB.test(t) && !/\b(last|yesterday|ago|was)\b|امبارح|اللي فات|من يومين/i.test(t) && (/\b(today|tonight|tomorrow|mon|tue|wed|thu|fri|sat|sun)\w*\b|\d{1,2}\s*(am|pm|:\d{2})|الساعه|الساعة|النهارده|بكره|بكرة|السبت|الحد|الاحد|الاتنين|التلات|الاربع|الخميس|الجمعه|الجمعة/i.test(t))) {
    const a = quickAction((/[\u0600-\u06ff]/.test(t) ? "فكرني " : tr("remind me ")) + t, now);
    if (a && a.kind === "reminder" && !a.problems.length) return { actions: [{ kind: "reminder", action: a }] };
  }
  if (PERIOD.test(t)) return { actions: [{ kind: "period", text: t }] };
  // persona 1 (Ali: "fix the still open"): blood pressure «ضغطي 120/80», "bp 135 over 85" → Family health; sleep "slept 7 hours",
  // «نمت ٦ ساعات ونص» → Fit's day
  { const L0 = latin(t), bp = /\b(blood pressure|bp|pressure)\b|ضغطي|الضغط|ضغط/i.test(L0) && /(\d{2,3})\s*(?:\/|\\|-|over|على|علي)\s*(\d{2,3})(?!\d)/i.exec(L0);
    if (bp) { const sys = +bp[1], dia = +bp[2], pulse = (/(?:pulse|نبض|النبض)\D{0,6}(\d{2,3})/i.exec(L0) || [])[1];
      if (sys >= 60 && sys <= 260 && dia >= 30 && dia <= 160 && sys > dia) return { actions: [{ kind: "bp", sys, dia, pulse: pulse ? +pulse : 0 }] }; } }
  { const L0 = latin(t);
    if (/\b(slept|sleep|sleeping|nap(ped)?)\b|نمت|نوم|النوم/i.test(L0) && !/\b(remind|alarm|wake me)\b|فكرني|صحيني/i.test(L0)) {
      let h = 0;
      const m = /(\d+(?:\.\d+)?)\s*(?:h\b|hrs?\b|hours?\b|ساعات|ساعه|ساعة)/i.exec(L0), mm = /(\d+)\s*(?:min|mins|minutes?|دقيقه|دقيقة|دقايق)/i.exec(L0);
      if (m) h = +m[1]; else if (/ساعتين/.test(L0)) h = 2;
      if (/(?:و\s*نص|and a half|½)/i.test(L0)) h += 0.5;
      const min = Math.round(h * 60 + (mm ? +mm[1] : 0));
      if (min >= 20 && min <= 16 * 60) return { actions: [{ kind: "sleep", minutes: min }] };
    } }
  // blood sugar
  if ((SUGAR.test(t) || SUGAR_N.test(latin(t))) && !/hba1c|a1c|التراكمي/i.test(t)) {
    const m = /(\d+(?:\.\d+)?)\s*(mmol|mg)?/i.exec(latin(t));
    if (m) { const v = +m[1], unit = /mmol/i.test(t) || (v < 35 && !/mg/i.test(t)) ? "mmol/L" : "mg/dL"; if ((unit === "mg/dL" && v >= 20 && v <= 600) || (unit === "mmol/L" && v >= 1 && v <= 33)) return { actions: [{ kind: "sugar", value: v, unit }] }; }
  }
  // a dose taken
  if (DOSE.test(t)) {
    const meds = ((stores.care && stores.care.meds) || []).filter((m) => !m.stopped);
    const f = fold(t);
    const med = meds.find((m) => f.includes(fold(m.name).split(/\s+/)[0])) || (/insulin|انسولين|الحقنه/.test(f) ? meds.find(isInsulin) : null) || (meds.length === 1 ? meds[0] : null);
    if (med) return { actions: [{ kind: "dose", medId: med.id, name: med.name }] };
  }
  // weight
  if (WEIGHT.test(t)) {
    const m = /(\d{2,3}(?:\.\d+)?)/.exec(latin(t));
    // v8.6: "I weigh 200 lbs" was saved as 200 kg; "weight 920" became a 920 EGP expense
    const lbs = /\b(lbs?|pounds?)\b|رطل/i.test(t) && !/(egp|جنيه)/i.test(t), kg = m ? Math.round((lbs ? +m[1] * 0.4536 : +m[1]) * 10) / 10 : 0;
    if (m && kg > 25 && kg < 400) return { actions: [{ kind: "weight", kg }] };
    if (m) return { actions: [], ask: { kind: "check", en: `${m[1]}${lbs ? " lb" : " kg"} doesn't look like a body weight — write it again (e.g. "weight 92.5" or "200 lbs").`, ar: `${m[1]} مش شكل وزن — اكتبه تاني (مثلًا «وزني 92.5»).` } };
  }
  const actions = [];
  // water (it can come with food: "eggs and 2 glasses of water")
  // (a water BILL is money, not a drink — «دفعت فاتورة المية 200», "water bill 300")
  const ml = /\b(bill|bills)\b|فاتور|فواتير/i.test(t) ? 0 : waterMl(t);
  // a workout
  const w = WORKOUT.find(([, re]) => re.test(t));
  if (w && !EAT.test(t)) {
    let min = minutesIn(t);
    const km = /(\d+(?:\.\d+)?)\s*(km|كيلو)/i.exec(latin(t));
    if (!min && km) min = Math.round(+km[1] * (w[0] === "walk" || w[0] === "walk-brisk" ? 12 : w[0] === "cycle" ? 3 : 7.5));
    if (min && min > 0 && min <= 600) return { actions: [{ kind: "workout", id: w[0], minutes: min }, ...(ml ? [{ kind: "water", ml }] : [])] };
  }
  // v8.6 (the 2-month test): "Ahmed paid me back 1000" / «أحمد رجعلي 1000» — the money comes in AND Ahmed's debt goes down
  { const lifeItems = (stores.life && stores.life.items) || [], first = (s) => fold(s || "").split(/\s+/)[0];
    const mo = /^\s*(?:i\s+)?(?:paid|gave|returned|paid back)\s+(?:back\s+)?(?:([\d٠-٩][\d٠-٩,.]*)\s+(?:egp\s+|le\s+|pounds?\s+)?to\s+(?:the\s+|my\s+)?([\p{L}]+)|(?:the\s+|my\s+)?([\p{L}]+)\s+([\d٠-٩][\d٠-٩,.]*))|^\s*(?:سددت|رجعت|دفعت)\s+(?:ل|لـ)\s*([\p{L}]+)\s+([\d٠-٩][\d٠-٩,.]*)/iu.exec(t);
    if (mo) { const who = mo[2] || mo[3] || mo[5], amt = +latin(mo[1] || mo[4] || mo[6] || "0").replace(/,/g, "");
      const c = lifeItems.find((x) => x.dir !== "in" && first(x.person || x.title) === first(who));
      if (c && amt) return { actions: [{ kind: "repay", id: c.id, who: c.person || who, amount: amt }, { kind: "money", items: [{ type: "expense", amount: amt, cat: "other", note: (c.person || who) + (/[\u0600-\u06ff]/.test(t) ? " — سداد" : tr(" — paid back")), date: isoDay(now) }] }] }; }
    const mi = /^\s*([\p{L}]+)\s+(?:paid|gave me|sent me|transferred)\s+(?:me\s+)?([\d٠-٩][\d٠-٩,.]*)/iu.exec(t);
    if (mi && !/^(i|we|you)$/i.test(mi[1])) { const c = lifeItems.find((x) => x.dir === "in" && first(x.person || x.title) === first(mi[1]));
      if (c) { const amt = +latin(mi[2]).replace(/,/g, ""); return { actions: [{ kind: "repay", id: c.id, who: c.person || mi[1], amount: amt }, { kind: "money", items: [{ type: "income", amount: amt, cat: "other", note: (c.person || mi[1]) + " paid back", date: isoDay(now) }] }] }; } } }
  { const m = /^\s*([\p{L}]+(?:\s[\p{L}]+)?)\s+(?:paid me back|paid back|returned|gave me back|settled|رجعلي|رجّعلي|سددلي|سدد|دفعلي|ادالي|اداني)\s*([\d٠-٩][\d٠-٩,.]*)?/iu.exec(t);
    if (m) { const who = m[1].trim(), amt = m[2] ? +latin(m[2]).replace(/,/g, "") : 0;
      const items = ((stores.life && stores.life.items) || []).filter((c) => c.dir === "in" && fold(c.person || c.title || "").split(/\s+/)[0] === fold(who).split(/\s+/)[0]);
      if (items.length || amt) return { actions: [...(items.length ? [{ kind: "repay", id: items[0].id, who, amount: amt }] : []), ...(amt ? [{ kind: "money", items: [{ type: "income", amount: amt, cat: "other", note: who + (/[\u0600-\u06ff]/.test(t) ? " رجّع" : tr(" paid back")), date: isoDay(now) }] }] : [])] }; } }
  // v8.6 (the 2-month test: "electricity bill 650 due on the 10th" became a 10 EGP expense): a bill with its due day is a bill to
  // pay — every month on that day, in People & plans — and its amount is the money, not the day
  { const due = /\b(?:due|by)\b(?:\s+on)?(?:\s+the)?\s+(\d{1,2})(?:st|nd|rd|th)?\b|(?:يستحق|ميعاده|ميعادها|بتتدفع)\s*(?:يوم)?\s*([\d٠-٩]{1,2})/i.exec(latin(t));
    if (due && /\b(bill|electricity|water|internet|phone|gas|rent|school|fees|subscription|insurance)\b|فاتور|كهربا|ميه|مياه|نت|غاز|ايجار|إيجار|مصاريف|اشتراك|تأمين/i.test(t)) {
      const day = +(due[1] || latin(due[2] || "")), amt = Math.max(0, ...latin(t).replace(due[0], " ").match(/\d[\d,]*(?:\.\d+)?/g)?.map((x) => +x.replace(/,/g, "")) || [0]);
      if (amt > 0 && day >= 1 && day <= 31) { const c = chatLifeIntent(latin(t).replace(due[0], " ").replace(/\s+/g, " ").trim() + " every month on the " + day + "th", { now }); if (c) return { actions: [{ kind: "life", c: { ...c, amount: amt } }] }; }
    } }
  // a debt / installment / savings circle — and a deadline
  // REPAIR P3: a shared spending — the whole amount went out of Money, the person owes their share (People & plans)
  { const sp = splitOf(t); if (sp) { const c = chatLifeIntent(sp.person + " owes me " + sp.share, { now });
      const r = readLocal(fixTypos(sp.note + " " + sp.total), { today: isoDay(now) }), it = (r.items || [])[0];
      if (c) return { actions: [{ kind: "money", items: [{ type: "expense", amount: sp.total, cat: (it && it.cat) || "other", note: sp.note, date: (it && it.date) || isoDay(now), account: "", src: t }] }, { kind: "life", c: { ...c, note: sp.note } }] }; } }
  const life = chatLifeIntent(t, { now });   // (v9.9.26: the day it was asked, never the phone clock — a Friday "on Friday" test failed on a real Friday)
  // persona 9 (a year of daily use): "netflix 250" typed every month made 12 Netflix subscriptions (Safe to spend took all 12 off).
  // A subscription that is already there is paid this month: the money goes out, the plan's payment is ticked.
  if (life && life.kind === "subscription") {
    const nm = (c) => fold(String(c.person || c.title || c.name || "")).trim();
    // (REPAIR P1: one name per service — a line saved under an old name, «Apple» / «Shahid VIP», is the same subscription)
    const same = ((stores.life && stores.life.items) || []).find((c) => c.kind === "subscription" && nm(c) && (nm(c) === nm(life) || sameService(c.person || c.title || c.name, life.person || life.title || life.name)));
    if (same) { const amt = life.amount || same.amount || 0, who = same.person || same.title || same.name;
      return { actions: [{ kind: "repay", id: same.id, who, amount: amt, plan: true }, ...(amt ? [{ kind: "money", items: [{ type: "expense", amount: amt, cat: "bills", note: who, date: isoDay(now) }] }] : [])] }; }
  }
  if (life) return { actions: [{ kind: "life", c: life }] };
  const dl = chatDeadlineIntent(t, { now });
  if (dl) return { actions: [{ kind: "deadline", d: dl }] };
  // v8.6 (the 2-month test: "fuel 500" was logged as FOOD — ful medames — and "maid 400" went to Chat): a spending word or just
  // "something + an amount" is money, unless it was eaten ("ate", «اكلت») — the food reader must not take "fuel" for «فول»
  { const hasNum = /\d/.test(latin(t)), catHit = Object.entries(CAT_WORDS).some(([k, re]) => !["food", "groceries", "coffee", "salary"].includes(k) && re.test(t))
      || !["other", "food", "groceries", "coffee", "salary", ""].includes(catOf(t) || "")   // (REPAIR P2: «الصيدليه» = «الصيدلية» — logtext.catOf decides, one reader)
      || (PAID_FOR.test(t) && !REQ.test(t) && !NOT_A_LOG.test(t) && !FUTURE_PAY.test(t));   // v9.9.18: «المغسلة 18000 والميكانيكي 2500»
    const short = /^\s*[\p{L}][\p{L}\s'’-]{1,30}\s+[\d٠-٩][\d٠-٩,.]*\s*(?:egp|le|pounds?|جنيه|ج)?\s*$|^\s*[\d٠-٩][\d٠-٩,.]*\s*(?:egp|le|pounds?|جنيه|ج)?\s+[\p{L}][\p{L}\s'’-]{1,30}$/iu.test(t);
    if (hasNum && !EAT.test(t) && !ml && !WEIGHT.test(t) && !/شربت|drank/.test(t) && (catHit || (short && !readMealText(t).items.some((x) => x.kcal != null && !/^(ful|ful-sandwich)$/.test(x.id) || false)) || (short && numLost(t)))) {
      const r = readLocal(t, { today: isoDay(now) }); const lost = short && numLost(t);
      const items = r.items.filter((x) => x.amount >= 1).map((x) => (lost && x.cat === "other" ? { ...x, cat: "food" } : x));
      if (items.length) return { actions: [{ kind: "money", items }] };
    } }
  // food (and money spent on it)
  // (the water phrase is taken out first — "2 glasses of water" is water, not food: "glasses" read as molasses)
  const rest = ml ? fold(t).replace(WATER, " ") : t;
  // v6.43 (Ali's "I had koshari for lunch and paid 85 pounds"): the part about money is not food — the food reader reads only
  // the other parts (it said "Not found: paid pounds")
  // (v10.9.19 C1A: "spent 45,000 on lunch" was split at the thousands comma and saved as "Fried egg on toast" — a comma before three digits is part of the number)
  const parts = rest.split(/\s*(?:,(?!\d{3}\b)|،|;|\band then\b|\bthen\b|\band\b|\s+و(?=\s*(?:دفعت|صرفت|اشتريت|بـ?\d))|\s+و\s+)\s*/i).filter(Boolean);
  const isMoney = (x) => MONEY_VERB.test(x) || (CURRENCY.test(x) && /\d/.test(latin(x)));
  const foodText = parts.length > 1 && parts.some(isMoney) && parts.some((x) => !isMoney(x)) ? parts.filter((x) => !isMoney(x)).join(", ") : rest;
  const meal = readMealText(foodText);
  const foods = (meal.items || []).filter((x) => x.kcal != null);
  const money = MONEY_VERB.test(rest) || CURRENCY.test(rest);
  const today = isoDay(now);
  if (foods.length && FUTURE.test(t) && !EAT.test(t)) return { actions: [], chat: true };
  // v9.0 (the sentence bank: "give me tips to sleep better" was logged as butter): a request is never food eaten, unless it says so
  // v9.0 (the full test run: the marble riddle's "coffee table" logged a coffee; «اوصف الونش في سطر» logged sugar): a long sentence
  // that doesn't say it was eaten or drunk is never food
  // v9.1 (e2e_v736compare: "Geely Galaxy M9 vs Lynk & Co 900" was logged as dinner): a comparison is a question, never food eaten
  if (!EAT.test(t) && /\b(vs\.?|versus|compare|comparison|or better)\b|مقارن|قارن|\bvs\b/i.test(t)) return { actions: [], chat: true };
  if (!EAT.test(t) && /^\s*(اوصف|أوصف|وصف|صف|عرفني|احكيلي|احكي لي|فهمني|ترجم|ترجملي|لخص|لخصلي)/.test(t)) return { actions: [], chat: true };
  if (!EAT.test(t) && REQ.test(t)) return { actions: [], chat: true };
  if (foods.length && (EAT.test(t) || !money)) {
    // the eaten foods are counted; a price said with them ("80 pounds") is the money part
    actions.push({ kind: "food", meal: mealOf(t, now), items: foods, unknown: meal.unknown || [] });
    if (money) { const r = readLocal(t, { today }); const it = r.items.filter((x) => x.amount >= 1)[0];
      // (the expense is named after what was eaten: "Koshari", not "paid 85 pounds")
      const named = foods.map((x) => x.name.replace(/\s*\(.*\)$/, "")).slice(0, 3).join(", ");
      // v8.6 ("spent 200 on lunch and 50 on coffee and 30 tip" kept only the 200): every amount said is its own expense
      const all = r.items.filter((x) => x.amount >= 1);
      if (all.length > 1) actions.push({ kind: "money", items: all.map((x) => ({ ...x, cat: x.cat === "other" && x === all[0] ? "food" : x.cat })) });
      else if (it) actions.push({ kind: "money", items: [{ ...it, amount: it.amount, cat: it.cat === "other" ? "food" : it.cat, note: foodText !== rest && named ? named : it.note }] }); }
  } else if (money || Object.entries(CAT_WORDS).some(([k, re]) => k !== "food" && re.test(rest)) || Object.entries(WORLD_CAT).some(([k, re]) => k !== "food" && re.test(rest))   // v10.9.19: «обед 150, такси 60»
    // v9.0 (the sentence bank: "lunch 150" and «غدا 150» — the examples on Home itself — went to Chat): a meal or a label with an
    // amount and no food named is money spent on food
    // (the 1M test: "lunch for 250 at the mall", "breakfast for 95 at Zooba" — the place after the amount kept it from money)
    || (/^\s*[\p{L}][\p{L}\s'’-]{1,30}\s+[\d٠-٩][\d٠-٩,.]*\s*(?:egp|le|pounds?|جنيه|ج)?(?:\s+(?:at|from|in|في|من)\s+[\p{L}][\p{L}\s'’&.-]{1,30})?\s*$/iu.test(rest) && !foods.length)) {
    const r = readLocal(rest, { today });
    const items = r.items.filter((x) => x.amount >= 1).map((x) => (EAT.test(rest) && x.cat === "other" ? { ...x, cat: "food" } : x));
    if (items.length) actions.push({ kind: "money", items });
  }
  if (ml && !actions.some((a) => a.kind === "water")) actions.push({ kind: "water", ml });
  return actions.length ? { actions } : { actions: [], chat: true };
}

// ---- doing it ------------------------------------------------------------------------------------------------------------------------
const MEAL_AR = { breakfast: "الفطار", lunch: "الغداء", dinner: "العشاء", snacks: "السناكس" };
const EMPTY_DAY = { meals: {}, water: 0, workouts: [] };
/** The same empty money book Money (Yusr) makes on its first open — Yusr fills in the rest of its settings when it loads it. */
export function starterLedger(now = Date.now()) {
  const cur = homeCurrency(null), c = (savedCountry() || "").toUpperCase();
  return { lang: "en", premium: { active: false }, theme: "midnight", ui: { accent: "", fs: "m", tabs: { trends: 1, accounts: 1, goals: 1, notes: 1, zakat: 1, bills: 1 }, title: "Yusr", period: "month", dec: 1, wk: "mon" },
    country: c, currency: cur, pin: null, accounts: [{ id: "a" + now.toString(36), name: tr("Cash"), emoji: "💵", currency: cur, start: 0 }],   /* v10.8 (persona walk): «Cash» showed in English in Arabic */ txns: [], budgets: { overall: 0, cats: {} },
    recurring: [], customCats: [], goals: [], debts: [], projects: [] };
}
/** Apply one action to the stores → { stores: { key: value }, done: { en, ar }, open, need?: "reminder" | "note" | "period" | "money-setup" } */
export function apply(a, stores, { now = Date.now() } = {}) {
  const day = fitToday(new Date(now));
  const fit = stores.fit || { profile: null, days: {}, weights: [] };
  const fitDay = (fn) => ({ ...fit, days: { ...(fit.days || {}), [day]: fn({ ...EMPTY_DAY, ...((fit.days || {})[day] || {}) }) } });
  switch (a.kind) {
    case "food": {
      const items = a.items.map(({ alts, box, readBase, ...x }) => ({ ...x, t: now }));   // v8.6: no swap lists kept (storage)
      const kcal = Math.round(items.reduce((s, x) => s + (x.kcal || 0), 0));
      const names = items.map((x) => x.name), namesAr = items.map((x) => x.ar || x.name);
      const left = a.unknown && a.unknown.length ? a.unknown.join(", ") : "";
      return { stores: { "attune:fit:v1": fitDay((d) => ({ ...d, meals: { ...d.meals, [a.meal]: [...((d.meals || {})[a.meal] || []), ...items] } })) }, open: "fit",
        done: { en: `Logged for ${a.meal}: ${names.join(", ")} — ${kcal} kcal.${left ? ` Not found: ${left} (add it in Fit & Food).` : ""}${fit.profile ? "" : " Set up Fit & Food once to see it against your goal."}`, ar: `اتسجل في ${MEAL_AR[a.meal]}: ${namesAr.join("، ")} — ${kcal} سعر.${left ? ` معرفتش: ${left} (ضيفه في الأكل واللياقة).` : ""}${fit.profile ? "" : " ظبّط الأكل واللياقة مرة واحدة عشان تشوف هدفك."}` } };
    }
    case "water": {
      const nd = fitDay((d) => ({ ...d, water: (d.water || 0) + a.ml }));
      return { stores: { "attune:fit:v1": nd }, open: "fit", done: { en: `Water +${a.ml} ml — ${(nd.days[day].water / 1000).toFixed(2).replace(/0$/, "")} L today.`, ar: `مية +${a.ml} مل — ${(nd.days[day].water / 1000).toFixed(2).replace(/0$/, "")} لتر النهارده.` } };
    }
    case "weight":
      return { stores: { "attune:fit:v1": { ...fit, weights: [...(fit.weights || []).filter((x) => x.d !== day), { d: day, kg: a.kg }], profile: fit.profile ? { ...fit.profile, kg: a.kg } : fit.profile } }, open: "fit",
        done: { en: `Weight saved: ${a.kg} kg.`, ar: `اتحفظ الوزن: ${a.kg} كجم.` } };
    case "workout": {
      const ex = EXERCISES.find((e) => e.id === a.id) || EXERCISES[0];
      const kg = (fit.profile && fit.profile.kg) || 70, kcal = burned(ex.met, kg, a.minutes);
      return { stores: { "attune:fit:v1": fitDay((d) => ({ ...d, workouts: [...(d.workouts || []), { name: ex.en, min: a.minutes, kcal, t: now }] })) }, open: "fit",
        done: { en: `Workout logged: ${ex.en}, ${a.minutes} min — about ${kcal} kcal burned.`, ar: `اتسجل التمرين: ${ex.ar}، ${a.minutes} دقيقة — حرقت نحو ${kcal} سعر.` } };
    }
    case "money": {
      // v8.6 (the first-day test: "spent 250 on lunch" on Home opened Money and recorded NOTHING — the money book only exists after
      // Money is opened once): a new person's first entry starts the book here, with one Cash account in their own currency
      const ledger = stores.ledger || starterLedger(now);
      const r = appendToLedger(ledger, a.items, now);
      // (v10.9.12: the entry's own currency in the "added" line — "Expense added: 9.99 USD", never "9.99 EGP")
      const curs = [...new Set(a.items.map((x) => x.currency).filter(Boolean))];
      const sum = a.items.reduce((s, x) => s + x.amount, 0), cur = (curs.length === 1 ? curs[0] : "") || ledger.currency || "";
      const out = a.items.every((x) => x.type === "expense");
      return { stores: { "ledger.v3": r.ledger }, open: "money",
        done: { en: `${out ? "Expense" : "Money"} added: ${num(sum)} ${cur} — ${a.items.map((x) => x.note || x.cat).join(", ")}.`, ar: `${out ? "اتضاف مصروف" : "اتضاف مبلغ"}: ${num(sum)} ${cur} — ${a.items.map((x) => x.note || x.cat).join("، ")}.` } };
    }
    case "repay": {
      // the amount goes against what is still owed (life.js payAmount on the first unpaid payment; the rest is worked out again)
      const life = stores.life || { items: [] }, c = (life.items || []).find((x) => x.id === a.id);
      if (!c) return { stores: {}, done: { en: "", ar: "" } };
      const s = scheduleOf(c, now), nx = s.find((x) => !x.paid); if (!nx) return { stores: {}, open: "life", done: { en: `${a.who} had nothing left to pay.`, ar: `${a.who} مكانش عليه حاجة.` } };
      const next = a.amount ? payAmount(life, c.id, nx.i, a.amount) : togglePaid(life, c.id, nx.i);
      const left = progressOf(next.items.find((x) => x.id === c.id), now).left;
      if (a.plan) return { stores: { "attune:life:v1": next }, open: "life", done: { en: `${a.who}: this month's ${num(a.amount || c.amount || 0)} paid.`, ar: `${a.who}: اتدفع ${num(a.amount || c.amount || 0)} بتوع الشهر ده.` } };
      return { stores: { "attune:life:v1": next }, open: "life", done: { en: `${a.who}: ${a.amount ? num(a.amount) + " paid back" : "paid"}${left != null ? ` — ${num(left)} still owed` : ""}.`, ar: `${a.who}: رجّع ${a.amount ? num(a.amount) : ""}${left != null ? ` — فاضل ${num(left)}` : ""}.` } };
    }
    case "dose": {
      const care = stores.care || { meds: [], taken: {} }, m = (care.meds || []).find((x) => x.id === a.medId);
      if (!m) return { stores: {}, done: { en: "That medicine isn't in Family health.", ar: "الدوا ده مش موجود في صحة العائلة." }, open: "care" };
      const d = new Date(now), hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, dayKey = isoDay(now);
      const open = (m.times || []).filter((x) => !(care.taken || {})[`${m.id}|${dayKey}|${x}`]);
      const t = open.sort((x, y) => Math.abs(toMin(x) - toMin(hhmm)) - Math.abs(toMin(y) - toMin(hhmm)))[0];
      if (!t) return { stores: {}, open: "care", done: { en: `Every ${m.name} dose today is already ticked.`, ar: `كل جرعات ${m.name} اليوم مُعلَّمة بالفعل.` } };
      return { stores: { "attune:care:v1": markTaken(care, `${m.id}|${dayKey}|${t}`, now) }, open: "care", done: { en: `Ticked: ${m.name} (the ${t} dose).`, ar: `عُلّمت: ${m.name} (جرعة ${t}).` } };
    }
    case "bp": {
      const care = stores.care || { members: [], meds: [], labs: [], taken: {} };
      const me = (care.members || [])[0];
      const n = addBloodPressure(care, me ? me.id : "", a.sys, a.dia, a.pulse, now), x = bpLevel(a.sys, a.dia);
      const say = { high2: ["— very high. If you have chest pain, a headache or blurred vision, get help now.", "— عالي جدًا. لو عندك ألم في الصدر أو صداع أو زغللة، اطلب مساعدة دلوقتي."], high: ["— high; check it again later.", "— عالي؛ قيسه تاني بعد شوية."], low: ["— low.", "— واطي."], ok: ["", ""] }[x];
      return { stores: { "attune:care:v1": n }, open: "care", done: { en: `Blood pressure saved: ${a.sys}/${a.dia}${a.pulse ? `, pulse ${a.pulse}` : ""} ${say[0]}`.trim(), ar: `اتحفظ الضغط: ${a.sys}/${a.dia}${a.pulse ? `، النبض ${a.pulse}` : ""} ${say[1]}`.trim() } };
    }
    case "sleep": {
      const fit = stores.fit || { days: {} }, day = isoDay(now), d0 = (fit.days || {})[day] || EMPTY_DAY;
      const nd = { ...fit, days: { ...(fit.days || {}), [day]: { ...d0, sleep: a.minutes } } }, h = Math.floor(a.minutes / 60), m = a.minutes % 60;
      return { stores: { "attune:fit:v1": nd }, open: "fit", done: { en: `Sleep saved: ${h} h${m ? ` ${m} min` : ""}.`, ar: `اتحفظ النوم: ${h} ساعة${m ? ` و${m} دقيقة` : ""}.` } };
    }
    case "family": {
      const fam = stores.family && stores.family.me ? stores.family : null;
      if (!fam) return { stores: {}, open: "family", done: { en: "Start the family space first (Family → your name) — then this goes on the shared list.", ar: "ابدأ مساحة العيلة الأول (العيلة ← اسمك) — وبعدها ده يروح على القايمة المشتركة." } };
      if (a.fam.kind === "items") { const r = famItems(fam, a.fam.text, "", now); return { stores: { [FAMILY_KEY]: r.f }, open: "family", done: r.added.length ? { en: `On the family list: ${r.added.join(", ")}.`, ar: `اتضاف لقايمة البيت: ${r.added.join("، ")}.` } : { en: "Already on the family list.", ar: "موجود في قايمة البيت." } }; }
      const n = famExpense(fam, { amount: a.fam.amount, what: a.fam.what }, now);
      return { stores: { [FAMILY_KEY]: n }, open: "family", done: { en: `You paid ${num(a.fam.amount)} for the house${a.fam.what ? ` (${a.fam.what})` : ""} — shared by the family.`, ar: `دفعت ${num(a.fam.amount)} للبيت${a.fam.what ? ` (${a.fam.what})` : ""} — متقسمة على العيلة.` } };
    }
    case "pot": {
      const data = addPot(loadPots(), a.pot, now), p = data.pots[data.pots.length - 1];
      const plan = planMonth({ ledger: stores.ledger, life: stores.life, pots: data, now }), pp = plan.pots.find((x) => x.id === p.id) || {};
      const by = p.by ? ` by ${p.by}` : "", byAr = p.by ? ` لحد ${p.by}` : "";
      if (p.per > 0) return { stores: { [POTS_KEY]: data }, open: "planner", done: { en: `Saving ${num(p.per)} a month for ${p.name} — ${num(p.per * 12)} a year, ${num(pp.byYearEnd || 0)} by 31 December. Safe to spend keeps it aside.`, ar: `هتحوّش ${num(p.per)} كل شهر لـ${p.name} — ${num(p.per * 12)} في السنة، و${num(pp.byYearEnd || 0)} لحد 31 ديسمبر. «تقدر تصرف» هيسيبهم على جنب.` } };
      return { stores: { [POTS_KEY]: data }, open: "planner", done: { en: `Saving for ${p.name}: ${num(pp.target || p.target)}${by} — ${num(pp.monthly || 0)} a month. Safe to spend keeps it aside.`, ar: `تحويش ${p.name}: ${num(pp.target || p.target)}${byAr} — ${num(pp.monthly || 0)} في الشهر. «تقدر تصرف» هيسيبهم على جنب.` } };
    }
    case "sugar": {
      const care = stores.care || { members: [], meds: [], labs: [], taken: {} };
      const me = (care.members || [])[0];
      const n = addGlucose(care, me ? me.id : "", a.value, a.unit, now);
      const low = (a.unit === "mmol/L" ? a.value * 18 : a.value) < 70;
      return { stores: { "attune:care:v1": n }, open: "care", low,
        done: low ? { en: `Saved ${a.value} ${a.unit} — LOW. Take 15 g of fast sugar now (½ cup of juice or 1 tablespoon of honey) and check again in 15 minutes.`, ar: `اتحفظت ${a.value} ${a.unit} — واطية. خد ١٥ جرام سكر سريع دلوقتي (نص كوباية عصير أو معلقة عسل) وقيس تاني بعد ١٥ دقيقة.` }
          : { en: `Blood sugar saved: ${a.value} ${a.unit}.`, ar: `اتحفظت قراءة السكر: ${a.value} ${a.unit}.` } };
    }
    case "life": {
      const life = stores.life || { v: 1, items: [] };
      const r = addCommitment(life, a.c, now), c = a.c;
      const amt = c.amount ? `${num(c.amount)} ${c.currency || ""}${c.every ? " / " + c.every : ""}` : "";
      // v9.4 (Ali: 19,500 became 20,000 and the message only said "2,500 / month"): the payments, the total and a smaller last one
      // are said, so a wrong total is seen at once
      const sc = c.count > 1 ? scheduleOf(c, now) : [], last = sc.length ? sc[sc.length - 1].amount : 0, tot = c.total || 0;
      const enX = sc.length ? ` · ${sc.length} payments · ${num(tot)} in all${last && Math.abs(last - c.amount) >= 1 ? ` (the last one ${num(last)})` : ""}` : "";
      const arX = sc.length ? ` · ${sc.length} دفعات · ${num(tot)} في الإجمالي${last && Math.abs(last - c.amount) >= 1 ? ` (آخر قسط ${num(last)})` : ""}` : "";
      // persona 9 (Ali picked H-D 2): the first "netflix 250" sets up the plan (from next month) — and asks whether this month's
      // was paid today, one tap (the money total was 250 short)
      const followUp = c.kind === "subscription" && c.amount > 0 ? { en: "Paid today", ar: "اتدفع النهارده", actions: [{ kind: "money", items: [{ type: "expense", amount: c.amount, cat: "bills", note: c.title || c.person || "subscription", date: isoDay(now) }] }] } : null;
      return { stores: { "attune:life:v1": r }, open: "life", followUp, done: { en: `Saved in People & plans: ${[c.person, c.title || c.kind, amt].filter(Boolean).join(" · ")}${enX}.`, ar: `اتحفظ في الناس والالتزامات: ${[c.person, c.title || KIND_AR[c.kind] || c.kind, amt].filter(Boolean).join(" · ")}${arX}.` } };
    }
    case "subPay": {
      const r = subPay(stores.life || { v: 1, items: [] }, a, now);
      return { stores: { "attune:life:v1": r.data }, open: "life", done: r.isNew ? { en: tr("Added to Subscriptions: {n} · {a} a month", { n: a.name, a: num(a.amount) }), ar: `اتضاف للاشتراكات: ${a.name} · ${num(a.amount)} في الشهر` }
        : { en: tr("{n} paid this month: {a}", { n: a.name, a: num(a.amount) }), ar: `${a.name} اتدفع الشهر ده: ${num(a.amount)}` } };
    }
    case "teach": {
      const dir0 = stores.people || loadDir(), teach0 = stores.noteteach || loadTeach();
      const r = applyTeach(a.x, { dir: dir0, teach: teach0, now });
      const out = { "attune:people:v1": r.dir, "attune:noteteach:v1": r.teach };
      if (r.watch) out["attune:watch:v1"] = [...(stores.watch || loadWatch()), newRule(r.watch, now)];
      return { stores: out, need: r.watch ? "watch" : "", open: a.x.kind === "who" ? "people" : "recall", done: { en: tr("Learnt: {l}", { l: teachLine(a.x, { tr }) }), ar: "اتعلمت: " + teachLine(a.x, { ar: true }) } };
    }
    case "lifeEdit": {
      const life = stores.life || { v: 1, items: [] };
      return { stores: { "attune:life:v1": applyEdit(life, a.e, now) }, open: "life", done: { en: editDone(a.e, { tr, now }), ar: editDone(a.e, { ar: true, now }) } };
    }
    case "deadline": {
      const r = addDeadline(stores.radar || { items: [], seen: [] }, { ...a.d, source: "home" }, now);
      return { stores: r.dup ? {} : { "attune:radar:v1": r.data }, open: "radar", item: r.item, done: r.dup ? { en: `Already in Deadline Radar: ${r.item.title} (${dayWords(r.item.date, "en-GB")}).`, ar: `موجود خلاص في رادار المواعيد: ${r.item.title} (${dayWords(r.item.date, "ar-EG-u-nu-latn")}).` } : { en: `Deadline Radar will remind you: ${r.item.title} — ${dayWords(r.item.date, "en-GB")}.`, ar: `رادار المواعيد هيفكرك: ${r.item.title} — ${dayWords(r.item.date, "ar-EG-u-nu-latn")}.` } };
    }
    case "reminder": {
      const x = a.action, when = x.at ? new Date(x.at) : null;
      const fmt = { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" };
      const at = when ? when.toLocaleString(undefined, fmt) : "", atAr = when ? when.toLocaleString("ar-EG-u-nu-latn", fmt) : "";   // (persona 2: an English date in the Arabic line)
      return { stores: {}, need: "reminder", open: "reminders", done: { en: `${x.kind === "alarm" ? "Alarm" : x.kind === "timer" ? "Timer" : "Reminder"} set: ${x.title}${at ? " — " + at : ""}.`, ar: `${x.kind === "alarm" ? "اتظبط المنبه" : x.kind === "timer" ? "اتظبط التايمر" : "اتظبط التذكير"}: ${x.title}${atAr ? " — " + atAr : ""}.` } };
    }
    case "note": return { stores: {}, need: "note", open: "memory", done: { en: "Kept in Mind — searchable any time.", ar: "اتحفظ في عقلي — تقدر تدوّر عليه في أي وقت." } };
    case "period": return { stores: {}, need: "period", open: "cycle", done: { en: "Logged in Cycle.", ar: "اتسجل في الدورة." } };
    default: return { stores: {}, done: { en: "", ar: "" } };
  }
}
const toMin = (hm) => { const [h, m] = String(hm).split(":").map(Number); return h * 60 + (m || 0); };

/** v9.1 (Ali, 3 Nov, picked A: "strong code, the small model chooses the meaning, and if it's unsure it asks me 2 or 3 options"):
 *  is the code SURE of what it would record? Sure = the sentence carries a clear sign: paid / spent / bought, a currency or a
 *  spending kind (lunch, maid, fuel…) for money; ate / drank / a meal for food — or every word of it is the food itself
 *  ("koshary", "2 eggs and toast"). Unsure ("co 900", "stop, just say yes", "Geely Galaxy M9") → the model decides, then the person. */
const FILL = new Set("a an the and of with plate plates piece pieces cup cups glass glasses bowl slice slices can cans bottle some little big small half one two three four five و طبق طبقين حتة حته كوباية كوبايه كوب نص شوية علبة".split(" "));
const PAID_FOR = /\b(haircut|hair cut|vet|maid|nanny|driver|cleaner|cleaning|plumber|electrician|carpenter|painter|mechanic|tutor|teacher|lesson|barber|salon|laundry|tips?|gift|donation|charity|zakat|sadaqa|doorman|bawab|parking|tolls?|fine|repair|service)\b|خدامة|خدامه|شغالة|شغاله|دادة|سواق|سباك|كهربائي|كهربائى|نجار|نقاش|ميكانيكي|مغسلة|المغسلة|بيطري|البيطري|مدرس|درس|حلاق|كوافير|مكوجي|مكوجى|بواب|البواب|زكاة|زكاه|صدقة|صدقه|هدية|هديه|باركينج|جراج|غرامة|مخالفة|تصليح|صيانة/i;
export function doSure(text, { now = Date.now(), stores = {} } = {}) {
  const t = fixTypos(String(text || "").trim()); if (!t) return true;
  let u; try { u = understand(text, { now, stores }); } catch (e) { return true; }
  // v9.4 the number guard: an amount said that is not in what would be recorded → not sure (Chat asks, never records it silently)
  try { if ((u.actions || []).length && missingAmounts(t, u.actions).length) return false; } catch (e) {}
  for (const a of u.actions || []) {
    if (a.kind === "money") {
      // v9.9.15 (the 10,000-sentence run: "reminder to book the dentist in 20 minutes" → 20 spent on health; "the code is 4821" → 4,821
      // on food; "we are 4 people"; "give me 5 ideas for a gift" → 5 on gifts; "I will pay Ahmed 4500 next week" → paid today): a
      // request, a reminder, something not paid yet, or a number that is a time / a count / a code is never saved without asking
      if (REQ.test(t) || NOT_A_LOG.test(t) || FUTURE_PAY.test(t)) return false;
      if (!CURRENCY.test(t) && (a.items || []).some((x) => !amountIsMoney(t, x.amount))) return false;
      if (MONEY_VERB.test(t) || CURRENCY.test(t)) continue;
      if ((a.items || []).every((x) => x.cat && x.cat !== "other")) continue;
      if (PAID_FOR.test(t)) continue;
      return false;
    }
    if (a.kind === "food") {
      if (EAT.test(t) || MEAL_OF.some(([, re]) => re.test(t))) continue;
      let rest = " " + t.toLowerCase().replace(/[,،.;!?؟]/g, " ") + " ";
      for (const it of a.items || []) for (const w of String(it.said || "").toLowerCase().split(/\s+/)) if (w) rest = rest.replace(new RegExp("(^|\\s)" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=\\s)", "g"), " ");
      const left = rest.split(/\s+/).filter((w) => w && !/^[\d٠-٩.,]+[a-z]*$/.test(w) && !FILL.has(w));
      if (left.length) return false;
    }
  }
  return true;
}

/** v9.9.4 M1 (Ali: "make the guidelines strict, because I don't want the code saving things wrong"): one check before ANYTHING read
 *  from typed / spoken words is saved. → null (sure: save) or { en, ar, why } — the question shown instead ("Save this? Expense 900
 *  — co" · Yes / No). The person's Yes saves it; nothing is saved on a guess. Tests: tests/unit/v994strict.test.mjs. */
export function describeAction(a) {
  if (!a) return "";
  if (a.kind === "money") return (a.items || []).map((x) => (x.type === "income" ? "Income " : "Expense ") + num(x.amount) + (x.note ? " — " + x.note : x.cat && x.cat !== "other" ? " — " + x.cat : "")).join(" · ");
  if (a.kind === "food") return "Food: " + (a.items || []).map((x) => x.said || x.name || "").filter(Boolean).join(", ");
  if (a.kind === "life" && a.c) return [a.c.person, a.c.title || a.c.kind, a.c.amount ? num(a.c.amount) + (a.c.every ? " / " + a.c.every : "") : ""].filter(Boolean).join(" · ");
  if (a.kind === "reminder" && a.action) return "Reminder: " + (a.action.title || "");
  if (a.kind === "repay") return (a.who || "") + " paid " + num(a.amount || 0);
  return a.kind;
}
export function strictCheck(text, u, { now = Date.now(), stores = {} } = {}) {
  const acts = (u && u.actions) || []; if (!acts.length) return null;
  const sure = new Set(["teach", "lifeEdit", "subPay", "note"]);   // these have their own checks (and ask on their own)
  const q = (why, s) => ({ why, en: "Save this? {s}", s, ar: "أحفظ ده؟ " + s });
  for (const a of acts) {
    if (sure.has(a.kind)) continue;
    if (a.kind === "money" && (a.items || []).some((x) => !(x.amount >= 1) || x.amount > 5e6)) return q("amount", describeAction(a));
    if (a.kind === "reminder" && a.action && a.action.kind === "reminder" && (!a.action.at || a.action.at < now - 60000)) return q("time", describeAction(a));
    if (a.kind === "life" && a.c && !(a.c.amount > 0)) return q("plan", describeAction(a));
  }
  if (!doSure(text, { now, stores })) return q("unsure", acts.filter((a) => !sure.has(a.kind)).map(describeAction).join(" · "));
  return null;
}
