/* v10.9.21 R7A (Ali's pick, 5 Dec 2026): the ONE place that writes a currency next to an amount for a person to read.
   In Arabic (Egyptian and Fusha) the number comes first and the currency is the Arabic short form: "600 ج.م", "45 ر.س" —
   never "EGP 600" (Latin letters first). Other languages keep the code after the number ("600 EGP"); $ € £ keep their sign. */
import { getLang } from "./i18n.js";
const AR = { EGP: "ج.م", SAR: "ر.س", AED: "د.إ", KWD: "د.ك", QAR: "ر.ق", BHD: "د.ب", OMR: "ر.ع", JOD: "د.أ", LBP: "ل.ل", MAD: "د.م", DZD: "د.ج", TND: "د.ت", IQD: "د.ع", LYD: "د.ل", SDG: "ج.س", SYP: "ل.س", YER: "ر.ي" };
export const arabicUI = (lang = getLang()) => lang === "ar" || lang === "arb";
/** "EGP" → "ج.م" in Arabic, else as it is. */
export const curLabel = (c, lang = getLang()) => { const k = String(c || "").trim().toUpperCase(); return (arabicUI(lang) && AR[k]) || String(c || "").trim(); };
/** An amount already written as text + its currency: number first, then the currency ("600 ج.م" / "600 EGP"). */
// In Arabic the pair is wrapped in a right-to-left isolate (invisible), so it reads "600 ج.م" even inside a left-to-right number box.
export const withCur = (numText, c, lang = getLang()) => { const l = curLabel(c, lang); if (!l) return String(numText);
  return arabicUI(lang) && l !== String(c || "").trim() ? "\u2067" + numText + " " + l + "\u2069" : numText + " " + l; };
