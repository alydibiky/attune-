// v6.25 — the computer's own pages (Ali picked "A + C"): Home (ask box, your day, your tools) and Tools (every tool on one
// full-width page; ★ pins a tool to the sidebar). Phones keep Chat as home and the More sheet.
import { enterSends } from "./keys.js";
import { route as cmdRoute } from "./cmdrun.js";   // REPAIR P2: one router with the phone's box
import * as K from "./commands.js";
import * as PWS from "./pwstore.js";
import { HomeTodo, ListCard, lineText } from "./lists-ui.jsx";
import * as LISTS from "./lists.js";
import { isRemoved } from "./removed.js";
import React, { useState, useMemo, useEffect } from "react";
import { Send, Star, LayoutGrid, Bell, Apple, Brain, MessageCircle } from "lucide-react";
import { openRead } from "./readaloud-ui.jsx";
import { DoResult } from "./doit-ui.jsx";
import { tr, getLang, dateLocale } from "./i18n.js";
import { hijriLine } from "./faith.js";
import { ex } from "./examples.js";   // v10.9.19 C1A
import { usePins, recentTools } from "./side-ui.jsx";
import { BoxModes, takeBoxMode, BOX_HINT } from "./cmdbox-ui.jsx";
import { LifeAnswer } from "./lifeask-ui.jsx";
import * as LA from "./lifeask.js";
import { WeekCalendar, UnderWeek } from "./weekcal-ui.jsx";
import { MonthCard } from "./monthcard-ui.jsx";   // v10.9.8 OK-W2
import { CrashCard } from "./crash-ui.jsx";   // v10.8 CR3 (the computer too)   // v10.3 K1 + C1 (Ali's picks)

const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const todayKey = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

/** What the Home page says about today — read from what is already stored, nothing generated. */
export function todayFacts(now = new Date()) {
  const out = {};
  const fit = read("attune:fit:v1");
  const day = fit && fit.days && fit.days[todayKey(now)];
  if (day && day.meals) {
    let kcal = 0, n = 0;
    for (const m of Object.values(day.meals)) for (const x of m || []) { if (x && x.kcal != null) { kcal += +x.kcal || 0; n++; } }
    if (n) out.kcal = Math.round(kcal);
  }
  const rem = read("attune:reminders:v1");
  const list = Array.isArray(rem) ? rem : (rem && rem.items) || [];
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  out.reminders = list.filter((r) => r && !r.done && r.at >= now.getTime() && r.at <= end.getTime()).length;
  const chats = read("attune:chats:v1");
  out.chats = Array.isArray(chats) ? chats.length : 0;
  return out;
}

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const Card = ({ id, label, sub, Icon, onClick, testid }) => (
  <button onClick={onClick} data-testid={testid || "home-card-" + id}
    className="text-start rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)] shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:border-[var(--c-acc)] p-4 min-h-[124px] flex flex-col transition-colors duration-150">
    <span className="w-10 h-10 rounded-[12px] bg-[var(--c-soft)] text-[var(--c-acc)] flex items-center justify-center"><Icon size={19} /></span>
    <span className="mt-3 text-[15px] font-extrabold text-[var(--c-ink)] leading-tight">{tr(label)}</span>
    <span className="mt-0.5 text-[12.5px] text-[var(--c-mut)] leading-snug line-clamp-2">{tr(sub)}</span>
  </button>);

export function DesktopHome({ tools, navTo, onAsk, engineReady, name, doIt, cmd = null, records = [], onTickTodo = null, onEditTodo = null, onDeleteTodo = null, toolsN = null }) {
  const [text, setText] = useState("");
  const [done, setDone] = useState(null);   // v6.28 "Do it from Home"
  const facts = useMemo(() => todayFacts(), []);
  const recent = recentTools().map((id) => tools.find((t) => t[0] === id)).filter(Boolean);
  // v6.27 (Ali: "I don't want Maps with Money"): the main cards are Money, Business and Mind; Maps lives in Tools / pinned
  const core = ["money", "business", "memory"].map((id) => tools.find((t) => t[0] === id)).filter(Boolean);
  const cards = [...core, ...recent.filter((t) => !core.includes(t))].slice(0, 7);
  // v7.6 (Ali): Chat · Your life · Translate as pills in the box (the separate pages are gone)
  const [boxMode, setBoxMode] = useState(takeBoxMode);
  const [life, setLife] = useState(null);
  useEffect(() => { const on = (e) => { const kept = takeBoxMode(); setBoxMode((e && e.detail) || kept); setLife(null); };   /* (v10.9.5: the event says the mode — the stored one may already be taken by a Home built again) */ window.addEventListener("attune-box-mode", on); return () => window.removeEventListener("attune-box-mode", on); }, []);
  const send = () => {
    const t = text.trim(); if (!t) return; setText(""); setLife(null); setDone(null); setListAns(null);
    if (boxMode === "life") { let a = null; try { a = LA.askLife(t, LA.loadStores()); } catch (e) { a = null; } if (a && a.kind === "world") return onAsk(t); return setLife({ q: t, a }); }   // v8.7: the world → the chat
    if (boxMode === "translate") return onAsk("\u0004" + t, true);
    // v9.2 (Ali picked 1A): a list sentence is done here, like the phone's box
    { const lc = LISTS.parseListCommand(t); if (lc) { const lr = LISTS.applyListCommand(LISTS.loadLists(), lc); if (lr) { if (lr.st) LISTS.saveLists(lr.st); setListAns({ list: lr.list, line: lineText(lr.line) }); return; } } }
    // REPAIR P2 (one router): the SAME router as the phone's box decides first — a question (about your data or the world) goes to Chat,
    // never to the doer (which answered "what's the best phone under 15000?" with "You spent 240 EGP on Bills"); an order is done below
    // (a password question stays HERE — the doer shows the account card, as on the phone's box: never handed to Chat)
    let isPw = false; try { isPw = !!PWS.pwAsk(t, PWS.loadPw()); } catch (e) { isPw = false; }
    if (cmd && cmd.api && !t.startsWith("/") && !isPw) { let o = null; try { o = cmdRoute(t, { api: cmd.api, prefs: K.loadPrefs() }); } catch (e) { o = null; }
      if (o && o.type === "chat") return onAsk(t);
      if (o && o.type === "cancelReminder" && cmd.local) { const c = cmd.local(t); if (c) return setDone({ lines: [{ text: c.title + (c.detail ? " — " + c.detail : "") }], id: Date.now() }); } }
    let r = null; try { r = doIt ? doIt(t) : null; } catch (e) { r = null; }
    if (r && r.confirm) return setSure(r.confirm);   // v9.9.4 M1: not sure → Save this? (nothing saved before Save)
    if (r) setDone({ ...r, id: Date.now() }); else onAsk(t);
  };
  const [listAns, setListAns] = useState(null);
  const [sure, setSure] = useState(null);
  const starters = [["Summarise a PDF", "pdfchat"], ["Read a paper to me", "read"], ["Plan a weekend trip", null], ["My lists", "lists"], ["Convert a file", "convert"]];
  return (
    <div className="calm pt-2 pb-10 space-y-5" data-testid="desk-home">
      <div><h1 className="text-[28px] font-black text-[var(--c-ink)] tracking-tight m-0">{tr(greeting())}{name ? ", " + name : ""}</h1>
        {/* C3A on the computer too: today's date, with the Hijri date where it is on */}
        {(() => { const now = new Date(), hij = hijriLine(now, dateLocale()); return hij ? <p className="c-sub m-0 mt-0.5 text-[13.5px]" data-testid="desk-date">{now.toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" }) + " · " + hij}</p> : null; })()}</div>
      <CrashCard />
      <div className="grid grid-cols-1 gap-4">
        <div className="rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)] shadow-[0_2px_10px_rgba(0,0,0,0.06)] p-5">
          <p className="text-[12px] font-extrabold tracking-[0.08em] uppercase text-[var(--c-mut)] mb-2.5 mt-0">{tr("Ask anything")}</p>
          <div className="flex items-end gap-2 rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-bg)] px-3.5 py-2.5 focus-within:border-[var(--c-acc)] transition-colors duration-150">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} dir="auto" data-testid="home-ask"
              onKeyDown={(e) => { if (enterSends(e)) { e.preventDefault(); send(); } }}
              placeholder={BOX_HINT[boxMode] ? tr(BOX_HINT[boxMode]) : ex("deskHint")} className="flex-1 resize-none bg-transparent text-[15.5px] font-semibold text-[var(--c-ink)] placeholder:text-[var(--c-mut)] placeholder:font-normal focus:outline-none py-1" />
            <button onClick={send} disabled={!text.trim()} data-testid="home-send" aria-label={tr("Send")}
              className="w-11 h-11 rounded-[12px] bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] flex items-center justify-center disabled:opacity-40 transition-opacity duration-150"><Send size={17} className="rtl:-scale-x-100" /></button>
          </div>
          <div className="mt-3"><BoxModes mode={boxMode} setMode={(m) => { setBoxMode(m); setLife(null); }} /></div>
          {listAns ? <div className="mt-3 space-y-2" data-testid="list-answer"><p className="m-0 text-[14px] font-bold" dir="auto">{listAns.line}</p>
            {listAns.list ? <ListCard list={listAns.list} testid="list-answer-card" onTick={(l, x) => { const st = LISTS.tick(LISTS.loadLists(), l.id, x.id); LISTS.saveLists(st); setListAns({ ...listAns, list: st.lists.find((y) => y.id === l.id) }); }}
              onOpen={() => { try { localStorage.setItem("attune:lists:open", listAns.list.id); } catch (e) {} navTo("lists"); }} /> : null}</div> : null}
          {sure ? <div className="calm rounded-[20px] mt-3 c-card space-y-2" data-testid="desk-confirm"><b className="block text-[14.5px]" dir="auto">{getLang() === "ar" ? sure.q.ar : sure.q.en}</b>
            <div className="flex gap-2"><button onClick={() => { const t = sure.text; setSure(null); let r = null; try { r = doIt(t, { force: true }); } catch (e) {} if (r) setDone({ ...r, id: Date.now() }); }} className="h-10 px-5 rounded-full text-[13.5px] font-extrabold bg-[var(--c-acc)] text-white" data-testid="desk-confirm-yes">{tr("Save")}</button>
              <button onClick={() => setSure(null)} className="h-10 px-5 rounded-full text-[13.5px] font-bold border border-[var(--c-ln)]" data-testid="desk-confirm-no">{tr("Not this")}</button></div></div> : null}
          {done ? <div className="calm rounded-[20px] mt-3"><DoResult key={done.id} r={done} navTo={navTo} onClose={() => setDone(null)} /></div> : null}
          {life ? <div className="mt-3"><LifeAnswer res={life} navTo={navTo} askChat={(q) => { setLife(null); onAsk(q); }} onClose={() => setLife(null)} /></div> : null}
          {boxMode === "translate" ? <button onClick={() => navTo("translate")} className="mt-2 min-h-[40px] text-[13px] font-bold text-[var(--c-acc)] inline-flex items-center gap-1" data-testid="box-translate-more">{tr("Talk with someone, a photo or a document")} →</button> : null}
          <div className="flex flex-wrap gap-2 mt-3">
            {starters.map(([t, tool]) => <button key={t} onClick={() => (tool === "read" ? openRead() : tool ? navTo(tool) : onAsk(tr(t)))} data-testid={tool === "read" ? "home-read" : undefined}
              className="min-h-[40px] rounded-full border border-[var(--c-ln)] bg-[var(--c-surf)] text-[var(--c-ink)] text-[13px] font-bold px-4 hover:border-[var(--c-acc)] transition-colors duration-150">{tr(t)}</button>)}
          </div>
        </div>
      </div>
      {/* v10.3 C1 + K1 (Ali's OK, 17 Nov 2026): the centre of Home is this week as a real calendar; under it safe to spend, agents and
          the latest payments (the old "Today" card: its reminders are on the calendar now) */}
      <WeekCalendar navTo={navTo} />
      <UnderWeek navTo={navTo} />
      {/* v9.2 (Ali picked 1A): what is due or not finished, and the lists needed today — the same card as the phone's Home */}
      <HomeTodo records={records} navTo={navTo} onTickTodo={onTickTodo} onEditTodo={onEditTodo} onDeleteTodo={onDeleteTodo} />
      <MonthCard navTo={navTo} />
      <div className="grid grid-cols-4 gap-4" data-testid="home-cards">
        {cards.map(([id, label, sub, Icon]) => <Card key={id} id={id} label={label} sub={sub} Icon={Icon} onClick={() => navTo(id)} />)}
        <Card id="tools" label="All tools" sub={tr("{n} tools", { n: toolsN != null ? toolsN : tools.length - 1 })} Icon={LayoutGrid} onClick={() => navTo("tools")} testid="home-all-tools" />
      </div>
    </div>);
}

export function ToolsPage({ tools, groups, navTo, subtitle, showPins = true, pages = null, top = null }) {
  const [pins, togglePin] = usePins();
  const [q, setQ] = useState("");
  const nq = q.trim().toLowerCase();
  const match = ([id, label, sub]) => !nq || (tr(label) + " " + tr(sub) + " " + label + " " + sub).toLowerCase().includes(nq);
  return (
    <div className="calm pt-2 pb-10" data-testid="tools-page">
      <div className="flex items-center gap-3 mb-1">
        <h1 className="text-[24px] font-black text-[var(--c-ink)] tracking-tight m-0">{tr("Tools")}</h1>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Find a tool")} dir="auto" data-testid="tools-find"
          className="ms-auto w-40 sm:w-72 min-w-0 min-h-[44px] h-11 rounded-[12px] bg-[var(--c-surf)] border border-[var(--c-ln)] px-3.5 text-[14px] font-semibold text-[var(--c-ink)] placeholder:text-[var(--c-mut)] placeholder:font-normal focus:outline-none focus:border-[var(--c-acc)] transition-colors duration-150" />
      </div>
      <p className="text-[13px] text-[var(--c-mut)] mt-1 mb-4">{tr(subtitle || "Every tool on one page — ★ pins it to the sidebar.")}</p>
      {top && !nq ? top : null}
      {/* v6.30 (Ali: "no more than 6 pages"): `pages` = [id, title, what is inside, members] — one card each; searching lists single tools */}
      {pages && !nq ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" data-testid="tools-pages">
          {pages.map(([pid, title, sub, members]) => {
            const first = tools.find((t) => t[0] === members[0]); const Icon = first ? first[3] : Star;
            const names = members.map((m) => tools.find((t) => t[0] === m)).filter(Boolean);
            return (
              <button key={pid} onClick={() => navTo(members[0])} data-testid={"tools-page-" + pid}
                className="text-start rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)] shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:border-[var(--c-acc)] transition-colors duration-150 p-4 flex items-start gap-3">
                <span className="w-11 h-11 shrink-0 rounded-[12px] bg-[var(--c-soft)] text-[var(--c-acc)] flex items-center justify-center"><Icon size={20} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15.5px] font-extrabold text-[var(--c-ink)] leading-tight">{tr(title)}</span>
                  <span className="block text-[12.5px] text-[var(--c-mut)] leading-snug mt-1">{tr(sub)}</span>
                  {names.length > 1 ? <span className="flex flex-wrap gap-1.5 mt-2.5">{names.map(([id, label]) => (
                    <span key={id} className="text-[11px] font-bold rounded-full border border-[var(--c-ln)] bg-[var(--c-bg)] text-[var(--c-mut)] px-2.5 py-0.5">{tr(label)}</span>))}</span> : null}
                </span>
              </button>);
          })}
        </div>
      ) : pages ? (
        <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))" }} data-testid="tools-results">
          {(top ? (groups && groups.length ? groups.flatMap((g) => g[1]).map((id) => tools.find((t) => t[0] === id)).filter(Boolean) : tools) : pages.flatMap((p) => p[3]).map((m) => tools.find((t) => t[0] === m)).filter(Boolean)).filter(match).map(([id, label, sub, Icon]) => (
            <button key={id} onClick={() => navTo(id)} data-testid={"tools-open-" + id} className="text-start min-h-[56px] flex items-start gap-3 p-3.5 rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)] hover:border-[var(--c-acc)] transition-colors duration-150">
              <span className="w-10 h-10 shrink-0 rounded-[12px] bg-[var(--c-soft)] text-[var(--c-acc)] flex items-center justify-center"><Icon size={18} /></span>
              <span className="min-w-0"><span className="block text-[14.5px] font-extrabold text-[var(--c-ink)] leading-tight">{tr(label)}</span>
                <span className="block text-[12.5px] text-[var(--c-mut)] leading-snug mt-0.5 line-clamp-2">{tr(sub)}</span></span>
            </button>))}
        </div>
      ) : null}
      {/* v10.2 (Ali: "36 tools … only 3"): under the families, every tool by group — the page lists what the Home card counts */}
      {pages && !nq && groups && groups.length ? <h2 className="text-[13px] font-extrabold uppercase tracking-[0.08em] text-[var(--c-ink)] mt-7 mb-3" data-testid="tools-every">{tr("Every tool")}</h2> : null}
      {(pages ? (nq ? [] : groups || []) : groups).map(([title, ids]) => {
        const list = ids.map((id) => tools.find((t) => t[0] === id)).filter(Boolean).filter(match);
        if (!list.length) return null;
        return (
          <section key={title} className="mb-6" data-testid="tools-group">
            <h2 className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-[var(--c-mut)] mt-0 mb-2.5">{tr(title)}</h2>
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))" }}>{/* v10.6 (Ali's Tools screenshot: 2 squeezed columns on a phone) — as many as fit, each at least 230 px */}
              {list.map(([id, label, sub, Icon]) => (
                <div key={id} className="group relative rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)] hover:border-[var(--c-acc)] transition-colors duration-150">
                  <button onClick={() => navTo(id)} data-testid={"tools-open-" + id} className={"w-full min-h-[56px] text-start flex items-start gap-3 p-3.5 " + (showPins ? "pe-11" : "")}>
                    <span className="w-10 h-10 shrink-0 rounded-[12px] bg-[var(--c-soft)] text-[var(--c-acc)] flex items-center justify-center"><Icon size={18} /></span>
                    <span className="min-w-0"><span className="block text-[14.5px] font-extrabold text-[var(--c-ink)] leading-tight">{tr(label)}</span>
                      <span className="block text-[12.5px] text-[var(--c-mut)] leading-snug mt-0.5 line-clamp-2">{tr(sub)}</span></span>
                  </button>
                  {showPins ? <button onClick={() => togglePin(id)} data-testid={"tools-pin-" + id} aria-pressed={pins.includes(id)}
                    title={pins.includes(id) ? tr("Unpin from the sidebar") : tr("Pin to the sidebar")} aria-label={pins.includes(id) ? tr("Unpin from the sidebar") : tr("Pin to the sidebar")}
                    className={"absolute top-1.5 end-1.5 w-9 h-9 grid place-items-center rounded-[12px] transition-opacity duration-150 " + (pins.includes(id) ? "text-[var(--c-acc-2)]" : "text-[var(--c-mut)] opacity-0 group-hover:opacity-100 focus:opacity-100")}>
                    <Star size={15} className={pins.includes(id) ? "fill-current" : ""} /></button> : null}
                </div>))}
            </div>
          </section>);
      })}
    </div>);
}
