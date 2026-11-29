/* ---- v10.9.13 REPAIR P0 · D4A (Ali OK'd 28 Nov): Settings › Make a test pack. The mistakes Ali finds depend on HIS messages (his banks,
   his shops, his two Claude accounts), and the tests only ever saw messages I wrote. This makes, ON THE PHONE, one file of the last 60 days:
     · the money messages (bank / wallet SMS and notifications, payment emails), the adverts and offers, and what he typed to Attune
     · with what identifies people hidden: names → Person 1, 2… (the same person keeps the same number, so "Person 4 paid me back" still
       matches "sent to Person 4"); phone numbers, card and account digits → ••••; emails → a1@x, a2@x (two accounts stay two);
       one-time codes, passwords and PINs never go in (the whole message is left out)
     · shops, amounts, dates and wording stay — they are what the mistakes depend on.
   Nothing is sent by itself: the page shows a preview, then the phone's share sheet. The file goes into tests/pack/ and every test run
   checks what Attune does with each message (tests/pack/run.mjs). Pure. Tests: tests/unit/v10913pack.test.mjs.              */
import { isAdvert, plain } from "./adverts.js";
import { isFirstName, nameKey } from "./entities.js";
import { parsePayment } from "./yusr/paytext.js";

export const DAYS = 60;
const DAY = 864e5;
// a one-time code, a password, a PIN: the whole message stays out
const SECRET = /\b(?:otp|one[- ]?time (?:code|password|pin)|verification code|security code|confirmation code|login code|sign[- ]?in code|passcode|password|passwd|pin(?: code)?|2fa|cvv|cvc)\b|كود (?:التحقق|التفعيل|الدخول)|رمز (?:التحقق|التفعيل|الدخول|المرور|الأمان|الامان)|الرمز السري|كلمة (?:السر|المرور)|باسورد|الباسورد|رقم سري|الرقم السري/i;
// chat apps: the notification's title is a person
const CHAT_APP = /whatsapp|telegram|messenger|facebook\.orca|signal|viber|instagram|imo|botim|messages from|\bsms\b|com\.google\.android\.apps\.messaging/i;
const SHOP_WORD = /^(?:market|mkt|store|shop|pharmacy|pharmacies|restaurant|cafe|co|ltd|llc|inc|mall|branch|hyper|super|supermarket|bank|pay|cash|egypt|eg|cairo)$/i;

/** One message → its parts, made anonymous. ctx keeps the numbering across the pack (Person 1 is the same person everywhere). */
export function makeCtx(known = []) {
  // the people Attune knows (People & plans): every way their name is written
  const names = new Set();
  for (const p of known || []) for (const w of [p && p.name, ...((p && p.aliases) || [])]) { const s = String(w || "").trim(); if (s.length >= 2) names.add(s.toLowerCase()); }
  return { people: new Map(), mails: new Map(), names: [...names].sort((a, b) => b.length - a.length) };
}
// one person, one number: any spelling or script of the same name («أحمد علي» = "Ahmed Ali"), and a first name alone ("Ahmed") = the one
// full name that starts with it, when there is only one
const person = (ctx, name) => {
  const ws = String(name).split(/\s+/).filter(Boolean).map((w) => nameKey(w));
  let k = ws.join(" ");
  if (ws.length === 1 && !ctx.people.has(k)) { const full = [...ctx.people.keys()].filter((x) => x.split(" ")[0] === k); if (full.length === 1) k = full[0]; }
  else if (ws.length > 1 && !ctx.people.has(k) && ctx.people.has(ws[0]) && ![...ctx.people.keys()].some((x) => x !== ws[0] && x.split(" ")[0] === ws[0])) { ctx.people.set(k, ctx.people.get(ws[0])); }
  if (!ctx.people.has(k)) ctx.people.set(k, "Person " + (new Set(ctx.people.values()).size + 1));
  return ctx.people.get(k);
};
const mail = (ctx, m) => { const k = m.toLowerCase(); if (!ctx.mails.has(k)) ctx.mails.set(k, "a" + (ctx.mails.size + 1) + "@x"); return ctx.mails.get(k); };
const AR_STOP = /^(?:من|الى|إلى|الي|على|علي حساب|في|بمبلغ|مبلغ|جنيه|بتاريخ|يوم|عن|عملية|تم|لصالح|بنجاح|رقم|حساب|حسابك|و|بقيمة|قيمة|ج|م)$/;
const LAT_STOP = /^(?:EGP|USD|EUR|GBP|SAR|AED|KWD|LE|On|At|For|From|To|Ref|Your|The|Via|And|Has|Have|Was|Is|Sent|Paid|Received)$/i;
// a word that can follow a first name inside one name: another first name, a capitalised word, an Arabic word that is not a small word
const nameWord = (w) => isFirstName(w) || (!SHOP_WORD.test(w) && (/[\u0600-\u06FF]/.test(w) ? w.length >= 2 && !AR_STOP.test(w) : /^[A-Z]/.test(w) && w.length >= 3 && !LAT_STOP.test(w)));
const DS = "0-9\u0660-\u0669\u06F0-\u06F9", D = "[" + DS + "]";   // a digit in any of the phone's three ways of writing them
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Hide what identifies people in one text. */
export function hide(text, ctx) {
  let t = String(text || "");
  // emails first (they hold names and digits)
  t = t.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (m) => mail(ctx, m));
  // card / account digits: "*1234", "****1234", "1993*", "xx1234", "card ending 1234", «رقم 1234», «بطاقة 1993*» (any digits: 0-9, ٠-٩, ۰-۹)
  t = t.replace(new RegExp("(?:[*xX•]{1,}\\s?" + D + "{2,6}|" + D + "{3,6}\\s?[*xX•]{1,})(?!" + D + ")", "g"), "••••");
  t = t.replace(new RegExp("((?:card|account|acc|a/c|acct|iban|ending(?: in| with)?|ends with|no\\.?|number|#|رقم|بطاقة|بطاقتك|حساب|حسابك|حسابكم|المنتهي[ةه]? ب|المنتهية بـ)\\s*[:.#]?\\s*[\u200e\u200f]?)(" + D + "[" + DS + "\\s-]{2,}" + D + ")", "gi"), (m, a) => a + "••••");
  // phone numbers and any long digit run (reference numbers, IBANs) — never an amount ("18,140.00" has its separators)
  t = t.replace(new RegExp("(?<![" + DS + ".,٬])\\+?[\u200e\u200f]?" + D + "(?:[" + DS + "\\s\u200e\u200f-]{8,}" + D + ")(?![.,٬]" + D + ")(?!" + D + ")", "g"), (m) => (m.replace(new RegExp("[^" + DS + "]", "g"), "").length >= 8 ? "••••" : m));
  // names Attune knows (People & plans), longest first
  for (const n of ctx.names) { const re = new RegExp("(?<![\\p{L}])" + esc(n) + "(?![\\p{L}])", "giu"); t = t.replace(re, (m) => person(ctx, m)); }
  // a common first name and the name words after it ("MONA ALI", «أحمد علي حسن», "Ahmed Hassan")
  const parts = t.split(/([\p{L}]+)/u);   // odd indexes = words, even = what is between them
  for (let i = 1; i < parts.length; i += 2) {
    if (!isFirstName(parts[i])) continue;
    // («مني» is "from me" after a verb like «خد / عايز / اتخصم» — Mona after «مع / اديت / ل…»)
    if (/^مني$/.test(parts[i]) && (i >= 2 && /(?:^|\s)(?:خد|خدت|اخد|عايز|عاوز|عايزة|طلب|طلبت|اتخصم|اتسحب|راح|راحت|ضاع|وقع|اكتر|أكتر|احسن|أحسن|اقل|أقل|بدري|قريب|بعيد)\s*$/.test(parts[i - 1] + " " + parts[i - 2]))) continue;
    let j = i, name = parts[i];
    while (j + 2 < parts.length && j - i < 4 && /^\s+$/.test(parts[j + 1]) && nameWord(parts[j + 2])) { name += parts[j + 1] + parts[j + 2]; j += 2; }
    parts[i] = person(ctx, name);
    for (let k = i + 1; k <= j; k++) parts[k] = "";
    i = j;
  }
  t = parts.join("");
  return t;
}

/** Is this message one the pack keeps? a payment / money message, an advert, or a chat message that talks money. */
export function kindOf(n, { moneySource = null } = {}) {
  const t = plain(((n && n.title) || "") + " " + ((n && n.text) || ""));
  if (!t.trim() || SECRET.test(t)) return "";
  if (isAdvert(t)) return "advert";
  let p = null; try { p = parsePayment(String((n && n.text) || ""), {}); } catch (e) { p = null; }
  if ((p && p.amount > 0) || (moneySource && moneySource(n))) return "money";
  return "";
}

/** Everything the pack takes from the phone → the anonymised items, newest first, once each.
 *  notes: the notifications the phone kept (Recall + the money reader); sms: the bank SMS read from the inbox; emails: the Gmail
 *  payment emails; chats: the Chat page's chats (only what the person typed). */
export function collect({ notes = [], sms = [], emails = [], chats = [], known = [], now = Date.now(), days = DAYS, moneySource = null } = {}) {
  const since = now - days * DAY, ctx = makeCtx(known), out = [], seen = new Set();
  const push = (src, n, kind) => {
    const ts = +(n.ts || n.at || n.date || 0) || 0;
    if (ts && ts < since) return;
    const chatApp = CHAT_APP.test(String(n.pkg || "") + " " + String(n.app || ""));
    const title = chatApp && n.title ? person(ctx, n.title) : hide(n.title || n.from || "", ctx);
    const item = { src, kind, app: String(n.app || n.pkg || (src === "gmail" ? "Gmail" : "")).slice(0, 40), title: title.slice(0, 120), text: hide(String(n.text || "").slice(0, 1200), ctx), ts };
    const acct = n.acct || n.to;
    if (acct) item.acct = /@/.test(acct) ? hide(String(acct), ctx) : "••••";
    const key = item.src + "|" + item.title + "|" + item.text + "|" + Math.round(ts / 60000);
    if (seen.has(key)) return;
    seen.add(key); out.push(item);
  };
  for (const n of notes || []) { if (!n) continue; const k = kindOf(n, { moneySource }); if (k) push("notification", n, k); }
  for (const n of sms || []) { if (!n) continue; const k = kindOf(n, { moneySource: () => true }); if (k) push("sms", { ...n, app: n.app || "SMS", title: n.title || n.from || "" }, k); }
  for (const e of emails || []) { if (!e) continue; const k = kindOf(e); if (k) push("gmail", { ...e, title: e.title || e.subject || "", text: e.text || e.snippet || "" }, k); }
  for (const c of chats || []) for (const m of (c && c.messages) || []) {
    if (!m || m.role !== "user" || !m.text) continue;
    const t = String(m.text);
    if (SECRET.test(t)) continue;
    push("typed", { title: "", text: t.slice(0, 600), ts: m.at || m.ts || m.time || c.updated || c.created || 0 }, "typed");
  }
  out.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  out.forEach((x, i) => { x.id = "p" + hash(x.src + x.title + x.text + x.ts) + i.toString(36); });
  return out;
}
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

/** The counts the page shows ("Money messages 412 · Adverts and offers 288 · What you typed 163"). */
export const counts = (items) => ({ money: items.filter((x) => x.kind === "money").length, advert: items.filter((x) => x.kind === "advert").length, typed: items.filter((x) => x.kind === "typed").length, all: items.length });

/** The file: one JSON, with what the tests need to read it the way the phone does (language, country, home currency, version). */
export function packFile(items, { version = "", lang = "", country = "", home = "", now = Date.now(), wide = false } = {}) {
  return JSON.stringify({ kind: "attune-test-pack", v: 1, made: new Date(now).toISOString(), version, lang, country, home, device: wide ? "computer" : "phone", days: DAYS, items }, null, 1);
}
export const fileName = (now = Date.now()) => "attune-test-pack-" + new Date(now).toISOString().slice(0, 10) + ".json";

/** Several packs (an older one + a newer one) → one list, each message once. */
export function mergePacks(packs) {
  const seen = new Set(), items = [];
  for (const p of packs || []) for (const x of (p && p.items) || []) { const k = x.src + "|" + x.title + "|" + x.text + "|" + Math.round((x.ts || 0) / 60000); if (!seen.has(k)) { seen.add(k); items.push(x); } }
  return items;
}
