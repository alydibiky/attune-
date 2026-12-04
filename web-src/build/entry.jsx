import React from "react";
import "../fastfmt.js";   // (4 Dec: date / number formatters built once and kept — first, before any page draws)
import { createRoot } from "react-dom/client";
import App from "../attune.jsx";
import { preloadPages } from "../lazy.jsx";
import { QuickBox, quickParams } from "../quickbox-ui.jsx";
import { loadTheme, applyTheme, rememberPageColour } from "../spaces.js";

// v6.28 (Ali: "sometimes the app crashes"): every page already has its own guard (guard.jsx); this one catches what is OUTSIDE a
// page — a window, a sheet, the sidebar — so an error there shows a way back instead of a blank app. Errors (also those in
// timers and promises, which never reach React) are written to the Engine log and kept for the next start.
function note(where, err) {
  const msg = String((err && (err.stack || err.message)) || err || "").slice(0, 600);
  try { localStorage.setItem("attune:lastcrash", JSON.stringify({ at: Date.now(), where, msg })); } catch (e) {}
  try { if (window.AttuneNative && window.AttuneNative.logLine) window.AttuneNative.logLine("Page error (" + where + "): " + msg.split("\n")[0]); } catch (e) {}
}
window.addEventListener("error", (e) => note("script", e.error || e.message));
window.addEventListener("unhandledrejection", (e) => { note("promise", e.reason); try { window.dispatchEvent(new CustomEvent("attune-error", { detail: { msg: String((e.reason && e.reason.message) || e.reason || "") } })); } catch (x) {} });

class RootGuard extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) { note("app", err); }
  render() {
    if (!this.state.err) return this.props.children;
    const ar = document.documentElement.lang === "ar" || document.documentElement.dir === "rtl";
    return React.createElement("div", { style: { minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#0f1514", color: "#e6eeec", fontFamily: "system-ui, sans-serif" }, "data-testid": "app-error", dir: ar ? "rtl" : "ltr" },
      React.createElement("div", { style: { maxWidth: 420, textAlign: "center" } },
        React.createElement("p", { style: { fontSize: 18, fontWeight: 600, margin: "0 0 8px" } }, ar ? "حدث خطأ في Attune" : "Attune ran into a problem"),
        React.createElement("p", { style: { fontSize: 13.5, color: "#95a7a3", margin: "0 0 16px" } }, ar ? "بياناتك محفوظة. افتح Attune من جديد — وسُجّل الخطأ في سجل المحرك." : "Your data is safe. Reopen Attune — the error is saved in the Engine log."),
        React.createElement("button", { onClick: () => { try { location.reload(); } catch (e) {} }, style: { padding: "10px 18px", borderRadius: 12, border: 0, background: "#3cc3ac", color: "#08221d", fontWeight: 700 } }, ar ? "افتح Attune من جديد" : "Reopen Attune")));
  }
}

// v10.9.16 — a calm opening (Ali: "the app opening is still glitchy"). Before: the loading screen was removed BEFORE React had
// drawn anything (an empty frame), and the theme went on AFTER the first draw (navy, then the theme's colour). Now the theme is
// put on first, the loading screen (shell.html) stays over the app until its first screen is on the glass and then fades out;
// the app's colour is remembered for the next opening and handed to Android (which keeps the page hidden until then).
function ready() {
  const r = document.documentElement;
  r.style.removeProperty("background-color"); r.classList.add("att-ready");
  const bg = rememberPageColour();
  try { if (window.AttuneNative && window.AttuneNative.pageReady) window.AttuneNative.pageReady(bg || ""); } catch (e) {}
  const boot = document.getElementById("boot");
  if (boot) { boot.classList.add("gone"); setTimeout(() => boot.remove(), 300); }
}
function FirstPaint({ children }) {
  // after React's first commit, two frames: the first screen is really painted under the loading screen
  React.useEffect(() => { requestAnimationFrame(() => requestAnimationFrame(ready)); }, []);
  return children;
}

const root = document.getElementById("root");
// v10.5: the small box over the home screen (QuickBoxActivity: ?quick=…) draws only the box — the app itself is not started
const quick = quickParams();
if (quick) { document.getElementById("boot").remove(); createRoot(root).render(React.createElement(RootGuard, null, React.createElement(QuickBox, quick))); }
else {
  try { applyTheme(loadTheme()); } catch (e) {}
  createRoot(root).render(React.createElement(RootGuard, null, React.createElement(FirstPaint, null, React.createElement(App))));
  // never stay covered if the first screen can't draw (RootGuard then shows its own page under it)
  setTimeout(() => { if (!document.documentElement.classList.contains("att-ready")) ready(); }, 6000);
  preloadPages();
}   // v10.2: the rarely used pages, fetched quietly after the first screen (lazy.jsx)
