/* ---- v9.3 "Your day" settings (Ali, 5 Nov 2026: D1 A "but I want the prayers not to be automatic — people open it in the settings first
   if they want it, as again this is a global app"; A2 A "make it choosable in the settings"; D5 A simple mode).
   Everything here is OFF until the person turns it on, except reading notifications for the day (on once Android's Notification access
   is allowed — the person already said yes to that, with the disclosure first; each app can be left out).                           */
import { faithDefault } from "./faith.js";
import { myCountry } from "./country.js";
export const DAYSET_KEY = "attune:dayset:v1";
export const DAYSET_DEFAULTS = { prayers: false, ramadan: false, notes: true, offApps: [], simple: false, evening: 20, widgetMoney: false, own: [] };
const FAITH_KEYS = ["prayers", "ramadan"];   // `own` = the faith switches the person touched themselves (those never follow the country)

// v10.9.19 C2A (Ali, 4 Dec 2026: "for Muslim majority countries it is opened automatically and for non majority countries closed"):
// prayer times and Ramadan mode the person never switched follow their country (faith.js); a switch they touched stays theirs.
export function loadDayset(s = typeof localStorage !== "undefined" ? localStorage : null) {
  let v = null; try { v = JSON.parse((s && s.getItem(DAYSET_KEY)) || "null"); } catch (e) {}
  const c = v && typeof v === "object" ? cleanDayset(v) : { ...DAYSET_DEFAULTS };
  // their own switch wins; an older file's "on" stays on; anything else follows the country
  for (const k of FAITH_KEYS) if (!c.own.includes(k) && !(v && v[k] === true)) { try { c[k] = faithDefault(k, myCountry(s)); } catch (e) {} }
  return c;
}
/** Only known keys, only sane values (a restored backup or a synced file can't put anything else here). */
export function cleanDayset(v = {}) {
  const o = { ...DAYSET_DEFAULTS };
  for (const k of ["prayers", "ramadan", "notes", "simple", "widgetMoney"]) if (typeof v[k] === "boolean") o[k] = v[k];
  if (Array.isArray(v.offApps)) o.offApps = v.offApps.filter((x) => typeof x === "string" && x.length < 120).slice(0, 200);
  if (Number.isInteger(+v.evening) && +v.evening >= 16 && +v.evening <= 23) o.evening = +v.evening;
  o.own = Array.isArray(v.own) ? FAITH_KEYS.filter((k) => v.own.includes(k)) : [];
  return o;
}
export function saveDayset(v, s = typeof localStorage !== "undefined" ? localStorage : null, touched = []) {
  const c = cleanDayset({ ...v, own: [...((v && v.own) || []), ...touched] });
  try { s && s.setItem(DAYSET_KEY, JSON.stringify(c)); } catch (e) {}
  try { typeof window !== "undefined" && window.dispatchEvent(new CustomEvent("attune-dayset", { detail: c })); } catch (e) {}
  return c;
}
