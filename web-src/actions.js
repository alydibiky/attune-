/* ---- reminders and phone actions --------------------------------------------
   "Remind me tomorrow at 9 to call Ahmed", "صحيني الساعة 6", "حط ميعاد مع
   المهندس يوم الخميس الساعة 11", "ابعت لمحمود على الواتساب إني هتأخر".

   Split of work, on purpose:
   1. The MODEL decides what kind of action it is and pulls out the pieces
      (title, contact, phone, message, the time phrase copied word for word).
      Its answer is forced into an exact JSON shape by a GBNF grammar that the
      engine applies token by token — it cannot produce anything else. With a
      small model, "please answer in JSON" alone works only ~80–85% of the
      time; with the grammar it is 100% well-formed.
   2. THIS FILE turns the time phrase into a real date and time. Date
      arithmetic ("next Thursday", "بعد ساعتين") is exactly what small models
      get wrong, and it is easy to do exactly in code.
   3. The person sees a card with everything spelled out and taps to confirm.
      Nothing is scheduled, opened or sent without that tap.
   Without a model, the same parser plus keyword rules still handle the
   common cases (quickAction).                                                 */

import { easeTime } from "./sense.js";
import { weekendOf } from "./country.js";   // v9.9.17 "half past 6", "an hour and a half", «فكريني», «اعملي تذكير» → words the reader knows
import { tidyOrder } from "./askwords.js";
export const REMINDERS_KEY = "attune:reminders:v1";
export const KINDS = ["reminder", "alarm", "timer", "calendar", "whatsapp", "call", "none"];

// ---- digits and words -----------------------------------------------------------
const AR_DIGITS = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9" };
export function normDigits(s) { return String(s || "").replace(/[٠-٩۰-۹]/g, (d) => AR_DIGITS[d]); }

const NUM_WORDS = [
  [/\b(one|an?)\b|واحد(ة)?/i, 1], [/\btwo\b|اتنين|اثنين|إثنين/i, 2], [/\bthree\b|تلاتة|ثلاثة|تلات/i, 3],
  [/\bfour\b|اربعة|أربعة|اربع/i, 4], [/\bfive\b|خمسة|خمس/i, 5], [/\bsix\b|ستة|ست/i, 6], [/\bseven\b|سبعة|سبع/i, 7],
  [/\beight\b|تمانية|ثمانية|تمن/i, 8], [/\bnine\b|تسعة|تسع/i, 9], [/\bten\b|عشرة|عشر/i, 10], [/\beleven\b|حداشر|احد عشر/i, 11],
  [/\btwelve\b|اتناشر|اثنا عشر/i, 12], [/\bfifteen\b|ربع ساعة/i, 15], [/\btwenty\b|عشرين/i, 20], [/\bthirty\b|تلاتين|ثلاثين/i, 30],
];
function wordNum(s) { for (const [re, n] of NUM_WORDS) if (re.test(s)) return n; return null; }

const WEEKDAY = [
  [/\bsun(day)?\b|الحد|الاحد|الأحد/i, 0], [/\bmon(day)?\b|الاتنين|الإثنين|الاثنين/i, 1], [/\btue(s|sday)?\b|التلات|الثلاثاء|التلاتاء/i, 2],
  [/\bwed(nesday)?\b|الاربع|الأربع|الاربعاء|الأربعاء/i, 3], [/\bthu(rs|rsday)?\b|الخميس/i, 4], [/\bfri(day)?\b|الجمعة|الجمعه/i, 5],
  [/\bsat(urday)?\b|السبت/i, 6],
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_FULL = ["january", "february", "march", "april", "may", "june", "july", "august", "sept?(?:ember)?", "october", "november", "december"];
const AR_MONTHS = [/يناير/, /فبراير/, /مارس/, /ابريل|أبريل/, /مايو/, /يونيو/, /يوليو/, /اغسطس|أغسطس/, /سبتمبر/, /اكتوبر|أكتوبر/, /نوفمبر/, /ديسمبر/];

// Parts of the day, with the hour they mean when no hour is said, and whether
// an hour said with them is in the afternoon ("5 in the evening" = 17:00).
const DAYPART = [
  [/\b(this )?morning\b|الصبح|صباحا|صباحًا|الصباح|بدري/i, 9, "am"],
  [/\bnoon\b|midday|الضهر|الظهر/i, 12, "noon"],
  [/\b(this )?afternoon\b|العصر|بعد الضهر|بعد الظهر/i, 15, "pm"],
  [/\b(this )?evening\b|المغرب|مساء|مساءً|بالليل|باليل|الليلة|tonight/i, 20, "pm"],
  [/\bmidnight\b|نص الليل|منتصف الليل/i, 0, "midnight"],
];

function at(d, h, m) { const x = new Date(d); x.setHours(h, m || 0, 0, 0); return x; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

/**
 * A spoken time → a moment. English and Egyptian Arabic.
 * Returns { at: ms, allDay: bool, said: {day, time} } or null if there is no time in it.
 * `now` is a Date or ms.
 */
export function parseTime(text, nowIn) {
  const now = new Date(nowIn || Date.now());
  const s = normDigits(text).toLowerCase().replace(/[،,]/g, " ").replace(/\s+/g, " ");

  // 1. Relative: "in 20 minutes", "بعد ساعتين", "بعد نص ساعة"
  let m = s.match(/\b(?:in|after)\s+(\d+(?:\.\d+)?|an?|one|two|three|four|five|ten|fifteen|twenty|thirty|half an?)\s*(min(?:ute)?s?|hours?|hrs?|h|days?|weeks?|months?)\b/)
    || s.match(/(?:بعد|كمان|خلال)\s+(\d+(?:\.\d+)?|نص|ربع|ساعتين|يومين|دقيقتين|اسبوعين|أسبوعين|شهرين)?\s*(دقيقة|دقايق|دقائق|دقيقه|ساعة|ساعه|ساعات|يوم|ايام|أيام|ساعتين|يومين|دقيقتين|اسبوع|أسبوع|اسابيع|أسابيع|اسبوعين|أسبوعين|شهر|شهور|شهرين)?/);
  if (m && (m[1] || m[2])) {
    let n = null, unit = m[2] || "";
    const w = m[1] || "";
    if (/^\d/.test(w)) n = parseFloat(w);
    else if (/half|نص/.test(w)) n = 0.5;
    else if (/ربع/.test(w)) { n = 15; unit = "min"; }
    else if (w === "ساعتين" || unit === "ساعتين") { n = 2; unit = "hour"; }
    else if (w === "يومين" || unit === "يومين") { n = 2; unit = "day"; }
    else if (w === "دقيقتين" || unit === "دقيقتين") { n = 2; unit = "min"; }
    else if (/^(?:اسبوعين|أسبوعين)$/.test(w) || /^(?:اسبوعين|أسبوعين)$/.test(unit)) { n = 2; unit = "week"; }
    else if (w === "شهرين" || unit === "شهرين") { n = 2; unit = "month"; }
    else if (w) n = wordNum(w);
    else if (unit) n = 1;                                   // "بعد ساعة"
    if (n != null && unit) {
      // v9.9.38 (the 1M test, part D: "remind me in 2 weeks" rang on 1 January 1970): weeks and months are days too
      const weeks = /^(?:week|اسبوع|أسبوع|اسابيع|أسابيع)/.test(unit), months = /^(?:month|شهر|شهور)/.test(unit);
      const ms = /^(min|دقي|دقا|دقائ)/.test(unit) ? 60000 : /^(h|ساع)/.test(unit) ? 3600000 : 86400000;
      if (ms === 86400000) {
        let d = addDays(now, Math.round(n * (weeks ? 7 : 1)));
        if (months) { d = new Date(now); const day = d.getDate(); d.setMonth(d.getMonth() + Math.round(n)); if (d.getDate() !== day) d.setDate(0); }
        const t = clockIn(s);
        const h = t ? (t.ampm === "pm" && t.h < 12 ? t.h + 12 : t.ampm === "am" && t.h === 12 ? 0 : t.h) : 9;   // ("in 1 month at 8 pm" rang at 8 am)
        return { at: (t ? at(d, h, t.m) : at(d, 9, 0)).getTime(), allDay: !t, said: { day: "+" + n + "d", time: t ? "clock" : "" } };
      }
      return { at: now.getTime() + Math.round(n * ms), allDay: false, said: { day: "relative", time: "relative" } };
    }
  }

  // 2. The day
  let day = null, dayWord = "";
  if (/day after tomorrow|بعد بكرة|بعد بكره|بعد غد/.test(s)) { day = addDays(now, 2); dayWord = "+2"; }
  else if (/\btomorrow\b|بكرة|بكره|(?<![ء-ي])غدا(?![ء-ي])|(?<![ء-ي])غدًا|الغد(?![ء-ي])/.test(s)) { day = addDays(now, 1); dayWord = "+1"; }
  else if (/\btoday\b|\btonight\b|النهارده|النهاردة|اليوم|الليلة دي|انهارده/.test(s)) { day = new Date(now); dayWord = "0"; }
  if (!day) {
    for (const [re, wd] of WEEKDAY) if (re.test(s)) {
      let diff = (wd - now.getDay() + 7) % 7;
      if (diff === 0) diff = 7;                             // "on Thursday" said on a Thursday = next one
      day = addDays(now, diff); dayWord = "wd" + wd; break;
    }
  }
  if (!day) {
    // 25/9, 25-9-2026, 2026-09-25, 25 Sep, Sep 25, 25 سبتمبر
    let dm = s.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
    let y, mo, d;
    if (dm) { y = +dm[1]; mo = +dm[2] - 1; d = +dm[3]; }
    else if ((dm = s.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/))) { d = +dm[1]; mo = +dm[2] - 1; y = dm[3] ? (+dm[3] < 100 ? 2000 + +dm[3] : +dm[3]) : null; }
    else {
      const mi = MONTHS.findIndex((x) => new RegExp("\\b" + x + "(?:[a-z]*?)\\b").test(s) && new RegExp("\\b(?:" + MONTH_FULL[MONTHS.indexOf(x)] + "|" + x + "\\.?)(?![a-z])").test(s));   // v9.9.18: "Maria" is not March, "Mayar" not May
      const ai = AR_MONTHS.findIndex((re) => re.test(s));
      const mIdx = mi >= 0 ? mi : ai;
      const dd = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\b/);
      if (mIdx >= 0 && dd) { mo = mIdx; d = +dd[1]; y = null; }
    }
    if (mo != null && d >= 1 && d <= 31 && mo >= 0 && mo <= 11) {
      y = y || now.getFullYear();
      let cand = new Date(y, mo, d);
      if (cand.getMonth() === mo && cand.getDate() === d) {
        // v8.6 (persona 6: "remind me on 3/4 at 5pm" in October said "already passed"): a day and month without a year is the next
        // one; only a written year keeps a date in the past (and is then reported)
        const yearSaid = !!(dm && (dm[0].match(/^\d{4}-/) || dm[3]));
        if (cand < at(now, 0, 0) && !yearSaid) cand = new Date(y + 1, mo, d);
        day = cand; dayWord = "date";
      }
    }
  }
  if (!day) {
    // persona 2 (an Arabic week): «فكرني ادفع الكهربا يوم ١٠», "remind me on the 10th" — a day of the month alone is the next one
    const dn = s.match(/\bon the (\d{1,2})(?:st|nd|rd|th)?\b|\bon (\d{1,2})(?:st|nd|rd|th)\b|(?:^|\s)(?:يوم|في)\s+([\d٠-٩]{1,2})(?![\d٠-٩:/.])/);
    if (dn) {
      const d = +String(dn[1] || dn[2] || dn[3]).replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c));
      if (d >= 1 && d <= 31) {
        let cand = new Date(now.getFullYear(), now.getMonth(), d);
        if (cand < at(now, 0, 0) || cand.getDate() !== d) { cand = new Date(now.getFullYear(), now.getMonth() + 1, d); if (cand.getDate() !== d) cand = new Date(now.getFullYear(), now.getMonth() + 2, 0); }
        day = cand; dayWord = "date";
      }
    }
  }

  // 3. The time of day
  const t = clockIn(s);
  let dp = null;
  for (const [re, h, kind] of DAYPART) if (re.test(s)) { dp = { h, kind }; break; }

  if (!day && !t && !dp) return null;
  let hh, mm = 0, allDay = false;
  if (t) {
    hh = t.h; mm = t.m;
    if (t.ampm === "pm" && hh < 12) hh += 12;
    else if (t.ampm === "am" && hh === 12) hh = 0;
    else if (!t.ampm) {
      if (dp && (dp.kind === "pm") && hh < 12) hh += 12;
      else if (dp && dp.kind === "noon" && hh >= 1 && hh <= 5) hh += 12;   // «2 الضهر» = 2 pm (v6.8)
      else if (dp && dp.kind === "midnight" && hh === 12) hh = 0;
      else if (!dp && hh >= 1 && hh <= 6) hh += 12;        // "at 5" means 5 pm in everyday speech
    }
  } else if (dp) { hh = dp.h; }
  else { hh = 9; allDay = true; }                          // a day with no time: 9 am, and say so

  let base = day || new Date(now);
  let when = at(base, hh, mm);
  // No day said and the time already passed today → the next one.
  if (!day && when.getTime() <= now.getTime()) {
    if (t && !t.ampm && !dp && hh < 12 && at(now, hh + 12, mm) > now) when = at(now, hh + 12, mm);
    else when = at(addDays(now, 1), hh, mm);
  }
  return { at: when.getTime(), allDay, said: { day: dayWord, time: t ? "clock" : dp ? dp.kind : "" } };
}

// "9", "9:30", "9.30", "21:00", "9am", "9 pm", "الساعة 9", "الساعة 9 ونص", "9 وربع", "10 الا ربع"
function clockIn(s) {
  let m = s.match(/\b(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m\.|p\.m\.|ص|م)?(?![\d/])/);
  if (m && +m[1] <= 23 && +m[2] <= 59) return { h: +m[1], m: +m[2], ampm: ap(m[3]) };
  m = s.match(/\b(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)\b/);
  if (m && +m[1] >= 1 && +m[1] <= 12) return { h: +m[1], m: 0, ampm: ap(m[2]) };
  m = s.match(/(?:\bat\b|@|الساعة|الساعه|ساعة|الساعة ال|على|صحيني|صحّيني|صحيني الساعة|بكرة|بكره|tomorrow)\s*(\d{1,2})(?![\d/])(?:\s*(?:و\s*)?(نص|ربع|الا ربع|إلا ربع|الا تلت|تلت))?\s*(am|pm|ص|م)?/);
  if (m && +m[1] <= 23) {
    let h = +m[1], mi = 0;
    if (m[2]) { if (/الا ربع|إلا ربع/.test(m[2])) { h -= 1; mi = 45; } else if (/نص/.test(m[2])) mi = 30; else if (/ربع/.test(m[2])) mi = 15; else if (/تلت/.test(m[2])) mi = /الا/.test(m[2]) ? 40 : 20; }
    if (m[2] && /الا/.test(m[2]) && h < 0) h = 23;
    return { h, m: mi, ampm: ap(m[3]) };
  }
  // Arabic hour words: "الساعة تسعة"
  m = s.match(/(?:الساعة|الساعه)\s+(\S+)/);
  if (m) { const n = wordNum(m[1]); if (n && n <= 12) return { h: n, m: /ونص/.test(s) ? 30 : /وربع/.test(s) ? 15 : 0, ampm: null }; }
  return null;
}
function ap(x) { if (!x) return null; return /^(p|م)/.test(x) ? "pm" : "am"; }

/** "set a timer for 10 minutes", "تايمر ربع ساعة" → seconds, or 0. */
export function parseDuration(text) {
  const s = normDigits(text).toLowerCase();
  let total = 0, m;
  const re = /(\d+(?:\.\d+)?)\s*(h(?:ours?|rs?)?|ساعة|ساعه|ساعات|m(?:in(?:ute)?s?)?|دقيقة|دقيقه|دقايق|دقائق|s(?:ec(?:ond)?s?)?|ثانية|ثواني)\b/g;
  while ((m = re.exec(s))) {
    const n = parseFloat(m[1]); const u = m[2];
    total += /^(h|ساع)/.test(u) ? n * 3600 : /^(m|دقي|دقا|دقائ)/.test(u) ? n * 60 : n;
  }
  if (!total) {
    if (/نص ساعة|half an hour/.test(s)) total = 1800;
    else if (/ربع ساعة|quarter of an hour/.test(s)) total = 900;
    else if (/ساعتين/.test(s)) total = 7200;
    else if (/دقيقتين/.test(s)) total = 120;
    else if (/\b(an? )?hour\b|ساعة|ساعه/.test(s)) total = 3600;
  }
  return Math.round(total);
}

/** An Egyptian mobile or any international number → digits for wa.me / tel:, or "". */
export function normalizePhone(p) {
  let d = normDigits(p).replace(/[^\d+]/g, "");
  if (!d) return "";
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (/^01[0125]\d{8}$/.test(d)) d = "2" + d;          // 010/011/012/015 + 8 digits → +20
  return d.length >= 8 && d.length <= 15 ? d : "";
}

// ---- is this a request to DO something? ------------------------------------------
const ACTION_HINT = new RegExp([
  "\\bremind(er)? me\\b", "\\bremind\\b", "^\\s*reminder\\s*(to|for|:|-)\\s*\\S" /* v9.9.15: "reminder to book the dentist in 20 minutes" was saved as a 20 expense */, "\\b(need|want|add|create|make) an? reminder\\b", "\\bset (an? )?(alarm|timer|reminder)\\b", "\\bwake me\\b", "\\balarm\\b", "\\btimer\\b",
  "\\b(add|put|schedule|book) .*(calendar|meeting|appointment)\\b", "\\bcalendar\\b",
  "\\bwhats ?app\\b", "\\b(text|message) [A-Z]", "\\bcall [A-Za-z]",
  "\\bdon'?t let me forget\\b", "\\bmake sure i (remember|don'?t forget)\\b",
  "نبهني (بعد|كمان|الساعة|الساعه|بكرة|بكره|النهارده|يوم|كل|(?:ال)?(?:حد|احد|أحد|اتنين|اثنين|تلات|ثلاثاء|اربع|أربع|خميس|جمعه|جمعة|سبت))", "نبّهني (بعد|كمان|الساعة|الساعه|بكرة|بكره|النهارده|يوم|كل)", "متنسانيش", "ما تنسانيش",
  "فكرني", "فكّرني", "ذكرني", "ذكّرني", "افكرك", "صحيني", "صحّيني", "منبه", "منبّه", "المنبه", "تايمر", "مؤقت",
  "ميعاد", "موعد", "اجتماع", "النتيجة", "الكالندر", "التقويم", "واتس", "الواتساب", "واتساب", "ابعت ل", "ابعتله", "ابعتلها", "كلم ", "اتصل ب",
].join("|"), "i");
export function looksLikeAction(text) {
  const t = easeTime(String(text || ""));
  if (t.length > 400) return false;                           // a pasted document is not a command
  if (/[?؟]\s*$/.test(t) && !/remind|فكرني|ذكرني|صحيني/i.test(t)) return false;  // a question about alarms is not a request
  // v9.9.17 (the hard run): "how do I remind my team about deadlines?", "what does "remind me tomorrow" mean in French?" are questions
  if (/[?؟]\s*$/.test(t) && /^\s*(?:what|how|why|who|which|is|are|does|do|should)\b/i.test(t)) return false;
  // v9.0 (the bank: "write a birthday message for my mom"): writing something is for Chat — sending it is an action
  if (/^\s*(please\s+)?(write|draft|compose|help me write|create)\b|^\s*(اكتب|اكتبلي|ألف|الفلي|صيغ|صيغلي)/i.test(t) && !/\b(send|text|whatsapp)\b|ابعت|ابعته/i.test(t)) return false;
  // v9.0 (the sentence bank): "remind me what we talked about yesterday?" asks to recall, not to set a reminder
  if (/\bremind me (what|who|how|where|why|which|of what)\b|(فكرني|ذكرني) (ب?إيه|بايه|مين|ازاي|إزاي|فين|ليه)/i.test(t) && !/\b(at|in|on|tomorrow|tonight|every)\s+\S/i.test(t.replace(/\babout\b.*/i, ""))) return false;
  return ACTION_HINT.test(t);
}

// ---- the grammar -------------------------------------------------------------------
// Every key, always, in this order: simple for a small model to follow and
// simple to read back. Strings are bounded so a confused model cannot ramble:
// at most ~390 characters in all, so ACTION_MAX_TOKENS always lets the JSON
// close even when every character costs 3 byte-tokens (a real model writes ~60).
export const ACTION_MAX_TOKENS = 1400;
export const ACTION_GRAMMAR = String.raw`root ::= "{" ws "\"action\":" ws action "," ws "\"title\":" ws text50 "," ws "\"time_text\":" ws text30 "," ws "\"when\":" ws when "," ws "\"repeat\":" ws repeat "," ws "\"minutes\":" ws num "," ws "\"contact\":" ws text30 "," ws "\"phone\":" ws phone "," ws "\"message\":" ws text200 "," ws "\"place\":" ws text40 ws "}"
action ::= "\"reminder\"" | "\"alarm\"" | "\"timer\"" | "\"calendar\"" | "\"whatsapp\"" | "\"call\"" | "\"none\""
repeat ::= "\"none\"" | "\"daily\"" | "\"weekly\"" | "\"weekdays\""
when ::= "\"\"" | "\"" [0-9] [0-9] [0-9] [0-9] "-" [0-9] [0-9] "-" [0-9] [0-9] "T" [0-9] [0-9] ":" [0-9] [0-9] "\""
num ::= "0" | [1-9] | [1-9] [0-9] | [1-9] [0-9] [0-9] | [1-9] [0-9] [0-9] [0-9]
phone ::= "\"" [+0-9 ]{0,18} "\""
text30 ::= "\"" char{0,30} "\""
text40 ::= "\"" char{0,40} "\""
text50 ::= "\"" char{0,50} "\""
text200 ::= "\"" char{0,200} "\""
char ::= [^"\\\x00-\x1F] | "\\" ["\\/nt]
ws ::= [ ]?`;

const pad = (n) => String(n).padStart(2, "0");
function localISO(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The two messages that ask the model to read the request. */
export function actionMessages(text, nowIn) {
  const now = new Date(nowIn || Date.now());
  return [
    { role: "system", content:
`You turn a request into ONE phone action, as JSON. You never chat.
Now: ${DAYS_EN[now.getDay()]} ${localISO(now)} (local time).
action: reminder = notify me at a time; alarm = wake-up/clock alarm; timer = countdown; calendar = a meeting or appointment to put in the calendar; whatsapp = send a WhatsApp message; call = phone someone; none = not a request to do something.
title: short, in the user's language, what it is about (e.g. "Call Ahmed", "اجتماع مع المهندس").
time_text: the time words EXACTLY as the user wrote them (e.g. "tomorrow at 9", "بكرة الساعة 9"), or "".
when: your best reading of that time as YYYY-MM-DDTHH:MM, or "".
repeat: none unless they said every day/week/weekday.
minutes: timer length in minutes, or the meeting length (default 60 for calendar), else 0.
contact: the person's name if any. phone: digits only if a number was written. message: the text to send (whatsapp) or a note, in the user's language. place: where, if said.` },
    { role: "user", content: text },
  ];
}

/**
 * The model's JSON (or nothing) + the original words → one action, checked.
 * The time comes from parseTime() on the user's own words first; the model's
 * "when" is used only if the words alone can't be read. Returns
 * { kind, title, at, allDay, repeat, durationSec, contact, phone, message, place, problems[] }.
 */
export function buildAction(json, text0, nowIn) {
  const now = nowIn || Date.now();
  // v10.8 (the reminder run): two spaces ("every  Thursday", "remind  me") and direction marks («الساعة ‎7») broke the patterns below
  text0 = String(text0 || "").replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, "").replace(/[ \t\u00a0\u202f]+/g, " ")
    // "8 a.m." = "8am"; «8 الصبح» / «8 بالليل» without «الساعة» is a time too
    .replace(/(\d)\s*a\.\s?m\.?/gi, "$1am").replace(/(\d)\s*p\.\s?m\.?/gi, "$1pm")
    .replace(/(^|[^\d:\u0600-\u06ff])([\d٠-٩]{1,2})\s+(الصبح|صباحا|صباحًا|بالليل|باليل|مساء|مساءً|المسا|بليل)/g, (m, a, h, w) => (/الساعة\s*$|الساعه\s*$/.test(a) ? m : a + "الساعة " + h + " " + w));
  const text = easeTime(text0, now);
  const j = json && typeof json === "object" ? json : {};
  let kind = KINDS.includes(j.action) ? j.action : guessKind(text);
  // «فكرني … اكلم حسن» / "remind me to call" is a reminder to call, not a call now (the model mixes them up)
  // v6.8 (the trials): «فكرني بعد ساعتين اشرب الدوا» is a reminder with a message, not a bare timer
  // v6.8 (Zenith): «فكرني بكرة … اكلم حسن» came back as a calendar event — "remind me" is a reminder
  if ((kind === "call" || kind === "whatsapp" || kind === "none" || kind === "calendar" || (kind === "timer" && !/timer|countdown|تايمر|مؤقت/i.test(String(text || "")))) && /remind me|فكرني|فكّرني|ذكرني|ذكّرني|نبهني|نبّهني/i.test(String(text || ""))) kind = "reminder";
  // «صحيني الساعة 6 ونص» / "wake me up at 6" is an alarm (Zenith made it a 6:30 pm reminder)
  if (kind !== "alarm" && /صحيني|صحّيني|صحينى|\bwake me\b/i.test(String(text || "")) && !/remind me|فكرني|ذكرني/i.test(String(text || ""))) kind = "alarm";
  const problems = [];
  const words = [j.time_text, text].filter(Boolean);
  let t = null;
  for (const w of words) { t = parseTime(w, now); if (t) break; }
  // «صحيني الساعة 6 ونص» — a wake-up alarm with no am/pm is in the morning, not 6:30 pm (v6.8)
  if (kind === "alarm" && t && t.said && t.said.time !== "relative" && !/(?<![a-z])(pm|p\.m\.)(?![a-z])|\b(evening|tonight|afternoon)\b|مساء|بالليل|باليل|المغرب|العصر|الضهر|الظهر|\d\s*م(?![\p{L}])|\b(1[3-9]|2[0-3])[:.]\d{2}/iu.test(String(text || ""))) {
    const d = new Date(t.at);
    if (d.getHours() >= 13 && d.getHours() <= 23) {
      const m = new Date(d); m.setHours(d.getHours() - 12);
      if (m.getTime() <= now) m.setDate(m.getDate() + 1);
      t = { ...t, at: m.getTime() };
    }
  }
  if (!t && j.when && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(j.when)) {
    const [d, hm] = j.when.split("T"); const [y, mo, da] = d.split("-").map(Number); const [h, mi] = hm.split(":").map(Number);
    const dt = new Date(y, mo - 1, da, h, mi);
    if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === da && h < 24 && mi < 60) t = { at: dt.getTime(), allDay: false, said: { day: "model", time: "model" } };
  }
  // v10.8 (persona 6 re-run: «فكرني كل جمعة ادفع الإيجار» had no date — "every Friday" in English did): a reminder that names its
  // weekday(s) but no time is all day on the next of those days, like the English one
  if (!t && (kind === "reminder" || kind === "calendar")) { const ds = daysIn(text); const at = ds.length ? firstOnDays(ds, now, 9, 0) : null; if (at) t = { at, allDay: true, said: { day: "weekday", time: "none" } }; }
  let durationSec = 0;
  if (kind === "timer") { durationSec = parseDuration(text) || (j.minutes > 0 ? j.minutes * 60 : 0); if (!durationSec) problems.push("How long should the timer be?"); }
  if ((kind === "reminder" || kind === "alarm" || kind === "calendar") && !t) problems.push("When? Pick the date and time.");
  // v10.8 (the reminder run: "every day at 07:00" said at 10:00 became 19:00): a repeating reminder keeps the hour it was given — when this
  // morning's has gone it starts at the next turn, it does not flip to the evening (no pm / evening word was said)
  if (t && repeatIn(text) !== "none" && !/\b(pm|p\.m|evening|tonight|night|afternoon)\b|مساء|بالليل|باليل|العصر|المغرب|العشا|بليل/i.test(text)) {
    // only a time that says it is the morning — "7 am", «7 الصبح», or a clock time "07:00" / "10:00"; a bare "at 8" keeps the next 8 o'clock
    const hm = /(?:\bat\s+|الساعة\s*|الساعه\s*|\b)(0?\d|1[0-2])(?:(:\d{2})\s*(?:am|a\.m|الصبح|صباحا|صباحًا)?|\s*(am|a\.m|الصبح|صباحا|صباحًا))(?=\s|$|[,،.!:;؛)])/i.exec(text.replace(/\b\d{1,2}(?:st|nd|rd|th)\b/gi, " "));
    if (hm) { const h = +hm[1], d = new Date(t.at); if (d.getHours() === h + 12 && h < 12) { d.setHours(h); t = { ...t, at: d.getTime() }; } } }
  // v10.8 (the reminder run: "on the 22nd of every month", said on the 22nd after 9:00, was "already passed"): a repeating reminder
  // whose first time has gone starts at its next turn
  if (t && t.at <= now && kind !== "timer") { const rp = repeatIn(text); if (rp !== "none") { const d = new Date(t.at);
      for (let i = 0; i < 3 && d.getTime() <= now; i++) { if (rp === "monthly") d.setMonth(d.getMonth() + 1); else if (rp === "daily" || rp === "weekdays") d.setDate(d.getDate() + 1); else d.setDate(d.getDate() + 7); }
      if (d.getTime() > now) t = { ...t, at: d.getTime() }; } }
  if (t && t.at < now - 60000 && kind !== "timer") problems.push("That time has already passed — pick a later one.");
  if (t && t.at > now + 366 * 86400000) problems.push("That is more than a year away — check the date.");
  const phone = normalizePhone(j.phone || (String(text).match(/(?:\+|00)?\d[\d\s-]{7,16}\d/) || [""])[0]);
  const contact = cleanText(j.contact, 40);
  if ((kind === "whatsapp" || kind === "call") && !phone && !contact) problems.push("Who should it go to?");
  const message = cleanText(j.message, 300) || (kind === "whatsapp" ? messageFrom(text) : "");
  let title = cleanText(j.title, 60) || titleFrom(text, kind, contact);
  const repeat0 = repeatIn(text), repeat = /^days:/.test(repeat0) ? repeat0 : ["daily", "weekly", "weekdays"].includes(j.repeat) ? j.repeat : repeat0;
  // several weekdays: the first ring is the next of those days, at the time said (9 am when no time is said)
  if (/^days:/.test(repeat) && (kind === "reminder" || kind === "alarm" || kind === "none")) {
    const ds = repeat.slice(5).split(",").map(Number), tm = t && t.said && t.said.time !== undefined && t.said.time !== null ? new Date(t.at) : null;
    const first = firstOnDays(ds, now, tm ? tm.getHours() : 9, tm ? tm.getMinutes() : 0);
    if (first) { t = { at: first, allDay: false, said: { day: "days", time: tm ? "said" : "default" } }; for (let i = problems.length - 1; i >= 0; i--) if (/^When\?|already passed/.test(problems[i])) problems.splice(i, 1); }
    if (kind === "none") kind = "reminder";
  }
  // "every first Monday of the month": the first ring is this month's if it is still ahead, else next month's
  if (/^nth:[1-4]:\d$/.test(repeat) && (kind === "reminder" || kind === "alarm" || kind === "none")) {
    const [n, wd] = repeat.slice(4).split(":").map(Number), tm = t && t.said && t.said.time && t.said.time !== "relative" && t.said.time !== "none" ? new Date(t.at) : null, n0 = new Date(nowIn || Date.now());
    let first = nthOf(n0.getFullYear(), n0.getMonth(), n, wd, tm ? tm.getHours() : 9, tm ? tm.getMinutes() : 0);
    if (first.getTime() <= n0.getTime()) first = nthOf(n0.getFullYear(), n0.getMonth() + 1, n, wd, tm ? tm.getHours() : 9, tm ? tm.getMinutes() : 0);
    t = { at: first.getTime(), allDay: !tm, said: { day: "nth", time: tm ? "said" : "default" } };
    for (let i = problems.length - 1; i >= 0; i--) if (/^When\?|already passed/.test(problems[i])) problems.splice(i, 1);
    if (kind === "none") kind = "reminder";
  }
  // "every last Friday of the month": the first ring is this month's last Friday if it is still ahead, else next month's
  if (/^last:\d$/.test(repeat) && (kind === "reminder" || kind === "alarm" || kind === "none")) {
    const wd = +repeat.slice(5), tm = t && t.said && t.said.time && t.said.time !== "relative" ? new Date(t.at) : null, n0 = new Date(nowIn || Date.now());
    const lastOf = (y, m) => { const d = new Date(y, m + 1, 0, tm ? tm.getHours() : 9, tm ? tm.getMinutes() : 0, 0, 0); while (d.getDay() !== wd) d.setDate(d.getDate() - 1); return d; };
    let first = lastOf(n0.getFullYear(), n0.getMonth()); if (first.getTime() <= n0.getTime()) first = lastOf(n0.getFullYear(), n0.getMonth() + 1);
    t = { at: first.getTime(), allDay: false, said: { day: "last", time: tm ? "said" : "default" } };
    for (let i = problems.length - 1; i >= 0; i--) if (/^When\?|already passed/.test(problems[i])) problems.splice(i, 1);
    if (kind === "none") kind = "reminder";
  }
  if (repeat === "lastday" && (kind === "reminder" || kind === "alarm" || kind === "none" || kind === "calendar")) {
    const tm = t && t.said && t.said.time && t.said.time !== "relative" ? new Date(t.at) : null, n0 = new Date(nowIn || Date.now());
    const lastOf = (y, m) => new Date(y, m + 1, 0, tm ? tm.getHours() : 9, tm ? tm.getMinutes() : 0, 0, 0);
    let first = lastOf(n0.getFullYear(), n0.getMonth()); if (first.getTime() <= n0.getTime()) first = lastOf(n0.getFullYear(), n0.getMonth() + 1);
    t = { at: first.getTime(), allDay: false, said: { day: "lastday", time: tm ? "said" : "default" } };
    for (let i = problems.length - 1; i >= 0; i--) if (/^When\?|already passed/.test(problems[i])) problems.splice(i, 1);
    if (kind === "none" || kind === "calendar") kind = "reminder";
  }
  const minutes = kind === "calendar" ? (j.minutes > 0 && j.minutes <= 24 * 60 ? j.minutes : 60) : 0;
  if (kind === "none") problems.push("This doesn't look like something to set on the phone.");
  return { kind, title, at: t ? t.at : null, allDay: !!(t && t.allDay), repeat, durationSec, minutes, contact, phone, message,
    place: cleanText(j.place, 60), problems };
}

/** REPAIR P2 (the sentence bank: "cancel the dentist reminder" went to the AI): which reminder to cancel → { term } or null.
 *  "cancel the dentist reminder" · "delete my reminder to call the bank" · "remove the alarm for 7" · «الغي تذكير الدكتور» · "elghy el tazkeer bta3 el doctor" */
export function cancelAsk(text) {
  let t = tidyOrder(text);   // (the words around it are not part of it — askwords.js, one clean-up)
  { const t1 = tidyOrder(t.replace(/\s*(?:\((?:the one|on)\b[^)]*\)|\bfor (?:tomorrow|today|tonight)\b|[—–]\s*not needed|,?\s*please,? i did it).*$/i, "")).replace(/[.!؟?]+$/, "").trim(); let m;
    // (REPAIR P2, tests/bank10k/gen.mjs: the other ways people say it)
    m = /^(?:i\s+)?(?:don'?t|do not|no longer)\s+need\s+(?:my\s+|the\s+)?(.{2,40}?)\s+(?:reminder|alarm)s?(?:\s+any ?more)?$/i.exec(t1)
      || /^no need for\s+(?:my\s+|the\s+)?(.{2,40}?)\s+(?:reminder|alarm)s?(?:\s+any ?more)?$/i.exec(t1)
      || /^(?:get rid of|kill|drop)\s+(?:my\s+|the\s+)?(.{2,40}?)\s+(?:reminder|alarm)s?$/i.exec(t1)
      || /^(?:remove|delete|take)\s+(?:my\s+|the\s+)?(.{2,40}?)\s+(?:off|from|out of)\s+(?:my\s+|the\s+)?(?:reminders|alarms)$/i.exec(t1)
      || /^(?:my\s+|the\s+)?(.{2,40}?)\s+(?:reminder|alarm)\s*[-—–:,]?\s*(?:cancel|delete|remove)\s+(?:it|that)$/i.exec(t1);
    if (m) return { term: m[1].replace(/^(?:my|the)\s+/i, "").trim() };
    m = /^(?:مش|ماعدتش|مابقتش)\s+(?:عايز|عاوز|محتاج|عايزة|محتاجة)\s+(?:ال)?(?:تذكير|منبه)\s+(?:بتاع\s+)?(.{2,40}?)(?:\s+(?:خلاص|تاني))?$/.exec(t1)
      || /^(?:ال)?(?:تذكير|منبه)\s+(?:بتاع\s+)?(.{2,40}?)\s*[-—–:،,]?\s*(?:الغيه|امسحه|شيله|الغيها|امسحها)$/.exec(t1);
    if (m) return { term: m[1].replace(/^ال(?=\S{3})/, "").trim() };
  }
  // (what is said after it — "(the one on Friday)", "— not needed", ", please, I did it", ". for tomorrow" — is not its name)
  t = tidyOrder(t.split(/\s*(?:\(|\[|—|–|\s-\s|[.;!]\s|\n|,|،|:\)|\bfor (?:tomorrow|today|tonight)\b|\b(?:not needed|i did it|already done)\b|خلاص|مش محتاجه|مش محتاجة)/i)[0]);
  t = t.replace(/\s+(?:please|pls|thanks|thank you|tomorrow|today|tonight|on (?:sun|mon|tue|wed|thu|fri|sat)[a-z]*day|بكرة|بكره|النهارده)\s*$/i, "").trim();
  t = t.replace(/[.!؟?]+$/, "");
  let m = /^(?:please\s+)?(?:cancel|delete|remove|stop|turn off|clear)\s+(?:my\s+|the\s+|that\s+)?(?:(.{2,40}?)\s+)?(?:reminder|alarm)s?(?:\s+(?:(?:to|for|about|of|at|on)\s+)?(.{2,60}))?$/i.exec(t);   // ("cancel reminder bank")
  if (m) return { term: (m[2] || m[1] || "").replace(/^(?:my|the)\s+/i, "").trim() };

  m = /^(?:الغي|ألغي|إلغي|امسح|امسحي|شيل|شيلي|وقف|وقفي|الغى)\s+(?:ال)?(?:تذكير|منبه|المنبه|التذكير)(?:\s+(?:بتاع|بتاعة|عن|ب|بـ|على)?\s*(.{2,60}))?$/.exec(t);
  if (m) return { term: (m[1] || "").replace(/^ال(?=\S{3})/, "").trim() };
  m = /^(?:elghy|elghi|el8y|ems7|shil|sheel)\s+(?:el\s+)?(?:tazkeer|tazkir|monabeh|alarm|reminder)(?:\s+(?:bta3|beta3|3an|3la)?\s*(?:el\s+)?(.{2,60}))?$/i.exec(t);
  if (m) return { term: (m[1] || "").trim() };
  return null;
}
/** The open reminders that fit the words ("dentist" → "dentist appointment"; «الدكتور» → «ميعاد الدكتور»). No words → none (never all). */
export function matchReminders(list, term) {
  const fold = (x) => String(x || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\bال(?=\S{2})/g, "").replace(/(^|\s)ال(?=\S{2})/g, "$1");
  const ws = fold(term).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && !/^(the|my|a|to|for|at|on|of|el|bta3)$/.test(w));
  if (!ws.length) return [];
  return (list || []).filter((r) => r && !r.done && !r.del && ws.every((w) => fold([r.title, r.body].join(" ")).includes(w)));
}

/** No model loaded: keywords + the parser, for the common cases. */
export function quickAction(text, nowIn) {
  // v9.9.18 (the hard run: "cancel my reminder to call the bank" MADE a reminder): cancelling one is not making one
  // (the 1M test: "yo cancel my reminder…", "um, cancel…", "ok so cancel…" — the filler words in front are skipped)
  const lead = String(text || "").replace(/^\s*(?:(?:yo|um+|uh+|ok(?:ay)?|so|pls|please|hey|hi|btw|attune|يا\s*(?:اتيون|أتيون|عم)|طيب|بص|اسمع)[\s,!:.]+)+/i, "");
  if (/^\s*(?:please\s+)?(?:cancel|delete|remove|stop|turn off)\s+(?:my\s+|the\s+|that\s+)?(?:reminder|alarm|timer)s?\b|^\s*(?:الغي|ألغي|امسح|شيل|وقف)\s+(?:ال)?(?:تذكير|منبه|تايمر)/i.test(lead)) return { ...buildAction({ action: "none" }, text, nowIn), kind: "none", at: 0, problems: ["To cancel a reminder, open Follow-ups and remove it there."] }; return buildAction({ action: guessKind(easeTime(text, nowIn || Date.now())) }, text, nowIn); }

function guessKind(text) {
  const s = String(text || "");
  if (/\btimer\b|تايمر|مؤقت|countdown/i.test(s)) return "timer";
  if (/\bwake me\b|\balarm\b|صحيني|صحّيني|منبه|منبّه/i.test(s)) return "alarm";
  if (/whats ?app|واتس|واتساب|ابعت ل|ابعتله|ابعتلها/i.test(s)) return "whatsapp";
  if (/\bcall\b|كلم |اتصل ب/i.test(s) && !/remind|فكرني|ذكرني/i.test(s)) return "call";
  if (/calendar|meeting|appointment|ميعاد|موعد|اجتماع|الكالندر|التقويم/i.test(s) && !/remind|فكرني|ذكرني/i.test(s)) return "calendar";
  if (/remind|فكرني|فكّرني|ذكرني|ذكّرني|don'?t let me forget|متنسانيش|ما تنسانيش/i.test(s)) return "reminder";
  return "none";
}
/* v8.4 (Ali, 27 Oct: "make the reminder free text — every Sunday, Tuesday and Thursday remind me to train"): several weekdays in
   one sentence → repeat "days:0,2,4" (0 = Sunday). Names in English (full or short), Egyptian / formal Arabic, with or without «ال»,
   glued to «و» («وتلات») — a bare Arabic day name counts only after «كل» / «و» / a comma, so «اربع» (four) is never a day by itself. */
const DAY_RE = [
  [/\bsun(day)?s?\b/i, /(?:^|[\s,،])(?:و?ال|و|كل\s*(?:يوم\s+)?)(?:حد|احد|أحد)(?=$|[\s,،.!؟?:؛])/, 0],
  [/\bmon(day)?s?\b/i, /(?:^|[\s,،])(?:و?ال|و|كل\s*(?:يوم\s+)?)(?:اتنين|اثنين|إثنين)(?=$|[\s,،.!؟?:؛])/, 1],
  [/\btue(s|sday)?s?\b/i, /(?:^|[\s,،])(?:و?ال|و|كل\s*(?:يوم\s+)?)(?:تلات|ثلاثاء|تلاتاء)(?=$|[\s,،.!؟?:؛])/, 2],
  [/\bwed(nesday)?s?\b/i, /(?:^|[\s,،])(?:و?ال|و|كل\s*(?:يوم\s+)?)(?:اربع|أربع|اربعاء|أربعاء)(?=$|[\s,،.!؟?:؛])/, 3],
  [/\bthu(rs|rsday)?s?\b/i, /(?:^|[\s,،])(?:و?ال|و|كل\s*(?:يوم\s+)?)خميس(?=$|[\s,،.!؟?:؛])/, 4],
  [/\bfri(day)?s?\b/i, /(?:^|[\s,،])(?:و?ال|و|كل\s*(?:يوم\s+)?)(?:جمعة|جمعه)(?=$|[\s,،.!؟?:؛])/, 5],
  [/\bsat(urday)?s?\b/i, /(?:^|[\s,،])(?:و?ال|و|كل\s*(?:يوم\s+)?)سبت(?=$|[\s,،.!؟?:؛])/, 6],
];
/** The weekdays a sentence names, sorted (0 = Sunday). */
export function daysIn(text) {
  const s = " " + normDigits(String(text || "")).replace(/[،,]/g, " , ") + " ";
  return DAY_RE.filter(([en, ar]) => en.test(s) || ar.test(s)).map((x) => x[2]);
}
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** "days:0,2,4" → "Sun · Tue · Thu" (any other repeat → ""). */
export const daysText = (repeat) => (/^days:/.test(String(repeat || "")) ? String(repeat).slice(5).split(",").map((d) => DAY_SHORT[+d]).filter(Boolean).join(" · ") : "");
/** The first time at or after `from` on one of the days, at the given hour and minute. */
export function firstOnDays(days, from, hour = 9, minute = 0) {
  const d = new Date(from); d.setHours(hour, minute, 0, 0);
  for (let i = 0; i < 8; i++) { if (days.includes(d.getDay()) && d.getTime() > from) return d.getTime(); d.setDate(d.getDate() + 1); d.setHours(hour, minute, 0, 0); }
  return null;
}
// persona 6: "every last Friday of the month", «آخر جمعة في الشهر» → "last:5" (0 = Sunday)
const LAST_WD = [["sun|الحد|الأحد|الاحد", 0], ["mon|الاتنين|الإثنين|الاثنين", 1], ["tue|التلات|الثلاثاء", 2], ["wed|الاربع|الأربع|الأربعاء|الاربعاء", 3], ["thu|الخميس", 4], ["fri|الجمعه|الجمعة|جمعه|جمعة", 5], ["sat|السبت", 6]];
function lastWeekdayIn(s) {
  const m = String(s || "").match(/\blast (sun|mon|tue|wed|thu|fri|sat)[a-z]*\b(?: (?:of|in) (?:the|every|each) month)?|(?:آخر|اخر) (\S+) (?:في|من|ف|ب)? ?(?:ال)?شهر/i);
  if (!m || !(/month|شهر/i.test(s))) return -1;
  const w = (m[1] || m[2] || "").toLowerCase();
  const hit = LAST_WD.find(([re]) => new RegExp("^(" + re + ")").test(w));
  return hit ? hit[1] : -1;
}
// v10.8 (persona 6, Ali: "fix both"): "every first Monday of the month", «أول اتنين في الشهر» → "nth:1:1" (the 1st Monday; 0 = Sunday)
const NTH_EN = { first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4 }, NTH_AR = { "أول": 1, "اول": 1, "تاني": 2, "ثاني": 2, "تالت": 3, "ثالث": 3, "رابع": 4 };
function nthWeekdayIn(s) {
  const t = String(s || "").replace(/\s+/g, " ").replace(/(^|\s)[إآ]ول(?=\s)/g, "$1أول");   // «إول» / «آول» as people type أول
  let m = /\b(first|1st|second|2nd|third|3rd|fourth|4th) (sun|mon(?!th)|tue|wed|thu|fri|sat)[a-z]* (?:of|in) (?:the|every|each|a) month\b/i.exec(t);
  if (m) { const wd = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[2].slice(0, 3).toLowerCase()); return wd >= 0 ? [NTH_EN[m[1].toLowerCase()], wd] : null; }
  m = /(أول|اول|تاني|ثاني|تالت|ثالث|رابع) (?:يوم )?(\S+) (?:في|من|ف|ب)? ?(?:كل )?(?:ال)?شهر/.exec(t);
  if (m) { const hit = LAST_WD.find(([re]) => new RegExp("^(" + re + ")").test(m[2].startsWith("ال") ? m[2] : "ال" + m[2])) || LAST_WD.find(([re]) => new RegExp("^(" + re + ")").test(m[2])); return hit ? [NTH_AR[m[1]], hit[1]] : null; }
  return null;
}
/** The n-th weekday of a month at a time of day (n = 1..4). */
export function nthOf(y, mo, n, wd, h = 9, mi = 0) { const d = new Date(y, mo, 1, h, mi, 0, 0); while (d.getDay() !== wd) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 7 * (n - 1)); return d; }
const LAST_DAY = /\b(?:on\s+)?(?:the\s+)?(?:last|final)\s+day\s+(?:of|in)\s+(?:the\s+|each\s+|every\s+|a\s+)?month\b|\b(?:(?:at|on|by) )?(?:the )?month[- ]end\b|\b(?:(?:at|on|by) )?(?:the )?end of (?:the |each |every )?month\b|(?:آخر|اخر)\s+(?:يوم|يوم)\s+(?:في|ف|من|ب)?\s*(?:كل\s+)?(?:ال)?شهر|(?:آخر|اخر)\s+الشهر|نهاية\s+(?:كل\s+)?(?:ال)?شهر/i;
function repeatIn(text) {
  const s = String(text || "");
  // v9.0 (Ali: "remind me on the last day of each month to pay interest for mom" got no date): the month's last day, every month
  if (LAST_DAY.test(s)) return "lastday";
  { const lw = lastWeekdayIn(s); if (lw >= 0) return "last:" + lw; }
  { const nw = nthWeekdayIn(s); if (nw) return "nth:" + nw[0] + ":" + nw[1]; }
  // v10.8 (persona 6 re-run): "on the 3rd of each month", "each Friday", "on Fridays" — "each" and the plural are "every" too;
  // «كل يوم سبت» is every Saturday, not every day
  if (/\b(?:every|each) month\b|\bmonthly\b|كل شهر|شهريا|شهريًا/i.test(s)) return "monthly";
  { const ds = daysIn(s); if (ds.length >= 2 && ds.length < 7) return "days:" + ds.join(","); }
  if (/كل\s+يوم\s+(?:ال)?(?:حد|احد|أحد|اتنين|اثنين|تلات|ثلاثاء|اربع|أربع|اربعاء|أربعاء|خميس|جمعه|جمعة|سبت)(?=\s|$|[،,.!؟?:؛])/.test(s)) return "weekly";
  if (/every ?day|daily|كل يوم|يوميا|يوميًا/i.test(s)) return "daily";
  // v9.9.17 (the hard run): «فكرني كل جمعة الساعة 10» was a one-time reminder — one Arabic day after «كل» is every week
  if (/كل\s+(?:يوم\s+)?(?:ال)?(?:حد|احد|أحد|اتنين|اثنين|تلات|ثلاثاء|اربع|أربع|اربعاء|أربعاء|خميس|جمعه|جمعة|سبت)(?=\s|$|[،,.!؟?:؛])/.test(s)) return "weekly";
  if (/weekdays|every weekday|أيام الشغل|ايام الشغل/i.test(s)) return "weekdays";
  if (/(?:every|each) (week|sun|mon(?!th)|tue|wed|thu|fri|sat)|\b(?:sun|mon|tues|wednes|thurs|fri|satur)days\b|weekly|كل اسبوع|كل أسبوع|أسبوعيا|اسبوعيا/i.test(s)) return "weekly";
  return "none";
}
function cleanText(x, n) { return String(x || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n); }
function messageFrom(text) {
  const m = String(text).match(/(?:saying|that|to say|إن|ان|إني|اني|انه|إنه|وقوله|وقولها|قوله|قولها)\s+(.+)$/i);
  return m ? cleanText(m[1], 300) : "";
}
function titleFrom(text, kind, contact) {
  // v8.4: "remind me" anywhere (not only first), "to" as a word ("remind me tomorrow" became "morrow"), the days and times said
  // v9.4 (the sentence battery: "tomorrow at 9 to call the bank" → "9 to call the bank", «فكرني بكرة» → «كرة», "on 1 December to pay
  // rent", «كمان ساعتين», "next Friday at noon", «يوم الخميس»): the time words go first, then a lone at / on
  const MON = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*", AMON = "(?:يناير|فبراير|مارس|ابريل|أبريل|مايو|يونيو|يوليو|اغسطس|أغسطس|سبتمبر|اكتوبر|أكتوبر|نوفمبر|ديسمبر)";
  let s = String(text || "").replace(new RegExp(LAST_DAY.source, "gi"), " ")
    // v10.8: whole month phrases first — "on the last Thursday of every month", "of every month" (the day / "every month" cleaners below
    // took them apart and left «the last Thursday of», «of»)
    .replace(/\b(?:every |each |on the |on )?(?:last|first|1st|second|2nd|third|3rd|fourth|4th) (?:sun|mon(?!th)|tue|wed|thu|fri|sat)[a-z]* (?:of|in) (?:the|every|each|a) month\b/gi, " ")
    .replace(/(?:كل )?(?:أول|اول|إول|آول|تاني|ثاني|تالت|ثالث|رابع) (?:يوم )?\S+ (?:في|من|ف|ب)? ?(?:كل )?(?:ال)?شهر/g, " ")
    .replace(/\bof\s+(?:every|each|the)\s+month\b/gi, " ")
    .replace(new RegExp("\\b(on |by |before )?(the )?\\d{1,2}(st|nd|rd|th)?( of)? " + MON + "\\b|\\b(on |by )?" + MON + " \\d{1,2}(st|nd|rd|th)?\\b", "gi"), " ")
    .replace(new RegExp("(يوم |في )?[\\d٠-٩]{1,2} " + AMON, "g"), " ")
    .replace(/\b(next|this|coming) (sun|mon|tue|wed|thu|fri|sat)[a-z]*\b|\b(next|this) (week|month)\b|\b(at )?(noon|midday|midnight)\b/gi, " ")
    .replace(/(كمان|بعد)\s+(ساعتين|ساعه|ساعة|نص ساعه|نص ساعة|ربع ساعه|ربع ساعة|دقيقتين|يومين|[\d٠-٩]+\s+\S+)/g, " ")
    .replace(/(^|\s)(?:كل\s+)?يوم\s+(ال)?(حد|احد|أحد|اتنين|اثنين|تلات|ثلاثاء|اربع|أربع|اربعاء|أربعاء|خميس|جمعه|جمعة|سبت)(?=\s|$)/g, " ")
    .replace(/\bat \d{1,2}([:.]\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?/gi, " ").replace(/\s+(at|on)\s*(?=\s|$)/gi, " ")
    .replace(/^(please |can you |could you )?(set (an? )?(alarm|timer|reminder)( for)?|wake me( up)?|add|put|schedule)\s+/i, "").replace(/^\s*[:\-–]\s*/, "")
    .replace(/\b(please )?remind me( to\b)?/gi, " ").replace(/^\s*reminder\s*(to\b|for\b|:|-)?/i, " ").replace(/\b(please )?(don'?t let me forget|make sure i (remember|don'?t forget))( to\b)?/gi, " ")
    .replace(/(فكرني|فكّرني|ذكرني|ذكّرني|نبهني|نبّهني|صحيني|صحّيني)(\s+(إن|ان|اني|إني)(?=\s)|\s+ب(?=ال))?/g, " ").replace(/^\s*(حطلي|حط|اعمل|اعملي)\s+/, "")
    .replace(/\b(every|each|on)\s+((sun|mon(?!th)|tue|tues|wed|thu|thurs|fri|sat)[a-z]*\.?(\s*(,|and|&)?\s*))+/gi, " ")   /* "mon" is not "month" */
    .replace(/\b(sun|mon|tues|wednes|thurs|fri|satur)days\b/gi, " ")   // v10.8: "on Sundays" left «Sundays»
    // (v10.8, the held-out run: "send the weekly report" lost «weekly» — after the / my / a it is part of the task, not the schedule)
    .replace(/\b(every ?day|every week|every weekday|weekdays|every month)\b|(?<!\b(?:the|my|a|an|our|your|his|her|their)\s)\b(daily|weekly|monthly)\b/gi, " ")
    .replace(/\b(every |each |on the )?last (sun|mon|tue|wed|thu|fri|sat)[a-z]* (of|in) (the|every|each) month\b|(كل )?(آخر|اخر) \S+ (في|من|ف|ب)? ?(ال)?شهر|كل شهر/gi, " ")
    .replace(/\b(tomorrow|today|tonight|in the (morning|evening|afternoon))\b|\bat \d{1,2}([:.]\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?|\b\d{1,2}([:.]\d{2})?\s*(am|pm)\b|\bin \d+ \w+/gi, " ")
    .replace(/كل\s+((يوم\s+)?(ال)?(حد|احد|أحد|اتنين|اثنين|تلات|ثلاثاء|اربع|أربع|اربعاء|أربعاء|خميس|جمعه|جمعة|سبت)(\s*(،|,|و)\s*(ال)?(حد|احد|أحد|اتنين|اثنين|تلات|ثلاثاء|اربع|أربع|اربعاء|أربعاء|خميس|جمعه|جمعة|سبت))*)/g, " ")
    .replace(/(^|\s)(و)?(ال)?(حد|احد|أحد|اتنين|اثنين|تلات|ثلاثاء|اربع|أربع|خميس|جمعه|جمعة|سبت)(\s+(الجاي|الجايه|الجاية|اللي جاي|القادم))?(?=\s|$)/g, " ")
    .replace(/(كل يوم|يوميا|بكرة|بكره|النهارده|الساعة [\d٠-٩]{1,2}([:.][\d٠-٩]{2})?( ونص| وربع| الا ربع)?|بعد [\d٠-٩]+ \S+|بالليل|الصبح|الضهر|العصر|المغرب|مساء|صباحا)/g, " ")
    // (persona 2: «ادفع الكهربا يوم ١٠», "on the 2nd" — the day of the month is the reminder's date, not its title)
    .replace(/\bon the \d{1,2}(st|nd|rd|th)?\b|\bon \d{1,2}(st|nd|rd|th)\b|\bthe \d{1,2}(st|nd|rd|th)\b|(^|\s)يوم [\d٠-٩]{1,2}(?=\s|$)/gi, " ")
    // v10.8 (the reminder run): a «الساعة» left alone, Arabic fillers in front («معلش، بص، طيب، يا أتيون»), stray punctuation at the edges
    .replace(/(^|\s)(?:الساعة|الساعه)(?=\s|$|[،,.!:؛—-])/g, " ").replace(/(^|\s)(?:صباحا|صباحًا|الصبح)(?=\s|$|[،,.!:؛—-])/g, " ")
    .replace(/^\s*(?:(?:معلش|بص|طيب|يا\s*(?:أتيون|اتيون|باشا)|لو سمحت|ok|OK)[\s،,:—-]*)+/i, "")
    .replace(/^[\s،,:;؛.—–\-!]+|[\s،,:;؛—–\-]+$/g, "")
    // v10.8: a greeting / filler around the request is not part of the title ("hey remind me … to call the bank" → «hey to call the bank»)
    .replace(/^[\s📌,:;.!…—–\-]+/u, "")
    .replace(/^\s*(?:(?:hey|hi|hello|ok(?:ay)?|so|um+|uh+|btw|yo|pls|plz|please|can you|could you|would you|quick one|note)[\s,!:.…—–\-]+)+/i, "")
    .replace(/(?:[\s,]+(?:ok(?:ay)?|thanks?|thank you|thx|pls|plz|please|asap|:\)|شكرا|تمام|ماشي))+\s*[.!]*\s*$/i, "")
    .replace(/\s+(and|و)\s*$/i, "").replace(/^\s*(to|and|و)\s+/i, "").replace(/^\s*(about|عن)\s+/i, "")
    // v10.9.8 (Ali's W5: "3andi doctor appointment"): "I have", «عندي», "3andi" in front say it's yours, not what it is — and a weekday
    // left by "on Thursday" is the date, not the title
    .replace(/^\s*(?:i(?:'ve| have)(?: got)?|i got|ana\s+3andi|3andi|3ndi|(?:انا\s+|أنا\s+)?عندي|ورايا)\s+(?:(?:a|an)\s+)?(?=\S)/i, "")
    .replace(/(?<!\b(?:for|before|until|till|by|from|after))\s+(?:on\s+)?(?:sun|mon|tues?|wednes|thurs?|fri|satur)(?:day)?\s*$/i, "")
    .replace(/(^|\s)el\s+(khamees|5amis|gom3a|sabt|7ad|etnen|talat|arba3)(?=\s|$)/gi, " ")
    .replace(/^\s*(?:on\s+)?(?:sun|mon|tues?|wednes|thurs?|fri|satur)(?:day)?(?:\s+(?:morning|evening|afternoon|night))?\s+(?:to\s+)?(?=\S)/i, "");   // ("remind me friday to call mom")
  s = cleanText(s.replace(/^\s*[:\-–,]+\s*/, ""), 60);   // v9.9.15: "set a reminder tomorrow at 9: send the report" kept ": send the report"
  if (!s && contact) s = (kind === "call" ? "Call " : "Message ") + contact;
  return s || { reminder: "Reminder", alarm: "Alarm", timer: "Timer", calendar: "Appointment", whatsapp: "WhatsApp", call: "Call" }[kind] || "Reminder";
}

// ---- stored reminders ----------------------------------------------------------------
// [{ id, at, title, body, repeat, created, source, done }]
// v9.5 (Ali: "I still get the notification from Fit & Food to log my dinner"): old Fit meal / water reminders are not kept
export const isLegacyReminder = (r) => !!r && (/^fit-(breakfast|lunch|dinner|water|meal)/.test(String(r.id || "")) ||
  /^(log your (breakfast|lunch|dinner)|drink a glass of water|سجّ?ل (فطارك|غداك|عشاك)|اشرب كوب ماء)$/i.test(String(r.title || "").trim()));
export function loadReminders() {
  try { const v = JSON.parse(localStorage.getItem(REMINDERS_KEY) || "[]"); return (Array.isArray(v) ? v : (v && v.items) || []).filter((r) => !isLegacyReminder(r)); } catch (e) { return []; }
}
export function saveReminders(list) { try { localStorage.setItem(REMINDERS_KEY, JSON.stringify(list)); } catch (e) {} return list; }
export const newReminderId = () => "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** The next time a repeating reminder fires after `after`. */
export function nextOccurrence(r, after) {
  let t = r.at;
  if (!r.repeat || r.repeat === "none") return t;
  let guard = 0;
  while (t <= after && guard++ < 1000) {
    const d = new Date(t);
    if (r.repeat === "daily") d.setDate(d.getDate() + 1);
    else if (r.repeat === "weekly") d.setDate(d.getDate() + 7);
    else if (r.repeat === "weekdays") { const off = Array.isArray(r.off) && r.off.length ? r.off : weekendOf(); do { d.setDate(d.getDate() + 1); } while (off.includes(d.getDay())); }   // v9.9.18: the country's weekend (was Egypt's everywhere)
    else if (r.repeat === "monthly") d.setMonth(d.getMonth() + 1);   // v6.32: the Overpaying check on the 1st
    else if (r.repeat === "lastday") { d.setDate(1); d.setMonth(d.getMonth() + 2); d.setDate(0); }   // v9.0 the month's last day
    else if (/^last:\d$/.test(r.repeat)) { const wd = +r.repeat.slice(5); d.setDate(1); d.setMonth(d.getMonth() + 2); d.setDate(0); while (d.getDay() !== wd) d.setDate(d.getDate() - 1); }   // persona 6: "every last Friday"
    else if (/^nth:[1-4]:\d$/.test(r.repeat)) { const [n, wd] = r.repeat.slice(4).split(":").map(Number); const x = nthOf(d.getFullYear(), d.getMonth() + 1, n, wd, d.getHours(), d.getMinutes()); d.setTime(x.getTime()); }   // v10.8
    else if (/^days:/.test(r.repeat)) { const ds = r.repeat.slice(5).split(",").map(Number); if (!ds.length) return t; do { d.setDate(d.getDate() + 1); } while (!ds.includes(d.getDay())); }   // v8.4
    else return t;
    t = d.getTime();
  }
  return t;
}

/** Tell the phone about every reminder still to come (idempotent — same id replaces). */
// v9.9.23 P2: other notifications made from the reminders (the "before you meet" ones) — registered by the app, kept in step here
const extras = {};   // (several: "before you meet", the flight day…)
export function setExtraSchedule(fn, key = "meet") { extras[key] = fn; }
const extraFor = (list) => Object.values(extras).flatMap((f) => { try { return f(list) || []; } catch (e) { return []; } });
export function syncToPhone(native, list) {
  if (!native || !native.schedule) return 0;
  let wanted = new Set(), n = 0;
  { try { for (const x of extraFor(list) || []) { wanted.add(x.id); native.schedule(JSON.stringify({ id: x.id, at: x.at, title: x.title, body: x.body || "", repeat: "none", until: 0 })); n++; } } catch (e) {} }
  for (const r of list) {
    if (r.done) continue;
    const at = nextOccurrence(r, Date.now() - 1000);
    if (!at || at < Date.now() - 1000) continue;
    if (r.until && at > r.until) continue;   // v9.9.3 T1: a class after the term's last day
    wanted.add(r.id);
    try { native.schedule(JSON.stringify({ id: r.id, at, title: r.title, body: r.body || "", repeat: r.repeat || "none", until: r.until || 0 })); n++; } catch (e) {}
  }
  try {
    const onPhone = JSON.parse(native.scheduled() || "[]");
    // daily-… are Learn daily / Daily news notifications, kept by daily-ui.jsx
    for (const x of onPhone) if (!wanted.has(x.id) && !/^daily-/.test(x.id)) native.unschedule(x.id);
  } catch (e) {}
  return n;
}
