/* ---- v10.9.13 REPAIR D3A (Ali OK'd 28 Nov): the two buttons under "Nothing about X in Money yet." — one place, used by Chat, the Home
   box and every answer card:
     + Add a payment → Money opens with its Add box, the word filled in ("dentist")
     Search Mind     → Mind opens with its search box filled in
   Each works whether the page is already open (an event) or not yet (a key the page reads when it opens). */
export const ADD_KEY = "attune:money:add", FIND_KEY = "attune:mind:find";
const fire = (name, detail) => { try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch (e) {} };
export function goAddPayment(x) {
  try { localStorage.setItem(ADD_KEY, String(x || "")); } catch (e) {}
  fire("attune-open", { mode: "money" });
  setTimeout(() => fire("attune-money-add", { type: "expense", note: String(x || ""), fromKey: ADD_KEY }), 350);
}
export function goSearchMind(x) {
  try { localStorage.setItem(FIND_KEY, String(x || "")); } catch (e) {}
  fire("attune-open", { mode: "memory" });
  setTimeout(() => fire("attune-mind-find", { q: String(x || "") }), 350);
}
/** A card's action code ("addpay:dentist" / "mindfind:dentist") → done (true) or not one of these (false). */
export function runNothingAct(act) {
  const a = String(act || "");
  if (a.startsWith("addpay:")) { goAddPayment(a.slice(7)); return true; }
  if (a.startsWith("mindfind:")) { goSearchMind(a.slice(9)); return true; }
  return false;
}
/** Read once by a page that has just opened (the key is removed). */
export function takeKey(k) { try { const v = localStorage.getItem(k); if (v != null) localStorage.removeItem(k); return v; } catch (e) { return null; } }
