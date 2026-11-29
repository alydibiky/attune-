// v6.24 — Attune on a computer (or any screen 1024 px and wider), laid out like Claude and ChatGPT
// (Ali, 12 Oct 2026: "I want it like Claude and ChatGPT"): a sidebar on the start side with
// New chat, search, the main places, every tool, and the recent chats; the open chat or tool
// fills the rest, and the chat reads in a centred column. Phones keep the bottom bar.
import * as FT from "./features.js";   // v10.1 F1
import React, { useState, useEffect, useMemo } from "react";
import { Plus, Search, PanelLeft, ChevronDown, Cpu, User, Crown, ShieldCheck, LayoutGrid, PenLine, Trash2, Lock, HelpCircle, Bot, Folder, Sparkles, Brain } from "lucide-react";
import { loadAssistants, loadProjects } from "./spaces.js";   // v7.4 Workspaces in the sidebar
import { tr } from "./i18n.js";
import { useBackDepth } from "./backstack.js";
import { SetupSideStrip } from "./setup-ui.jsx";   // v9.9.39 SB-4

export const SIDE_W = 268, RAIL_W = 72;
// v10.7 (Ali OK'd OK-FO: "an unfolded foldable like the computer — as long as it looks good, nothing is cut, it is clear"): the computer's
// layout from 640 px (an open foldable, a tablet); below 900 px the side menu is a strip of icons (RAIL_W) so the list and the details
// keep their room — ☰ opens the whole menu over the page.
const WIDE_Q = "(min-width: 640px)", RAIL_Q = "(max-width: 899px)";
const OPEN_KEY = "attune:side:open";

/** true on a computer-sized screen; follows the window as it is resized */
export function useDesktopWide() {
  const mq = typeof window !== "undefined" && window.matchMedia ? window.matchMedia(WIDE_Q) : null;
  const [w, setW] = useState(() => !!(mq && mq.matches));
  useEffect(() => {
    if (!mq) return;
    const f = () => setW(mq.matches); f();
    mq.addEventListener ? mq.addEventListener("change", f) : mq.addListener(f);
    return () => (mq.removeEventListener ? mq.removeEventListener("change", f) : mq.removeListener(f));
  }, []);
  return w;
}

/** true on a screen 640–899 px wide (an open foldable): the side menu is a strip of icons */
export function useRail() {
  const mq = typeof window !== "undefined" && window.matchMedia ? window.matchMedia(RAIL_Q) : null;
  const [r, setR] = useState(() => !!(mq && mq.matches));
  useEffect(() => { if (!mq) return; const f = () => setR(mq.matches); f(); mq.addEventListener ? mq.addEventListener("change", f) : mq.addListener(f);
    return () => (mq.removeEventListener ? mq.removeEventListener("change", f) : mq.removeListener(f)); }, []);
  return r;
}
/** The sidebar open/closed (remembered); sets the page's --side / --nav-h so fixed panels make room. rail = icons only (an open
 *  foldable); expanded = the whole menu over the page for a moment. */
export function useSide(wide) {
  const [open, setOpenRaw] = useState(() => { try { return localStorage.getItem(OPEN_KEY) !== "0"; } catch (e) { return true; } });
  const setOpen = (v) => { setOpenRaw(v); try { localStorage.setItem(OPEN_KEY, v ? "1" : "0"); } catch (e) {} };
  const railMq = useRail(), rail = wide && railMq, [expanded, setExpanded] = useState(false);
  const shown = wide && (open || rail);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("att-wide", !!wide); root.classList.toggle("att-rail", !!rail);
    root.style.setProperty("--side", shown ? (rail ? RAIL_W : SIDE_W) + "px" : "0px");
    root.style.setProperty("--nav-h", wide ? "0px" : "58px");
  }, [wide, shown, rail]);
  useEffect(() => { if (!rail) setExpanded(false); }, [rail]);
  return { shown, open, setOpen, rail, expanded, setExpanded };
}
/** v10.7 OK-FO: the side menu as a strip of icons (an open foldable). */
export function SideRail({ mode, places = [], activePlace = null, navTo, onNewChat, onExpand }) {
  const on = (id) => (activePlace || mode) === id;
  const btn = (key, label, Icon, go, act = false, testid = "") => <button key={key} onClick={go} title={tr(label)} aria-label={tr(label)} data-testid={testid || "rail-" + key}
    className={"w-12 h-12 shrink-0 grid place-items-center rounded-[14px] transition-colors duration-150 " + (act ? "bg-[var(--c-soft)] text-[var(--c-acc)]" : "text-[var(--c-mut)] hover:bg-[var(--c-surf-2)]")}><Icon size={20} /></button>;
  return <aside className="calm fixed top-0 bottom-0 start-0 z-[56] flex flex-col items-center gap-1 py-3 bg-[var(--c-surf)]! text-[var(--c-ink)] border-e border-[var(--c-ln)]" style={{ width: RAIL_W }} data-testid="side-rail">
    {btn("menu", "Menu", PanelLeft, onExpand, false, "rail-menu")}
    {btn("new", "New chat", Plus, onNewChat)}
    {btn("search", "Find a feature or a chat", Search, onExpand)}
    <div className="w-8 h-px bg-[var(--c-ln)] my-1.5" />
    <div className="att-scroll flex-1 min-h-0 overflow-y-auto flex flex-col items-center gap-1 w-full">
      {places.filter(([id]) => id !== "@").map(([id, label, Icon]) => btn(id, label, Icon, () => navTo(id), on(id)))}
      {places.length ? null : btn("projects", "Projects", Folder, () => navTo("projects"), mode === "projects")}   {/* (v10.9.13 D2A: Projects is under "More (early)") */}
    </div>
  </aside>;
}

// ---- v6.25: pinned tools (the ★ on the Tools page) and the tools used lately (the Home page) ----
const PINS_KEY = "attune:side:pins", RECENT_KEY = "attune:tools:recent";
const DEFAULT_PINS = ["convert", "fit", "map"];
const readList = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return Array.isArray(v) ? v : d; } catch (e) { return d; } };
export function usePins() {
  const [pins, setPinsRaw] = useState(() => readList(PINS_KEY, DEFAULT_PINS));
  useEffect(() => { const f = () => setPinsRaw(readList(PINS_KEY, DEFAULT_PINS)); window.addEventListener("attune-pins", f); return () => window.removeEventListener("attune-pins", f); }, []);
  const toggle = (id) => {
    const cur = readList(PINS_KEY, DEFAULT_PINS);
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-12);
    try { localStorage.setItem(PINS_KEY, JSON.stringify(next)); } catch (e) {}
    try { window.dispatchEvent(new Event("attune-pins")); } catch (e) {}
  };
  return [pins, toggle];
}
/** remember a tool was opened (most recent first, 8 kept) */
export function noteToolUsed(id) {
  if (!id || ["chat", "home", "tools"].includes(id)) return;
  const next = [id, ...readList(RECENT_KEY, []).filter((x) => x !== id)].slice(0, 8);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch (e) {}
}
export const recentTools = () => readList(RECENT_KEY, []);

/** Recent chats, as Chat publishes them (falls back to what is stored). */
function useChatList(loadChats) {
  const [st, setSt] = useState(() => ({ list: (loadChats() || []).map(summary), activeId: null }));
  useEffect(() => {
    const f = (e) => setSt({ list: (e.detail.list || []), activeId: e.detail.activeId || null });
    const g = () => setSt((s) => ({ ...s, list: (loadChats() || []).map(summary) }));
    window.addEventListener("attune-chats", f); window.addEventListener("storage", g);
    return () => { window.removeEventListener("attune-chats", f); window.removeEventListener("storage", g); };
  }, []);
  return st;
}
export const summary = (c) => ({ id: c.id, title: c.title || "", updated: c.updated || 0, n: (c.messages || []).length, space: c.projectId ? "📁" : c.assistantId ? "✨" : "" });

function dayGroup(ts) {
  const d = new Date(ts), now = new Date();
  const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? "Previous 7 days" : days < 30 ? "Previous 30 days" : "Older";
}

export function DesktopSide({ mode, canBack, onBack, navTo, places, tools, groups, loadChats, onNewChat, onOpenChat, chatCmd, onClose,
  engineLabel, engineState, airGap, openEngine, openProfile, openUpgrade, openBackup, openSettings, touch = false, width = SIDE_W,
  activePlace = null, showPins = true }) {   // v6.30: activePlace = the sidebar place of the page shown (6 places, no pinned list)
  const { list, activeId } = useChatList(loadChats);
  const depth = useBackDepth();
  const [q, setQ] = useState("");
  const [, setSpacesTick] = useState(0);   // v8.7: re-count assistants / projects when one is added or deleted
  useEffect(() => { const on = () => setSpacesTick((n) => n + 1); window.addEventListener("attune-spaces", on); window.addEventListener("storage", on); return () => { window.removeEventListener("attune-spaces", on); window.removeEventListener("storage", on); }; }, []);
  const [pins] = usePins();
  const pinned = pins.map((id) => tools.find((t) => t[0] === id)).filter(Boolean);
  const [renaming, setRenaming] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);
  const nq = q.trim().toLowerCase();
  const shown = useMemo(() => list.filter((c) => !nq || String(tr(c.title)).toLowerCase().includes(nq)).slice(0, 80), [list, nq]);
  const toolHits = nq ? tools.filter(([id, label, sub]) => (tr(label) + " " + tr(sub) + " " + label).toLowerCase().includes(nq)) : [];
  // v10.1 F1 (Ali picked F1: "Find a feature" in the side menu): every feature by its name or by what it does, with where it lives
  const featHits = nq.length >= 2 ? FT.find(q, tr).filter((x) => x.score >= 0.3).slice(0, 6) : [];
  // v8.6 (persona 2, a normal user: searching "pro", "plan", "language" found nothing): the app's own screens are found too
  const setHits = nq.length >= 2 ? [["pro plan plans billing subscription upgrade price premium trial اشتراك خطة الخطط برو الدفع", "Plans & billing", Crown, openUpgrade],
    ["settings language arabic english theme dark light font country لغة اللغة الإعدادات اعدادات الوضع الداكن البلد", "Settings", LayoutGrid, openSettings],
    ["backup restore export import sync نسخة احتياطية استرجاع", "Backup", ShieldCheck, openBackup],
    ["profile my name my details account بياناتي اسمي الملف", "Profile", User, openProfile]].filter(([k, l]) => (k + " " + tr(l)).toLowerCase().includes(nq)) : [];
  let lastGroup = "";
  const Row = ({ id, label, Icon }) => (
    <button onClick={() => navTo(id)} data-testid={"side-go-" + id}
      className={"w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[14px] font-bold text-start transition-colors duration-150 " + ((activePlace || mode) === id ? "bg-[var(--c-soft)] text-[var(--c-acc)] shadow-sm" : "text-[var(--c-ink)] hover:bg-[var(--c-surf-2)]")}>
      <Icon size={17} className={(activePlace || mode) === id ? "" : "text-[var(--c-mut)]"} /><span className="truncate">{tr(label)}</span>
    </button>);
  return (
    <aside className="calm fixed top-0 bottom-0 start-0 z-[56] flex flex-col bg-[var(--c-surf)]! text-[var(--c-ink)] border-e border-[var(--c-ln)]" style={{ width }} data-testid="side">
      <div className="flex items-center gap-1 px-3 h-16 shrink-0">
        {/* v6.24 (Ali: "there is no back in the app"): a computer has no Back key like a phone — this is it
            (also: the mouse's back button, Alt+←, and Esc for an open panel) */}
        {canBack || depth > 0 ? <button onClick={onBack} className="att-icon-btn border-transparent! bg-transparent! text-[var(--c-ink)]! -ms-2" aria-label={tr("Back")} title={tr("Back") + " (Alt+←)"} data-testid="side-back">
          <span className="text-lg leading-none inline-block rtl:-scale-x-100">←</span></button> : null}
        {/* v6.50: the name goes Home (the sidebar has no Home row — Ali: chats + Money · Business · Health · Shelf) */}
        <button onClick={() => navTo("home")} className="flex-1 min-h-[44px] text-start text-[19px] font-black text-[var(--c-ink)] tracking-tight bg-transparent border-0 p-0" data-testid="side-home" title={tr("Home")}>Attune</button>
        <button onClick={onClose} className="att-icon-btn border-transparent! bg-transparent! text-[var(--c-mut)]!" aria-label={tr("Close sidebar")} title={tr("Close sidebar")} data-testid="side-close"><PanelLeft size={18} /></button>
      </div>
      <div className="px-2.5 space-y-2 shrink-0">
        <button onClick={onNewChat} data-testid="side-new" className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[14px] font-extrabold text-[var(--c-ink)] border border-[var(--c-ln)] bg-[var(--c-bg)] hover:border-[var(--c-acc)] transition-colors duration-150">
          <span className="w-7 h-7 rounded-full bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] flex items-center justify-center"><Plus size={16} /></span>{tr("New chat")}</button>
        <div className="flex items-center gap-2 bg-[var(--c-bg)] border border-[var(--c-ln)] rounded-[12px] px-3 focus-within:border-[var(--c-acc)] transition-colors duration-150">
          <Search size={15} className="text-[var(--c-mut)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Find a feature or a chat")} dir="auto" data-testid="side-search"
            className="flex-1 min-w-0 min-h-[44px] bg-transparent py-2 text-[13.5px] font-semibold text-[var(--c-ink)] placeholder:text-[var(--c-mut)] placeholder:font-normal focus:outline-none" />
        </div>
      </div>
      <div className="att-scroll flex-1 overflow-y-auto px-2.5 pt-2 pb-3">
        {featHits.length ? <div className="mb-2" data-testid="side-feature-hits">
          <p className="px-3 pt-1 pb-1 text-[11.5px] font-black uppercase tracking-[0.08em] text-[var(--c-acc)] m-0">{tr("Features")}</p>
          {featHits.map(({ f }) => <button key={f.id} onClick={() => { FT.openFeature(f, navTo); setQ(""); }} data-testid="side-feature" data-id={f.id}
            className="w-full min-h-[48px] flex flex-col justify-center px-3 py-1.5 rounded-[12px] text-start text-[var(--c-ink)] hover:bg-[var(--c-surf-2)]">
            <span className="text-[14px] font-bold truncate w-full" dir="auto">{tr(f.name)}</span>
            <span className="text-[11.5px] text-[var(--c-mut)] truncate w-full" dir="auto">{FT.placeLine(f, tr)}</span></button>)}</div>
          : toolHits.length ? (
          <div className="mb-2" data-testid="side-tool-hits">{toolHits.slice(0, 8).map(([id, label, , Icon]) => <Row key={id} id={id} label={label} Icon={Icon} />)}</div>) : null}
        {setHits.filter((x) => x[3]).length ? <div className="mb-2" data-testid="side-set-hits">{setHits.filter((x) => x[3]).map(([, label, Icon, go]) => <button key={label} onClick={go} data-testid={"side-set-" + label.split(" ")[0].toLowerCase()}
          className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[14px] font-bold text-start text-[var(--c-ink)] hover:bg-[var(--c-surf-2)]"><Icon size={17} className="text-[var(--c-mut)]" /><span className="truncate">{tr(label)}</span></button>)}</div> : null}
        {!nq ? (<>
          <SetupSideStrip go={() => navTo("setup")} />
          {places.map(([id, label, Icon]) => id === "@"
            ? <p key={"@" + label} className="px-3 pt-3.5 pb-1 text-[12px] font-black uppercase tracking-[0.08em] text-[var(--c-acc)] m-0" data-testid="side-group">{tr(label)}</p>
            : <Row key={id} id={id} label={label} Icon={Icon} />)}
          {/* v7.4 (Gemini's Area 3): Workspaces — your assistants and projects, one tap away, with how many */}
          {/* (v10.9.13 D2A: Projects is under "More (early)" — the Workspaces heading only in the old layout) */}
          {showPins ? <p className="px-3 pt-4 pb-1.5 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[var(--c-mut)] m-0">{tr("Workspaces")}</p> : null}
          {(showPins ? [["projects", "Projects", Folder, (() => { try { return loadProjects().length; } catch (e) { return 0; } })()]] : []).map(([id, label, Icon, n]) => (
            <button key={id} onClick={() => navTo(id)} data-testid={"side-ws-" + id}
              className={"w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[14px] font-bold text-start transition-colors duration-150 " + (mode === id ? "bg-[var(--c-soft)] text-[var(--c-acc)] shadow-sm" : "text-[var(--c-ink)] hover:bg-[var(--c-surf-2)]")}>
              <Icon size={17} className={mode === id ? "" : "text-[var(--c-mut)]"} /><span className="flex-1 truncate">{tr(label)}</span>
              {n ? <span className={"text-[11px] font-extrabold tabular-nums px-2 py-0.5 rounded-full " + (mode === id ? "bg-black/15" : "bg-[var(--c-surf-2)] text-[var(--c-mut)]")}>{n}</span> : null}</button>))}
          {/* v6.25 (Ali picked A + C): the tools you pin from the Tools page (★), not a list of all 33 */}
          {showPins && pinned.length ? <p className="px-3 pt-4 pb-1.5 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[var(--c-mut)] m-0">{tr("Pinned")}</p> : null}
          <div data-testid="side-pins">{(showPins ? pinned : []).map(([id, label, , Icon]) => <Row key={id} id={id} label={label} Icon={Icon} />)}</div>
        </>) : null}
        <div className="mt-3" data-testid="side-chats">
          {shown.length === 0 ? <p className="px-3 py-2 text-[12.5px] text-[var(--c-mut)] m-0">{nq ? tr("No chats match.") : tr("No chats yet.")}</p> : shown.map((c) => {
            const g = dayGroup(c.updated); const head = g !== lastGroup ? (lastGroup = g) : null;
            const on = mode === "chat" && c.id === activeId;
            return (
              <div key={c.id}>
                {head ? <p className="px-3 pt-4 pb-1.5 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[var(--c-mut)] m-0">{tr(head)}</p> : null}
                <div className={"group flex items-center rounded-[12px] transition-colors duration-150 " + (on ? "bg-[var(--c-soft)]" : "hover:bg-[var(--c-surf-2)]")} data-testid="side-chat">
                  {renaming === c.id ? (
                    <input autoFocus defaultValue={tr(c.title)} dir="auto" data-testid="side-rename"
                      onBlur={(e) => { const v = e.target.value.trim(); if (v) chatCmd({ op: "rename", id: c.id, title: v }); setRenaming(null); }}
                      onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); if (e.key === "Escape") setRenaming(null); }}
                      className="flex-1 min-w-0 min-h-[44px] bg-[var(--c-bg)] border border-[var(--c-acc)] rounded-[12px] px-3 py-1.5 text-[13.5px] font-semibold text-[var(--c-ink)] focus:outline-none" />
                  ) : confirmDel === c.id ? (
                    <div className="flex-1 flex items-center gap-1 px-2 py-1">
                      <span className="flex-1 text-[12.5px] font-bold text-[var(--c-neg)] truncate">{tr("Delete this chat?")}</span>
                      <button onClick={() => { chatCmd({ op: "delete", id: c.id }); setConfirmDel(null); }} data-testid="side-del-yes" className="min-h-[36px] px-3 rounded-[12px] bg-[var(--c-neg)] text-[var(--c-on-acc)] text-[12px] font-extrabold">{tr("Delete")}</button>
                      <button onClick={() => setConfirmDel(null)} className="min-h-[36px] px-3 rounded-[12px] border border-[var(--c-ln)] text-[var(--c-ink)] text-[12px] font-bold">{tr("Cancel")}</button>
                    </div>
                  ) : (<>
                    <button onClick={() => onOpenChat(c.id)} data-testid="side-open-chat" className="flex-1 min-w-0 min-h-[40px] text-start px-3 py-2 text-[13.5px] font-semibold text-[var(--c-ink)] truncate" dir="auto" title={tr(c.title)}>
                      {c.space ? <span className="me-1">{c.space}</span> : null}{tr(c.title) || tr("New chat")}</button>
                    <span className={(touch ? "flex" : "hidden group-hover:flex group-focus-within:flex") + " items-center pe-1"}>
                      <button onClick={() => setRenaming(c.id)} className="p-2 rounded-[12px] text-[var(--c-mut)] hover:text-[var(--c-ink)]" title={tr("Rename")} aria-label={tr("Rename")}><PenLine size={13} /></button>
                      <button onClick={() => setConfirmDel(c.id)} className="p-2 rounded-[12px] text-[var(--c-mut)] hover:text-[var(--c-neg)]" title={tr("Delete")} aria-label={tr("Delete")} data-testid="side-del"><Trash2 size={13} /></button>
                    </span>
                  </>)}
                </div>
              </div>);
          })}
        </div>
      </div>
      <div className="shrink-0 border-t border-[var(--c-ln)] p-2.5 space-y-1">
        {/* v6.50 (Ali picked A): How to use and Privacy open from the Home box ("/guide", "/privacy") and from Settings.
            v9.5 (Ali, 5 Nov: "where is how to use the app"): How to use is back in plain sight, above the engine */}
        {/* v9.9.39 SB-4 (Ali picked it): "What Attune knows" moved to the bottom bar; "Set up your life" is a strip at the top until done */}
        <button onClick={() => navTo("guide")} data-testid="side-guide" className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] font-bold text-[var(--c-ink)] hover:bg-[var(--c-surf-2)] transition-colors duration-150">
          <HelpCircle size={16} className="text-[var(--c-acc)]" /><span className="flex-1 text-start truncate">{tr("How to use Attune")}</span></button>
        <button onClick={openEngine} data-testid="side-engine" className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] font-bold text-[var(--c-ink)] hover:bg-[var(--c-surf-2)] transition-colors duration-150">
          <Cpu size={16} className={engineState === "ready" ? "text-[var(--c-acc)]" : engineState === "starting" ? "text-[var(--c-warn)]" : "text-[var(--c-mut)]"} />
          <span className="flex-1 text-start truncate">{engineLabel}</span>{airGap ? <Lock size={13} className="text-[var(--c-acc)]" /> : null}</button>
        <div className="grid grid-cols-3 gap-1">
          {/* v6.50 (Ali picked A — Settings at the bottom): Backup stays one tap away (your data); Profile and Plan open from the box
              v9.9.39 SB-4: what Attune knows sits with your data, next to Backup */}
          {[[() => navTo("brain"), Brain, "Knows", "side-brain"], [openBackup, ShieldCheck, "Backup", "side-backup"], [openSettings, LayoutGrid, "Settings", "side-settings"]].map(([f, Ic, label, tid]) => (
            <button key={tid} onClick={f} data-testid={tid} title={tr(label)} aria-label={tr(label)}
              className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-[12px] text-[11px] font-bold text-[var(--c-mut)] hover:bg-[var(--c-surf-2)] hover:text-[var(--c-ink)] transition-colors duration-150">
              <Ic size={16} />{tr(label)}</button>))}
        </div>
      </div>
    </aside>);
}
