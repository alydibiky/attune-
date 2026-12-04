/* ---- v10.9.19 (Ali, 4 Dec: "review wordings … that the user sees"): the ONE place that shows a date or a lateness to a person.
   Pages had "next 2026-12-03", "due since 2026-11-05", "Paid every month since 2026-09", "03/12/2026" and "1 days late" — the
   computer's way of writing a date. Now: "3 Dec" (this year), "3 Dec 2027" (another year), "Sep 2026" (a month), "1 day late",
   in the person's language (the phone's date names for it). Data keeps ISO dates; only what is SHOWN goes through here.
   Tests: tests/unit/v10919user.test.mjs. */
import { tr, dateLocale } from "./i18n.js";

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/, ISO_MONTH = /^(\d{4})-(\d{2})$/;
/** "2026-12-03" → "3 Dec" (this year) / "3 Dec 2027" (any other year). Anything that is not a date comes back as it was. */
export function showDay(iso, now = new Date()) {
  const m = ISO_DAY.exec(String(iso || "")); if (!m) return iso == null ? "" : String(iso);
  try { const d = new Date(+m[1], +m[2] - 1, +m[3], 12);
    const o = { day: "numeric", month: "short" }; if (+m[1] !== now.getFullYear()) o.year = "numeric";
    return d.toLocaleDateString(dateLocale() || "en-GB", o); } catch (e) { return String(iso); }
}
/** "2026-09" → "Sep 2026". */
export function showMonth(ym) {
  const m = ISO_MONTH.exec(String(ym || "")); if (!m) return ISO_DAY.test(String(ym || "")) ? showDay(ym) : String(ym || "");
  try { return new Date(+m[1], +m[2] - 1, 15).toLocaleDateString(dateLocale() || "en-GB", { month: "short", year: "numeric" }); } catch (e) { return String(ym); }
}
/** 1 → "1 day late", 4 → "4 days late". */
export const daysLate = (n) => (Math.abs(n) === 1 ? tr("1 day late") : tr("{n} days late", { n: Math.abs(n) }));
/** Every ISO date inside a sentence made by code → shown the person's way (for lines built before they reach the screen). */
export const showDates = (s) => String(s == null ? "" : s).replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => showDay(d)).replace(/\b(\d{4}-\d{2})\b(?!-)/g, (d) => showMonth(d));
