// fastfmt.js — 4 Dec 2026 (Ali: "I want the app much faster in every page").
// Every date and number on a page is written with toLocaleDateString / toLocaleTimeString / toLocaleString (305 places). Each call
// with a language or options builds a brand-new formatter (Intl.DateTimeFormat / Intl.NumberFormat) and throws it away — on a phone,
// People & plans spent ~0.33 s of its 1 s open just building formatters, one per row. This file keeps each formatter the first time it
// is built (same language + same options → the same formatter) so a page builds each one once. The words written are EXACTLY the same:
// the date / time defaults the browser adds are added here by the same rule (ECMA-402 ToDateTimeOptions), and anything unusual
// (dateStyle / timeStyle, options that are not a plain object, a language that is not text) goes to the browser's own function,
// unchanged. tests/unit/v10917fastfmt.test.mjs compares both on thousands of dates, languages and options.
// It is imported FIRST by build/entry.jsx, so it is in place before any page draws.

const MAX = 500;   // (a few dozen in real use; a safety net — the cache is emptied if something keeps making new ones)
const cache = new Map();
const DATE = ["weekday", "year", "month", "day"], TIME = ["dayPeriod", "hour", "minute", "second", "fractionalSecondDigits"];

/** The cache key for a language argument, or null when it is something unusual (then the browser's own function answers). */
function locKey(l) {
  if (l === undefined) return "";
  if (typeof l === "string") return l;
  if (Array.isArray(l) && l.every((x) => typeof x === "string")) return l.join(",");
  return null;
}
function plain(o) {
  if (o === undefined) return true;
  if (!o || typeof o !== "object") return false;
  const pr = Object.getPrototypeOf(o);
  return pr === Object.prototype || pr === null;
}
function keep(key, make) {
  let f = cache.get(key);
  if (!f) { if (cache.size >= MAX) cache.clear(); f = make(); cache.set(key, f); }
  return f;
}
/** The options the browser itself would use (ECMA-402 ToDateTimeOptions): when none of the `required` parts is asked for, add the
 *  `defaults` as "numeric". null = leave it to the browser (dateStyle / timeStyle). */
function withDefaults(o, required, defaults) {
  o = o || {};
  if (o.dateStyle !== undefined || o.timeStyle !== undefined) return null;
  let need = true;
  if (required !== "time") for (const k of DATE) if (o[k] !== undefined) need = false;
  if (required !== "date") for (const k of TIME) if (o[k] !== undefined) need = false;
  if (!need) return o;
  const x = { ...o };
  if (defaults !== "time") { x.year = "numeric"; x.month = "numeric"; x.day = "numeric"; }
  if (defaults !== "date") { x.hour = "numeric"; x.minute = "numeric"; x.second = "numeric"; }
  return x;
}

export function install(g = globalThis) {
  const D = g.Date && g.Date.prototype, N = g.Number && g.Number.prototype, I = g.Intl;
  if (!D || !N || !I || D.toLocaleDateString.__fast) return false;
  const dateWay = (name, required, defaults) => {
    const orig = D[name];
    const fast = function (locales, options) {
      const t = D.getTime.call(this);   // (not a date → the same TypeError the browser gives)
      const lk = locKey(locales);
      if (lk === null || !plain(options)) return orig.call(this, locales, options);
      if (t !== t) return orig.call(this, locales, options);   // ("Invalid Date", exactly as the browser writes it)
      let key;
      try { key = name + "|" + lk + "|" + (options === undefined ? "" : JSON.stringify(options)); } catch (e) { return orig.call(this, locales, options); }
      let f = cache.get(key);
      if (!f) {
        const o = withDefaults(options, required, defaults);
        if (!o) return orig.call(this, locales, options);
        f = keep(key, () => new I.DateTimeFormat(locales, o));   // (a wrong language / option throws the same RangeError as before)
      }
      return f.format(t);
    };
    fast.__fast = true;
    try { Object.defineProperty(D, name, { value: fast, writable: true, configurable: true, enumerable: false }); } catch (e) {}
  };
  dateWay("toLocaleDateString", "date", "date");
  dateWay("toLocaleTimeString", "time", "time");
  dateWay("toLocaleString", "any", "all");
  const nOrig = N.toLocaleString;
  const nFast = function (locales, options) {
    const v = N.valueOf.call(this);   // (not a number → the same TypeError)
    const lk = locKey(locales);
    if (lk === null || !plain(options)) return nOrig.call(this, locales, options);
    let key;
    try { key = "n|" + lk + "|" + (options === undefined ? "" : JSON.stringify(options)); } catch (e) { return nOrig.call(this, locales, options); }
    return keep(key, () => new I.NumberFormat(locales, options)).format(v);
  };
  nFast.__fast = true;
  try { Object.defineProperty(N, "toLocaleString", { value: nFast, writable: true, configurable: true, enumerable: false }); } catch (e) {}
  // (a formatter remembers the time zone it was made in — after travel, or a change in the phone's settings, start again when Attune
  // comes back to the screen)
  try { if (g.document && g.document.addEventListener) g.document.addEventListener("visibilitychange", () => { if (!g.document.hidden) cache.clear(); }); } catch (e) {}
  return true;
}
export const _cache = cache;

install();
