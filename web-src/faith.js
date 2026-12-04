/* ---- v10.9.19 (Ali, 4 Dec 2026: "I also want it customized for each country — a good example: zakat should be closed in non-majority-
   Muslim countries unless opened in Settings"). The ONE place that decides whether a faith feature is shown. Each feature follows the
   person's country by default (country.js myCountry: the country they chose, else the phone's guess), and their own switch in
   Settings always wins — on or off, in any country.
     zakat — Money's Zakāt tab and card: on by default where most people are Muslim, off elsewhere (a Muslim in Germany turns it on).
   Muslim-majority, among Attune's 30 countries: Egypt, the six Gulf states, Jordan, Lebanon, Türkiye, Malaysia, Pakistan, Indonesia,
   Morocco, Algeria, Tunisia. Nigeria is about half Muslim (no clear majority either way) — on there, so no one has to look for it.
   Tests: tests/unit/v10919faith.test.mjs. */
import { myCountry } from "./country.js";

// (the whole world's Muslim-majority countries — the same list Fit & Food uses for halal meals; Attune's own 30 are a part of it)
export const MUSLIM_MAJORITY = new Set(["eg", "sa", "ae", "qa", "kw", "bh", "om", "jo", "lb", "tr", "my", "pk", "id", "ma", "dz", "tn", "ng",
  "ps", "iq", "sy", "ye", "ly", "sd", "bd", "ir", "af", "mr", "so", "sn", "ml", "ne", "az", "uz", "kz", "tj", "kg", "tm"]);
const KEY = { zakat: "attune:faith:zakat" };
const store0 = () => (typeof localStorage !== "undefined" ? localStorage : null);
/** What the country says, before the person's own choice. */
export const faithDefault = (feature, cc = myCountry()) => (feature === "zakat" ? MUSLIM_MAJORITY.has(String(cc || "").toLowerCase()) : false);
/** Is this faith feature shown? The person's switch first ("1" / "0"), else the country's default. */
export function faithOn(feature, store = store0(), cc) {
  try { const v = store && store.getItem(KEY[feature]); if (v === "1") return true; if (v === "0") return false; } catch (e) {}
  return faithDefault(feature, cc === undefined ? myCountry(store) : cc);
}
export function setFaith(feature, on, store = store0()) {
  try { store && store.setItem(KEY[feature], on ? "1" : "0"); } catch (e) {}
  try { typeof window !== "undefined" && window.dispatchEvent(new CustomEvent("attune-faith", { detail: { feature, on } })); } catch (e) {}
}
