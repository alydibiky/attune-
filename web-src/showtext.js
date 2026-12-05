import { tr } from "./i18n.js";
/* v10.9.21 R8A (Ali's pick, 5 Dec 2026): a note the person typed in lowercase ("rent December") is SHOWN with a capital first letter
   ("Rent December") so it sits well next to "Uber" and "Talabat". What is saved never changes. Names like "iPhone" / "eBay" (a capital
   right after the first letter) and scripts without capitals (Arabic, Chinese…) are left as they are. */
export const capFirst = (t) => { const s = String(t == null ? "" : t); const a = s.charAt(0), b = s.charAt(1);
  if (!a || a === a.toUpperCase() || a.toLowerCase() !== a) return s;   // already capital, or no capitals in this script
  if (b && b !== b.toLowerCase()) return s;                               // iPhone, eBay
  return a.toLocaleUpperCase() + s.slice(1); };
/* v10.9.21 R1A (Ali's pick): ONE name for the place where the AI is downloaded and switched — the Settings row's own name —
   "AI on this phone" on a phone, "AI on this computer" on a computer (never "Engine" in one place and another name in the next). */
export const onComputer = () => { try { const N = typeof window !== "undefined" && window.AttuneNative; if (N) return !!N.desktop;
  return typeof matchMedia === "function" ? !matchMedia("(pointer: coarse)").matches : true; } catch (e) { return false; } };
export const aiName = () => (onComputer() ? tr("AI on this computer") : tr("AI on this phone"));
