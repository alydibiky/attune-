/* ---- v10.9.13 REPAIR D6A (Ali OK'd 28 Nov): ONE subscriptions list. Three places each kept their own — People & plans (what you told
   Attune), the Overpaying check (Money's payments + receipts + messages, overpay.js) and Chat's "what are my subscriptions?" (lifeask) —
   so the Guardian, Follow-ups, Home and Chat each counted a different number. Now every one of them reads subsList():
     · the same subscription from two sources is ONE line (Netflix you told me + Netflix in Money); two email accounts stay two lines
       (Claude work@ / Claude home@ — Ali's case of 28 Nov)
     · each line says where it came from: "You told me" · "Money" · "Gmail receipt" · "A message" (all its sources kept, the first shown)
     · "I cancelled it" ends it everywhere at once (People & plans' card ends too); a charge AFTER the cancel brings it back, flagged
     · totals per currency (EGP and $ are never added together)
   Pure (the stores are passed in). Tests: tests/unit/v10913subslist.test.mjs, tests/subslist/gen.mjs (10,000 HARD). */
import { scheduleOf } from "./life.js";
import { serviceOf, overpayCheck, loadOverpay } from "./overpay.js";
import { sameService } from "./services.js";

export const CANCEL_KEY = "attune:subs:cancelled:v1";
const DAY = 864e5, MONTHS = { week: 12 / 52, month: 1, quarter: 3, year: 12 };
const r2 = (n) => Math.round(n * 100) / 100;
const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// a name → the key two sources share: a known service's own name ("NETFLIX.COM", «نتفليكس» → netflix), else its first word
export function brandOf(name) {
  // (invisible direction marks, an emoji, a doubled space — "‏OFFICE ‎365 😊" is Microsoft 365)
  name = String(name || "").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c]/g, "").replace(/\p{Extended_Pictographic}|\uFE0F/gu, " ").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\s+/g, " ").trim();   // («office ٣٦٥»)
  const svc = serviceOf(name) || serviceOf(name.replace(/[أإآ]/g, "ا").replace(/ى(?=\s|$)/g, "ي").replace(/ة(?=\s|$)/g, "ه"));   // («إنغامي» = «أنغامي» = Anghami)
  const s = (svc || String(name || "")).toLowerCase().replace(/[أإآ]/g, "ا").replace(/\.(?:com|net|eg|io|co|ai)\b/g, " ").replace(/\(.*?\)/g, " ").replace(/[^\p{L}\p{N} ]+/gu, " ").trim();
  return s.split(/\s+/)[0] || "";
}
/** Where a charge was seen → the line's source word. */
export function srcKind(src) {
  const k = String((src && src.kind) || "");
  return k === "payment" ? "money" : k === "notification" ? "message" : k === "told" ? "told" : "receipt";
}
export const SOURCE_LABEL = { told: "You told me", money: "Money", receipt: "Gmail receipt", message: "A message" };
const ORDER = ["told", "receipt", "message", "money"];

/** Cancelled subscriptions: { [key]: when } (localStorage). */
export const loadCancelled = (st = typeof localStorage !== "undefined" ? localStorage : null) => { try { return JSON.parse((st && st.getItem(CANCEL_KEY)) || "{}") || {}; } catch (e) { return {}; } };
export const saveCancelled = (c, st = typeof localStorage !== "undefined" ? localStorage : null) => { try { st && st.setItem(CANCEL_KEY, JSON.stringify(c)); } catch (e) {} return c; };

/**
 * The one list. life: People & plans' data ({items}); R: overpay.overpayCheck()'s result (its .subs) or null; cancelled: loadCancelled().
 * → { lines: [{ key, name, amount, currency, cadence, perMonth, next, since, acct, sources: ["told","money",…], from, lifeId, subId,
 *      back (charged again after you cancelled) }], perMonth: { EGP: 1040, USD: 40 }, count }
 */
export function subsList({ life = null, R = null, ledger = null, cancelled = {}, now = Date.now() } = {}) {
  const lines = [], today = iso(now);
  // 1. what the receipts, messages and Money's payments show (overpay already joined them per service + email account)
  for (const s of (R && R.subs) || []) {
    const acct = (/\(([^)]+@[^)]*)\)/.exec(s.name) || [])[1] || (s.id && /·\s*(\S+@\S*)$/.exec(s.id) || [])[1] || "";
    const sources = [...new Set((s.history || [{ src: s.src }]).flatMap((h) => [h.src, ...(h.also || [])]).map(srcKind))];
    const key = "sub:" + brandOf(s.name) + (acct ? "·" + acct.toLowerCase() : "");
    // (the same service under two names in Money — "gym membership" and "gym" — is ONE line: the latest charge's, all sources kept)
    const twin = lines.find((l) => l.key === key);
    if (twin) { for (const k of sources) if (!twin.sources.includes(k)) twin.sources.push(k);
      if ((s.last || "") > (twin.last || "")) Object.assign(twin, { name: s.name, amount: s.amount, currency: s.currency, cadence: s.cadence, perMonth: s.perMonth, next: s.next || twin.next, last: s.last, subId: s.id });
      if (s.since && (!twin.since || s.since < twin.since)) twin.since = s.since;
      continue; }
    lines.push({ key, brand: brandOf(s.name), name: s.name, amount: s.amount, currency: s.currency, cadence: s.cadence,
      perMonth: s.perMonth, next: s.next, since: s.since, last: s.last, acct, sources, subId: s.id, lifeId: "" });
  }
  // 2. what you told Attune (People & plans): joins the line of the same service, else a line of its own
  for (const c of (life && life.items) || []) {
    if (!c || c.kind !== "subscription" || c.del || c.ended) continue;
    const name = c.title || c.person || "", brand = brandOf(name); if (!brand) continue;
    const same = lines.filter((l) => l.brand === brand || sameService(l.name, name));   // (REPAIR P1: «Apple» saved before = the iCloud+ charge)
    const cad = c.every === "year" ? "year" : c.every === "week" ? "week" : "month";
    let next = ""; try { const due = scheduleOf(c, now).find((x) => x.date >= today); next = due ? due.date : ""; } catch (e) {}
    if (same.length) {
      // (two email accounts: "You told me" joins the one with no account, else the first — never a third line)
      const l = same.find((x) => !x.acct) || same[0];
      if (!l.sources.includes("told")) l.sources.unshift("told");
      l.lifeId = c.id; if (!l.next && next) l.next = next;
      continue;
    }
    const amount = +c.amount || 0;
    lines.push({ key: "sub:" + brand, brand, name, amount, currency: c.currency || "", cadence: cad, perMonth: r2(amount / (MONTHS[cad] || 1)), next, since: c.start || iso(c.created || now),
      last: "", acct: "", sources: ["told"], subId: "", lifeId: c.id });
  }
  // 2b. Money entries filed under a subscriptions category in the last two months that no line has yet (a gym, a club)
  { const from = iso(now - 62 * DAY);
    for (const t of (ledger && ledger.txns) || []) {
      if (!t || t.type !== "expense" || !(t.date >= from && t.date <= today) || !/^subs|subscription|اشتراك/i.test(String(t.cat || ""))) continue;
      const brand = brandOf(t.note || t.cat); if (!brand || lines.some((l) => l.brand === brand)) continue;
      const cur = t.currency || ((ledger.accounts || []).find((a) => a.id === t.account) || {}).currency || ledger.currency || "";
      lines.push({ key: "sub:" + brand, brand, name: t.note || t.cat, amount: +t.amount || 0, currency: cur, cadence: "month", perMonth: +t.amount || 0, next: "", since: t.date, last: t.date, acct: "", sources: ["money"], subId: "", lifeId: "" });
    } }
  // 3. cancelled ones are gone everywhere — unless it was charged again after that day (then it comes back, flagged)
  const out = [];
  for (const l of lines) {
    // (a line with no email account — a new bank charge — is the same subscription as the cancelled account lines of that service)
    const when = cancelled[l.key] || cancelled["sub:" + l.brand] || (!l.acct ? Math.max(0, ...Object.entries(cancelled).filter(([k]) => k.startsWith("sub:" + l.brand + "·")).map(([, t]) => t)) : 0);
    if (when) { if (l.last && Date.parse(l.last + "T23:59:59") > when) l.back = true; else continue; }
    l.sources.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    l.from = l.sources[0];
    out.push(l);
  }
  out.sort((a, b) => b.perMonth - a.perMonth || a.name.localeCompare(b.name));
  const perMonth = {};
  for (const l of out) if (l.currency) perMonth[l.currency] = r2((perMonth[l.currency] || 0) + l.perMonth);
  return { lines: out, perMonth, count: out.length };
}

/** "I cancelled it": the line is ended everywhere — its People & plans card ends (→ the new life data), and the key is kept so the
 *  receipts / Money lines stay away until a new charge. → { life, cancelled } */
export function cancelLine(line, { life = null, cancelled = {}, now = Date.now() } = {}) {
  const c2 = { ...cancelled, [line.key]: now };
  const life2 = life && line.lifeId ? { ...life, items: (life.items || []).map((c) => (c.id === line.lifeId ? { ...c, ended: true, endedAt: now } : c)) } : life;
  return { life: life2, cancelled: c2 };
}
/** Paid in Money this month? (the line's brand in an expense note of this month) */
export function paidThisMonth(line, ledger, now = Date.now()) {
  const m = iso(now).slice(0, 7);
  return ((ledger && ledger.txns) || []).some((t) => t && t.type === "expense" && String(t.date || "").startsWith(m) && brandOf(t.note) === line.brand);
}

/** The list from what this device keeps (People & plans, Money, the Gmail emails, the money notifications, the cancelled ones) —
 *  what Follow-ups, the Guardian, Home and Chat read. Kept a few seconds (one list for one screen). */
let memo = { at: 0, key: "", v: null };
// a quick fingerprint of a whole store (FNV-1a over its text) — a few ms for a big phone's book, far less than reading it again
const fingerprint = (x) => { let h = 2166136261; for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + "." + x.length; };
export function loadSubs({ store = typeof localStorage !== "undefined" ? localStorage : null, notes = null, now = Date.now() } = {}) {
  const g = (k) => { try { return (store && store.getItem(k)) || ""; } catch (e) { return ""; } };
  const raw = [g("attune:life:v1"), g("ledger.v3"), g("attune:overpay:v1"), g(CANCEL_KEY), g("attune:radar:v1")];
  let nq = ""; try { const A = !notes && typeof window !== "undefined" && window.AttuneNative; nq = A && A.payQueue ? String((A.payQueue() || "").length) : String((notes || []).length); } catch (e) {}
  const key = raw.map(fingerprint).join(":") + ":" + nq;   // (every character counts: an edit that keeps the length — 500 → 600 — is seen)
  // (REPAIR P5: kept until the data changes — the key is every store it reads, so a change is never missed; the day is in it too)
  if (memo.v && memo.key === key && new Date(memo.at).toDateString() === new Date(now).toDateString()) return memo.v;
  const J = (s, d) => { try { return JSON.parse(s || "null") || d; } catch (e) { return d; } };
  let N = notes; if (!N) { try { const A = typeof window !== "undefined" && window.AttuneNative; N = A && A.payQueue ? JSON.parse(A.payQueue() || "[]") : []; } catch (e) { N = []; } }
  const ledger = J(raw[1], null), o = loadOverpay(store);
  let R = null; try { R = overpayCheck({ ledger, notes: N, emails: o.emails || [], radar: J(raw[4], null), done: o.done || [], now }); } catch (e) { R = null; }
  const v = subsList({ life: J(raw[0], { items: [] }), R, ledger, cancelled: J(raw[3], {}), now });
  memo = { at: now, key, v };
  return v;
}
