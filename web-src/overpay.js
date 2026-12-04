/* ---- v6.32: the Overpaying check — "find where I'm overpaying" (Ali, 17 Oct 2026: like Gemini's Gmail scan, but better) -------
   Gemini reads 12 months of Gmail in the cloud and writes a list once a month. Attune does it ON THE PHONE, by code, from
   everything it already has, and keeps it live:
     payments        Money's ledger (logged by itself from bank notifications)                 → charges
     notifications   the money notifications the phone kept (PayListener)                      → charges, trials, price notices, perks
     emails          a Gmail export (Google Takeout .mbox, read here, never uploaded) or a pasted email   → the same, with a Gmail link
     radar           Deadline Radar's trials and renewals
   and finds, per subscription (monthly, quarterly or yearly):
     trial      a free trial that turns paid soon                → days left, what it will cost
     hike       a price rise (two charges, or a "new price" email) → old → new, %, the extra per year
     overlap    two or more services doing the same job (3 AI apps, 2 video apps)     → keep one: what the others cost a year
     renewal    a yearly / quarterly renewal coming up           → the date, to cancel or check before it renews
     perk       points, vouchers, lounge passes, free months nobody used               → claim it before it expires
   The totals: what you pay a month (per currency — no guessed exchange rates), and how much a year is at stake.
   Each finding keeps its SOURCE (an email → a Gmail link; a notification → its text; a payment → its Money entry).
   Monthly: a snapshot per month ("+7% since last month") and a reminder on the 1st (Reminders "monthly").
   Pure logic; store "attune:overpay:v1" = { emails: [...], snaps: {YYYY-MM: {...}}, done: [ids], monthly: bool }.
   Tests: tests/unit/v732overpay.test.mjs.                                                                                      */
import { merchantOf, SUBS } from "./guardian.js";
import { readDeadlines, isoDay, datesIn } from "./deadlines.js";
import { isSignInMessage } from "./notifwords.js";
import { isAdvert, DONE, plain } from "./adverts.js";
import { samePayment, txnCurrency } from "./dedupe.js";
import { parsePayment } from "./yusr/paytext.js";

const DAY = 86400000;
const r2 = (n) => Math.round(n * 100) / 100;
const NOT_SUB_CAT = /^(?:rent|housing|groceries|grocery|food|dining|restaurants?|transport|fuel|car|taxi|shopping|إيجار|بقالة|أكل|مواصلات|بنزين)$/i;
const titleCase = (s) => String(s || "").replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());

// ---- what a service is ----------------------------------------------------------------------------------------------------------
// (REPAIR P1: the one list of services — services.js; this file's serviceOf is that one)
import { SERVICES, serviceOf } from "./services.js";
export { serviceOf };

/** Services that do the same job. A service can be in two groups (Google AI Pro is AI and cloud storage). */
// (REPAIR P1: «Google Gemini» — the one line of a Google One / Gemini plan — is cloud storage only: a storage plan is never "an AI overlap")
export const GROUPS = [
  ["ai", "AI assistants", /chatgpt|claude|copilot|perplexity|google ai pro|midjourney/i],
  ["video", "Video streaming", /netflix|shahid|osn|watch it|disney|hbo|prime video|starzplay|apple tv|youtube premium/i],
  ["music", "Music", /spotify|anghami|deezer|apple music|youtube music|youtube premium/i],
  ["cloud", "Cloud storage", /google one|google ai pro|google gemini|icloud|dropbox|onedrive|microsoft 365|apple one/i],
  ["vpn", "VPN", /vpn|surfshark/i],
  ["delivery", "Delivery passes", /talabat pro|uber one|careem plus|amazon prime/i],
];
export const groupsOf = (name) => GROUPS.filter(([, , re]) => re.test(name)).map(([k]) => k);

// ---- money in a text ------------------------------------------------------------------------------------------------------------
const CUR = [["EGP", /egp|le\b|l\.e\.?|ج\.?\s?م|جنيه/i], ["USD", /usd|us\$|\$/i], ["EUR", /eur|€/i], ["GBP", /gbp|£/i], ["SAR", /sar|ر\.?\s?س|ريال/i],
  ["AED", /aed|د\.?\s?إ|درهم/i], ["KWD", /kwd|د\.?\s?ك/i], ["QAR", /qar/i], ["TRY", /try|₺/i], ["INR", /inr|₹|rs\.?/i]];
const SYM = "(?:EGP|LE|L\\.E\\.?|ج\\.?\\s?م\\.?|جنيه|USD|US\\$|\\$|EUR|€|GBP|£|SAR|ر\\.?\\s?س|ريال|AED|درهم|KWD|QAR|TRY|₺|INR|₹)";
const NUM = "(\\d{1,3}(?:[,\\s]\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)";
const MONEY_RE = new RegExp(`${SYM}\\s?${NUM}|${NUM}\\s?${SYM}`, "giu");
const curOf = (s) => (CUR.find(([, re]) => re.test(s)) || [""])[0];
/** Every amount with a currency, in order: "from EGP 699.99 to EGP 939.99" → [{699.99, EGP}, {939.99, EGP}]. */
export function moneyIn(text) {
  const out = [];
  for (const m of String(text || "").matchAll(MONEY_RE)) {
    const n = Number((m[1] || m[2]).replace(/[,\s]/g, ""));
    if (n > 0 && n < 1e7) out.push({ amount: n, currency: curOf(m[0].replace(m[1] || m[2], "")), at: m.index });
  }
  return out;
}

// ---- reading one source (an email, a notification, a pasted text) -----------------------------------------------------------
const W = (words) => new RegExp("(?<![\\p{L}])(?:" + words + ")(?![\\p{L}])", "iu");
// v10.9.10 (Ali, 28 Nov: "90 percent of the money guardian is wrong" — "Egp Off", "Last Chance", "First Order", "Don T", "Order Your",
// "Talabat Deals", "Your Dessert" as monthly subscriptions): the bare word "order" made every shop's advert a charge, and the name
// guessed from its title counted as a known service (one charge = a subscription). Now: "order" only as a real order receipt,
// an advert is never a charge, and a shop that is not a known service needs 3 steady monthly payments (as Money's payments do).
const CHARGE = W("receipt|invoice|order (?:confirmed|confirmation|receipt|total|#|no\\.?|number)|your order (?:of|has been (?:placed|confirmed|delivered))|payment of [^.\\n]{1,30} (?:was |has been )?(?:received|successful)|payment (?:received|confirmation|successful)|you(?:'ve| have)? paid|charged|billed|renewed|has been renewed|renewal (?:receipt|confirmation)|subscription (?:confirmed|renewed)|thanks for your (?:purchase|payment)|إيصال|فاتورة|تم الدفع|تم خصم|تم تجديد|تم التجديد");
const HIKE = W("price (?:increase|change|update)|prices? (?:is|are|will be) (?:going up|increasing|changing)|new price|will (?:increase|go up|rise)|increas(?:e|ing) (?:the|your) (?:price|subscription)|raising (?:the|our) price|زيادة (?:في )?(?:السعر|الأسعار|سعر)|السعر الجديد|سعر جديد|تغيير (?:في )?السعر");
const PERK = W("points?|voucher|coupon|gift card|reward|rewards|cashback|cash back|lounge|complimentary|perk|perks|free month|unclaimed|redeem|benefits?|قسيمة|كوبون|نقاط|نقطة|مكافأة|مكافآت|هدية|استرداد نقدي|ميزة|مزايا");
// a receipt that says it is a renewal / a subscription / a membership counts as a service even from a name not in the list (v10.9.10)
const SUB_WORDS = W("renewed|has been renewed|renewal (?:receipt|confirmation)|subscription (?:confirmed|renewed|receipt|payment)|your (?:subscription|membership|plan) (?:has been |was |is )?(?:renewed|active|confirmed)|membership (?:fee|renewal)|monthly plan|annual plan|yearly plan|تم تجديد (?:اشتراكك|الاشتراك)|تجديد الاشتراك|اشتراكك");
// v10.9.10 REPAIR P1: an advert is decided by adverts.js (one list for every reader); kept under the old name
export const isPromo = isAdvert;
/** v10.9.10 (Ali: "I have 2 Claude accounts … it should understand the notification comes from 2 different emails"): the email
 *  account a message went to — the Gmail notification's account line (acct), else an address in the text that is not the sender's. */
export const accountOf = (s) => { const a = String((s && s.acct) || "").toLowerCase().match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/); if (a) return a[0];
  const t = String((s && s.to) || "").toLowerCase().match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/); return t ? t[0] : ""; };
const PERK_NOISE = W("verification|password|sign in|security alert|otp|newsletter|unsubscribe from (?:this|these) promotions only");
const YEARLY = W("year|yearly|annual|annually|/yr|per year|12 months|سنة|سنوي|سنويا|سنويًا");
const QUARTER = W("quarter|quarterly|3 months|ربع سنوي");
const MONTHLY = W("month|monthly|/mo|per month|شهر|شهري|شهريا|شهريًا");

/** A source {id, kind: email|notification|paste, title, text, at, link, from} → the events in it:
 *  charge {service, amount, currency, cadence?} · trial {service, date, amount?} · renewal {service, date, amount?}
 *  · hike {service, from, to, currency} · perk {service, what, value?, currency?, expires?}. Every event keeps `src`. */
export function readSource(s, { now = Date.now() } = {}) {
  // v10.9.10 (tests/subs/gen.mjs): invisible direction marks (phones add them around numbers in Arabic / mixed text) and double
  // spaces hid the amount — "USD ‎20 was charged", "75.00  جنيه" — so real receipts were missed
  const text = [s.title, s.text].filter(Boolean).join(" — ").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/[ \t\u00a0]+/g, " ")
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/(\d)٫(\d)/g, "$1.$2").replace(/(\d)٬(\d)/g, "$1,$2"), out = [];   // and Arabic-Indic digits «٧٥ جنيه»
  if (!text.trim() || isSignInMessage(text)) return out;   // v10.2: a sign-in link / login code is never a subscription
  // v10.9.10: an advert is never a charge, a trial, a renewal or a rise — but YOUR own points / voucher ("You have 5,209 points. Redeem your
  // 50 EGP voucher") is a perk, even with advert words in it
  const ownPerk = /\b(?:you have|you've got|your)\b[^.\n]{0,30}\b(?:points?|voucher|reward|credit|miles)\b|(?:نقاطك|رصيد نقاطك|عندك [\d٠-٩][\d٠-٩,]* نقط|قسيمتك)/i.test(text);
  if (isPromo(text) && !ownPerk) return out;
  // a KNOWN service (Netflix, Claude…) is one thing; a name guessed from the sender / title is only a merchant (it needs 3 months)
  const known = serviceOf(text) || serviceOf(s.from);
  const service = known || titleCase(merchantOf(String(s.from || "").replace(/<.*>|".*?"|@.*/g, "") || s.title || ""));
  const acct = accountOf(s);
  const money = moneyIn(text), src = { id: s.id, kind: s.kind, at: s.at || now, title: s.title || "", link: s.link || "", app: s.app || "", text: text.slice(0, 400), ...(acct ? { acct } : {}) };
  const cadence = YEARLY.test(text) ? "year" : QUARTER.test(text) ? "quarter" : MONTHLY.test(text) ? "month" : "";
  const ad = isPromo(text);
  // price rise: two amounts, the second bigger, in the same currency
  if (!ad && HIKE.test(text) && money.length >= 2) {
    const [a, b] = money.length > 2 ? money.slice(-2) : money;
    if (b.amount > a.amount && (a.currency === b.currency || !a.currency || !b.currency))
      out.push({ type: "hike", service, from: a.amount, to: b.amount, currency: b.currency || a.currency, cadence: cadence || "month", src });
  }
  // trials and renewals: Deadline Radar's reader (dates, "7-day trial", "renews on")
  for (const d of ad ? [] : readDeadlines(text, { now: s.at || now, base: s.at || now })) {
    if (d.confidence === "low" || (d.kind !== "trial" && d.kind !== "renewal")) continue;
    const m = money[0];
    out.push({ type: d.kind, service: serviceOf(d.title) || service, date: d.date, amount: m ? m.amount : 0, currency: m ? m.currency : "", cadence, src });
  }
  // a charge: a receipt / renewal receipt / invoice with an amount (a trial notice is not a charge)
  // (v10.9.12: a charge is this reader's receipt words OR the shared "money moved" words with Money's reader saying it went OUT —
  // "Purchase EGP 99.00 at SPOTIFY" was no charge here; a refund / money in never is one)
  let outP = null; try { outP = parsePayment(text, { home: "" }); } catch (e) {}
  if (!ad && (CHARGE.test(text) || (DONE.test(plain(text)) && outP && outP.direction === "out")) && money.length && !out.some((e) => e.type === "trial" || e.type === "hike")) {
    // v10.9.12 REPAIR P1 (the money audit: "charged EGP 99.00 at SPOTIFY. Available limit EGP 20,000.00" became a 20,000 Spotify charge):
    // Money's own amount reader decides (it knows limits, balances, card numbers, dates, codes); the biggest amount only when it finds none
    let m = null;
    try { const p = parsePayment(text, { home: "" }); if (p && p.amount > 0) m = money.find((x) => Math.abs(x.amount - p.amount) < 0.005) || { amount: p.amount, currency: p.currency || "" }; } catch (e) {}
    if (!m) m = money.reduce((a, x) => (x.amount > a.amount ? x : a), money[0]);   // (a receipt's total is its biggest amount)
    // a receipt that says it is a renewal / a subscription / a membership counts as a service even from a name not in the list
    const subLike = known || SUB_WORDS.test(text) ? service : "";
    out.push({ type: "charge", service: subLike, merchant: subLike ? "" : service, acct, amount: m.amount, currency: m.currency, cadence, date: isoDay(s.at || now), src });
  }
  // a perk nobody used: points, a voucher, a free month, lounge passes
  if (PERK.test(text) && !PERK_NOISE.test(text) && (known || /\d\s*(?:points|pts|نقطة|نقاط)/i.test(text)) && !out.some((e) => e.type === "charge" || e.type === "hike")) {
    const m = money[0], exp = readDeadlines(text, { now: s.at || now, base: s.at || now }).find((d) => d.kind === "expiry" || d.kind === "other")
      || datesIn(text, { now }).filter((d) => d.t > now).sort((x, y) => x.t - y.t).map((d) => ({ date: isoDay(d.t) }))[0];
    const pts = text.match(/(\d[\d,]*)\s*(?:points|pts|نقطة|نقاط)/i);
    out.push({ type: "perk", service, what: s.title || text.slice(0, 80), value: m ? m.amount : 0, currency: m ? m.currency : "", points: pts ? Number(pts[1].replace(/,/g, "")) : 0,
      expires: exp && exp.date >= isoDay(now) ? exp.date : "", src });
  }
  return out;
}

// ---- Gmail export (Google Takeout → Mail → .mbox), read on the phone -------------------------------------------------------------
const decodeQP = (s) => { const bytes = []; const t = s.replace(/=\r?\n/g, ""); for (let i = 0; i < t.length; i++) { if (t[i] === "=" && /^[0-9A-F]{2}$/i.test(t.slice(i + 1, i + 3))) { bytes.push(parseInt(t.slice(i + 1, i + 3), 16)); i += 2; } else { const c = t.charCodeAt(i); if (c < 128) bytes.push(c); else for (const b of new TextEncoder().encode(t[i])) bytes.push(b); } } return new TextDecoder().decode(new Uint8Array(bytes)); };
const decodeB64 = (s) => { try { const bin = atob(s.replace(/\s+/g, "")); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); } catch (e) { return ""; } };
/** "=?UTF-8?B?…?=" / "=?utf-8?Q?…?=" in a header → text. */
export const decodeWords = (h) => String(h || "").replace(/\?=\s+=\?/g, "?==?").replace(/=\?[^?]+\?([BQ])\?([^?]*)\?=/gi, (m, e, t) => (e.toUpperCase() === "B" ? decodeB64(t) : decodeQP(t.replace(/_/g, " "))));
const htmlText = (h) => String(h || "").replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n");
function headers(block) {
  const h = {}, lines = block.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/);
  for (const l of lines) { const i = l.indexOf(":"); if (i > 0) { const k = l.slice(0, i).trim().toLowerCase(); if (!(k in h)) h[k] = l.slice(i + 1).trim(); } }
  return h;
}
function bodyOf(h, body) {
  const ct = h["content-type"] || "text/plain", enc = (h["content-transfer-encoding"] || "").toLowerCase();
  const bnd = ct.match(/boundary="?([^";]+)"?/i);
  if (/multipart\//i.test(ct) && bnd) {
    const parts = body.split("--" + bnd[1]).slice(1).filter((p) => !p.startsWith("--"));
    let html = "";
    for (const p of parts) {
      const cut = p.search(/\r?\n\r?\n/); if (cut < 0) continue;
      const ph = headers(p.slice(0, cut)), pb = p.slice(cut).replace(/^\s+/, "");
      const t = bodyOf(ph, pb);
      if (/text\/plain/i.test(ph["content-type"] || "text/plain") && !/multipart/i.test(ph["content-type"] || "") && t.trim()) return t;
      if (!html && t.trim()) html = t;
    }
    return html;
  }
  const raw = enc === "base64" ? decodeB64(body) : enc === "quoted-printable" ? decodeQP(body) : body;
  return /text\/html/i.test(ct) ? htmlText(raw) : raw;
}
/** A Gmail link to the message: by its thread id (X-GM-THRID, in every Takeout export), else by its Message-ID. */
export const gmailLink = (h) => (h["x-gm-thrid"] ? "https://mail.google.com/mail/#all/thread-f:" + h["x-gm-thrid"].trim()
  : h["message-id"] ? "https://mail.google.com/mail/#search/rfc822msgid:" + encodeURIComponent(h["message-id"].replace(/[<>]/g, "")) : "");
/** One message of an mbox → { id, kind: "email", from, title, text, at, link }. */
export function readEmail(raw) {
  const cut = raw.search(/\r?\n\r?\n/); if (cut < 0) return null;
  const h = headers(raw.slice(0, cut).replace(/^From .*\r?\n/, "")), at = Date.parse(h.date || "") || 0;
  const text = bodyOf(h, raw.slice(cut).replace(/^\s+/, "")).replace(/\s+/g, " ").trim().slice(0, 3000);
  return { id: (h["message-id"] || h["x-gm-thrid"] || String(at) + (h.subject || "")).trim(), kind: "email", from: decodeWords(h.from || ""), to: decodeWords(h["delivered-to"] || h.to || ""), title: decodeWords(h.subject || ""), text, at, link: gmailLink(h) };
}
// only the messages worth reading (the rest of the inbox is skipped without decoding its body)
const MONEY_HINT = /receipt|invoice|order|subscription|renew|trial|price|payment|billing|charged|points|voucher|reward|perk|lounge|membership|plan|إيصال|فاتورة|اشتراك|تجديد|تجريبية|السعر|دفع|نقاط|قسيمة|مكافأة|عضوية/i;
/** Part of an mbox file → { emails, rest } (rest = an unfinished last message, to prepend to the next part).
 *  Reads only messages newer than `since` whose subject or sender looks like money. */
export function readMbox(chunk, { since = 0, final = false } = {}) {
  const parts = String(chunk).split(/\r?\n(?=From \S+ .{10,40}\d{4}(?:\r?\n|$))/), rest = final ? "" : parts.pop(), emails = [];
  for (const p of parts) {
    const head = p.slice(0, Math.min(p.length, 6000));
    const subj = (head.match(/\nSubject:(.*)/i) || [])[1] || "", from = (head.match(/\nFrom:(.*)/i) || [])[1] || "", lab = (head.match(/\nX-Gmail-Labels:(.*)/i) || [])[1] || "";
    if (!MONEY_HINT.test(decodeWords(subj) + " " + from + " " + lab)) continue;
    const e = readEmail(p); if (e && e.at >= since) emails.push(e);
  }
  return { emails, rest };
}

// ---- putting it all together -----------------------------------------------------------------------------------------------------
const MONTHS = { month: 1, quarter: 3, year: 12 };
const CAD_DAYS = { month: 30, quarter: 91, year: 365 };
const addDays = (date, n) => isoDay(Date.parse(date + "T12:00:00") + n * DAY);
const daysTo = (date, now) => Math.round((Date.parse(date + "T12:00:00") - Date.parse(isoDay(now) + "T12:00:00")) / DAY);
const cadenceOf = (dates) => {
  if (dates.length < 2) return "";
  const gaps = dates.slice(1).map((d, i) => (Date.parse(d) - Date.parse(dates[i])) / DAY).sort((a, b) => a - b), g = gaps[Math.floor(gaps.length / 2)];
  return g >= 25 && g <= 35 ? "month" : g >= 80 && g <= 100 ? "quarter" : g >= 340 && g <= 390 ? "year" : "";
};

/** Everything → the check. ledger = Money's ledger; notes = the phone's money notifications; emails = read emails / pasted
 *  texts; radar = Deadline Radar's data. → { subs, trials, hikes, overlaps, renewals, perks, now: [act now], perMonth, atStake, count } */
export function overpayCheck({ ledger, notes = [], emails = [], radar, now = Date.now(), done = [], home = "" } = {}) {
  const skip = new Set(done), since = now - 366 * DAY, cur0 = home || (ledger && ledger.currency) || "";
  const ev = [];
  for (const n of notes || []) if ((n.ts || 0) >= since) ev.push(...readSource({ id: n.id, kind: "notification", title: n.title, text: n.text, at: n.ts, app: n.app, acct: n.acct }, { now }));
  for (const e of emails || []) if ((e.at || now) >= since) ev.push(...readSource(e, { now }));
  // Money's payments → charges of known services, or steady monthly payments to the same merchant
  for (const t of ((ledger && ledger.txns) || [])) {
    if (!t || t.type !== "expense" || !(t.amount > 0) || !t.date || Date.parse(t.date) < since) continue;
    const name = serviceOf(t.note) || (SUBS.test(t.note || "") ? titleCase(merchantOf(t.note)) : "");
    const acct = accountOf({ acct: t.evidence && t.evidence.acct });
    ev.push({ type: "charge", service: name, merchant: titleCase(merchantOf(t.note)), acct, amount: t.amount, currency: txnCurrency(t, ledger, cur0), cadence: "", date: t.date,
      cat: t.cat || "", src: { id: t.id, kind: "payment", at: Date.parse(t.date + "T12:00:00"), title: t.note || "", text: t.note || "" } });
  }
  // charges by service (a merchant that is not a known service counts only when paid 3+ months with steady amounts)
  const by = new Map();
  // v10.9.12 REPAIR P1: dedupe.js decides (a receipt email can come up to 3 days after the bank's SMS; another currency / account / payee is another charge)
  // (4 Dec, Ali: "much faster": each charge was compared in full with every earlier one of the same shop — 250 Talabat orders ≈ 30,000
  // comparisons, ~0.5 s on Home at phone speed. samePayment never matches two different amounts, so that is checked first, the same way)
  const amt = (x) => Math.abs(Number(x.amount) || 0);
  const same = (x, e) => Math.abs(amt(x) - amt(e)) <= 0.01 && samePayment({ ...x, type: "charge", party: x.service || x.merchant }, { ...e, type: "charge", party: e.service || e.merchant }, { days: 3, byDay: true });
  // v10.9.10: charges that name the email account first (two Claude accounts = two subscriptions), then the rest — a bank SMS joins
  // the account whose email is the same charge (the bank AND the email: once)
  // (4 Dec: each shop's charges are also kept by amount in cents, so "seen before?" looks only at charges of (almost) the same amount —
  // the first one in the list, exactly as list.find did; a full phone's year of Talabat orders no longer compares each with all)
  const cents = new Map(), ckey = (x) => Math.round(amt(x) * 100);
  const keepCents = (k, e, i) => { let m = cents.get(k); if (!m) cents.set(k, (m = new Map())); const c = ckey(e); const b = m.get(c); if (b) b.push(i); else m.set(c, [i]); };
  const twinIn = (k, list, e) => { const m = cents.get(k); if (!m) return undefined; const c = ckey(e); let best = -1;
    for (const d of [c - 2, c - 1, c, c + 1, c + 2]) for (const i of m.get(d) || []) { if (best !== -1 && i >= best) break; if (same(list[i], e)) { best = i; break; } }
    return best === -1 ? undefined : list[best]; };
  // (4 Dec: "which accounts does this shop have?" — every key that starts with "<shop> · " — was found by reading ALL the keys for
  // every charge (600 shops × 3,000 charges on a full phone). Each new key is filed under each "… · " start it has, in the same order.)
  const under = new Map(), addKey = (key) => { for (let i = key.indexOf(" · "); i !== -1; i = key.indexOf(" · ", i + 1)) { const p = key.slice(0, i); (under.get(p) || under.set(p, []).get(p)).push(key); } };
  const charges = ev.filter((x) => x.type === "charge").sort((a, b) => (b.acct ? 1 : 0) - (a.acct ? 1 : 0));
  for (const e of charges) {
    const k0 = (e.service || e.merchant || "").toLowerCase(); if (!k0) continue;
    let k = e.acct ? k0 + " · " + e.acct : k0;
    if (!e.acct) { const accts = under.get(k0) || [], twin = accts.find((o) => twinIn(o, by.get(o), e)); if (twin) k = twin;
      else if (accts.length === 1) k = accts[0]; }
    let list = by.get(k); if (!list) { by.set(k, (list = [])); addKey(k); }
    // (v10.9.13 D6A: the same charge seen again — the bank's SMS, Money's entry, the receipt — is kept once, and remembers where else it was seen)
    const twinOf = twinIn(k, list, e);
    if (!twinOf) { list.push(e); keepCents(k, e, list.length - 1); } else if (e.src) twinOf.also = [...(twinOf.also || []), e.src];
  }
  const subs = [];
  for (const [k, list] of by) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    const known = list.some((e) => e.service), last = list[list.length - 1], dates = list.map((e) => e.date);
    let cad = cadenceOf(dates) || last.cadence || list.find((e) => e.cadence)?.cadence || (known ? "month" : "");
    if (!known) {   // the same amount (±10%) every month — the last one may have gone up (a price rise)
      // (v10.9.13: rent, groceries, fuel, food, transport paid the same each month are bills and shopping, never a subscription — "Rent For", "Carrefour")
      if (list.some((e) => NOT_SUB_CAT.test(e.cat || "") || /\brent\b|\begar\b|إيجار|ايجار/i.test((e.src && e.src.text) || ""))) continue;   // (rent is filed under Bills too)
      const before = list.slice(0, -1), base = before[0] ? before[0].amount : 0;
      const steady = list.length >= 3 && before.every((e) => Math.abs(e.amount - base) <= base * 0.1) && last.amount >= base * 0.9 && last.amount <= base * 1.5;
      if (!steady || cadenceOf(dates) !== "month") continue;
    }
    if (!cad) continue;
    const next = addDays(last.date, CAD_DAYS[cad]);
    if (daysTo(next, now) < -20) continue;   // stopped: no charge when the next one was due
    const acctOf = list.find((e) => e.acct)?.acct || "";
    const name = (last.service || last.merchant || titleCase(k)) + (acctOf && [...by.keys()].some((o) => o !== k && o.startsWith((last.service || last.merchant || "").toLowerCase() + " · ")) ? " (" + acctOf + ")" : ""), prev = list.length > 1 ? list[list.length - 2] : null;
    subs.push({ id: "sub:" + k, name, amount: last.amount, currency: last.currency || cur0, cadence: cad, perMonth: r2(last.amount / MONTHS[cad]), last: last.date, next,
      since: list[0].date, count: list.length, prev: prev && prev.currency === last.currency ? prev.amount : 0, groups: groupsOf(name), src: last.src, history: list.map((e) => ({ date: e.date, amount: e.amount, src: e.src, also: e.also || [] })) });
  }
  const subOf = (name) => subs.find((s) => s.name.toLowerCase() === String(name || "").toLowerCase());

  // trials: from emails/notifications and Deadline Radar (still to come)
  const trials = [], seenT = new Set();
  const radarItems = ((radar && radar.items) || []).filter((x) => x.status !== "done");
  for (const t of [...ev.filter((e) => e.type === "trial"), ...radarItems.filter((x) => x.kind === "trial").map((x) => ({ service: serviceOf(x.title) || x.title, date: x.date, amount: x.amount || 0, currency: x.currency || "", src: { id: x.id, kind: "radar", at: x.created || now, title: x.title, text: x.note || "" } }))]) {
    const left = daysTo(t.date, now), key = (t.service || "").toLowerCase();
    if (left < 0 || seenT.has(key)) continue; seenT.add(key);
    trials.push({ id: "trial:" + key + ":" + t.date, kind: "trial", name: t.service || "A free trial", date: t.date, days: left, amount: t.amount, currency: t.currency || cur0, groups: groupsOf(t.service || ""), src: t.src });
  }
  // price rises: a "new price" message, else the last two charges
  const hikes = [], seenH = new Set();
  for (const h of ev.filter((e) => e.type === "hike").sort((a, b) => b.src.at - a.src.at)) {
    const key = (h.service || "").toLowerCase(); if (seenH.has(key)) continue; seenH.add(key);
    const s = subOf(h.service), cad = (s && s.cadence) || h.cadence;
    hikes.push({ id: "hike:" + key + ":" + h.to, kind: "hike", name: h.service, from: h.from, to: h.to, currency: h.currency || cur0, cadence: cad, pct: Math.round(((h.to - h.from) / h.from) * 1000) / 10, perYear: r2((h.to - h.from) * 12 / MONTHS[cad]), src: h.src, charged: s ? s.src : null });
  }
  for (const s of subs) if (s.prev && s.amount >= s.prev * 1.03 && !seenH.has(s.name.toLowerCase()))
    hikes.push({ id: "hike:" + s.name.toLowerCase() + ":" + s.amount, kind: "hike", name: s.name, from: s.prev, to: s.amount, currency: s.currency, cadence: s.cadence, pct: Math.round(((s.amount - s.prev) / s.prev) * 1000) / 10, perYear: r2((s.amount - s.prev) * 12 / MONTHS[s.cadence]), src: s.src });
  // overlaps: two or more paid services (or a trial about to turn paid) doing the same job
  const overlaps = [];
  for (const [g, label] of GROUPS) {
    const items = [...subs.filter((s) => s.groups.includes(g)), ...trials.filter((t) => t.groups.includes(g) && !subOf(t.name)).map((t) => ({ ...t, perMonth: t.amount, trial: true }))];
    if (items.length < 2) continue;
    const byCur = {}; for (const i of items) byCur[i.currency] = (byCur[i.currency] || 0) + i.perMonth;
    const top = items.reduce((a, i) => (i.perMonth > a.perMonth && i.currency === a.currency ? i : a), items[0]);
    const save = items.filter((i) => i !== top && i.currency === top.currency).reduce((a, i) => a + i.perMonth, 0);
    overlaps.push({ id: "overlap:" + g + ":" + items.map((i) => i.name).sort().join("+"), kind: "overlap", group: g, label, items, perMonth: byCur, perYear: r2(save * 12), currency: top.currency });
  }
  // renewals: a yearly or quarterly plan renewing in the next 45 days, and Deadline Radar's renewals
  const renewals = [], seenR = new Set();
  for (const s of subs) if (s.cadence !== "month" && daysTo(s.next, now) >= 0 && daysTo(s.next, now) <= 45) { seenR.add(s.name.toLowerCase()); renewals.push({ id: "renew:" + s.name.toLowerCase() + ":" + s.next, kind: "renewal", name: s.name, date: s.next, days: daysTo(s.next, now), amount: s.amount, currency: s.currency, cadence: s.cadence, src: s.src }); }
  for (const r of [...ev.filter((e) => e.type === "renewal"), ...radarItems.filter((x) => x.kind === "renewal").map((x) => ({ service: serviceOf(x.title) || x.title, date: x.date, amount: x.amount || 0, currency: x.currency || "", src: { id: x.id, kind: "radar", at: x.created || now, title: x.title, text: x.note || "" } }))]) {
    const key = (r.service || "").toLowerCase(), left = daysTo(r.date, now);
    if (seenR.has(key) || left < 0 || left > 45) continue; seenR.add(key);
    renewals.push({ id: "renew:" + key + ":" + r.date, kind: "renewal", name: r.service, date: r.date, days: left, amount: r.amount, currency: r.currency || cur0, src: r.src });
  }
  // perks: newest first, one per service, not expired
  const perks = [], seenP = new Set();
  for (const p of ev.filter((e) => e.type === "perk").sort((a, b) => b.src.at - a.src.at)) {
    const key = (p.service || p.what).toLowerCase(); if (seenP.has(key) || (p.src.at || 0) < now - 120 * DAY) continue; seenP.add(key);
    perks.push({ id: "perk:" + key + ":" + (p.src.id || ""), kind: "perk", name: p.service || "A perk", what: p.what, value: p.value, currency: p.currency || cur0, points: p.points, expires: p.expires, days: p.expires ? daysTo(p.expires, now) : null, src: p.src });
  }
  const keep = (x) => !skip.has(x.id);
  const R = { subs: subs.sort((a, b) => b.perMonth - a.perMonth), trials: trials.filter(keep).sort((a, b) => a.days - b.days), hikes: hikes.filter(keep).sort((a, b) => b.perYear - a.perYear),
    overlaps: overlaps.filter(keep).sort((a, b) => b.perYear - a.perYear), renewals: renewals.filter(keep).sort((a, b) => a.days - b.days), perks: perks.filter(keep) };
  // what you pay a month, per currency (no guessed exchange rates)
  R.perMonth = {}; for (const s of R.subs) R.perMonth[s.currency] = r2((R.perMonth[s.currency] || 0) + s.perMonth);
  // a year at stake: rises + overlaps + trials that would turn paid, per currency
  R.atStake = {};
  const stake = (c, n) => { if (n > 0) R.atStake[c] = r2((R.atStake[c] || 0) + n); };
  R.hikes.forEach((h) => stake(h.currency, h.perYear)); R.overlaps.forEach((o) => stake(o.currency, o.perYear)); R.trials.forEach((t) => stake(t.currency, t.amount * 12));
  // act now: a trial ending within a week, a price rise of the last 60 days, a renewal within a week
  R.now = [...R.trials.filter((t) => t.days <= 7), ...R.hikes.filter((h) => (h.src.at || 0) >= now - 60 * DAY), ...R.renewals.filter((r) => r.days <= 7)];
  R.count = R.trials.length + R.hikes.length + R.overlaps.length + R.renewals.length + R.perks.length;
  return R;
}

// ---- month by month ----------------------------------------------------------------------------------------------------------------
export const OP_KEY = "attune:overpay:v1";
export const loadOverpay = (store = typeof localStorage !== "undefined" ? localStorage : null) => { try { const j = JSON.parse((store && store.getItem(OP_KEY)) || "null"); return j && typeof j === "object" ? { emails: [], snaps: {}, done: [], monthly: false, ...j } : { emails: [], snaps: {}, done: [], monthly: false }; } catch (e) { return { emails: [], snaps: {}, done: [], monthly: false }; } };
export const saveOverpay = (o, store = typeof localStorage !== "undefined" ? localStorage : null) => { try { store && store.setItem(OP_KEY, JSON.stringify(o)); } catch (e) {} return o; };
/** New emails in (the same message twice: once), newest 600 kept. */
export function addEmails(o, list) {
  const have = new Set((o.emails || []).map((e) => e.id)), add = (list || []).filter((e) => e && e.id && !have.has(e.id) && (have.add(e.id), true));
  return { ...o, emails: [...(o.emails || []), ...add].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 600), added: add.length };
}
/** Keep this month's totals; → { ...o, snaps } and the change since the month before, per currency. */
export function snapshot(o, R, now = Date.now()) {
  const mo = isoDay(now).slice(0, 7), snaps = { ...(o.snaps || {}), [mo]: { perMonth: R.perMonth, subs: R.subs.length, at: now } };
  const prevKey = Object.keys(snaps).filter((k) => k < mo).sort().pop(), prev = prevKey ? snaps[prevKey] : null, change = {};
  if (prev) for (const c of Object.keys(R.perMonth)) if (prev.perMonth && prev.perMonth[c]) change[c] = Math.round(((R.perMonth[c] - prev.perMonth[c]) / prev.perMonth[c]) * 1000) / 10;
  return { o: { ...o, snaps }, change, prevMonth: prevKey || "" };
}
/** The reminder on the 1st of every month at 9:00 (Reminders' "monthly" repeat). */
export function monthlyReminder(now = Date.now()) {
  const d = new Date(now), at = new Date(d.getFullYear(), d.getMonth() + 1, 1, 9, 0, 0).getTime();
  return { id: "overpay-monthly", at, title: "Your monthly overpaying check", body: "Subscriptions, trials, price rises and perks — on this phone.", repeat: "monthly" };
}
/** What the person did with a finding, for the Guardian's honest counter: a cancelled trial or overlap counts its monthly cost. */
export function savedFinding(f) {
  const amount = f.kind === "trial" ? f.amount : f.kind === "overlap" ? f.perYear / 12 : f.kind === "hike" ? f.perYear / 12 : f.kind === "renewal" ? f.amount / (f.cadence === "quarter" ? 3 : 12) : f.value || 0;
  return { id: f.id, kind: f.kind === "perk" ? "fees" : "subs", monthly: r2(amount), amount: r2(amount), title: f.name };
}
