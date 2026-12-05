/* ---- v6.37 (upgrade M1): the "Safe to spend today" line on Money (phone: a slim row above the ledger; computer: a card on
   Overview). The number is code (safespend.js) from the ledger, People & plans and the Radar — the same data Money shows.
   A tap opens what it counted: everything due until the next income, so the number is never a mystery. */
import { withCur, curLabel } from "./curshow.js";   // v10.9.21 R7A
import { ex } from "./examples.js";   // v10.9.19 C1A
import { readJSON } from "./lsjson.js";
import { planMonth, loadPots } from "./planner.js";
import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { tr, getLang, dateLocale } from "./i18n.js";
import { safeToSpend } from "./safespend.js";
import { fmt } from "./money-calm.js";
import * as U from "./ui-kit.jsx";

const KEY = "attune:safespend:v1";
const j = (k, d) => readJSON(k, null) || d;   // v10.9.1: parsed once per change (lsjson.js)
const FROM = { money: "Bills", plans: "People & plans", dates: "Dates", debts: "You owe" };

/** Re-reads when Money (in its frame) or another tab writes the ledger. */
export function useSafe(nonce) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const on = (e) => { if (!e || !e.key || /ledger\.v3|attune:life|attune:radar|attune:safespend/.test(e.key)) setV((x) => x + 1); };
    const vis = () => { if (document.visibilityState === "visible") setV((x) => x + 1); };
    window.addEventListener("storage", on); document.addEventListener("visibilitychange", vis);
    const t = setInterval(() => setV((x) => x + 1), 60000);   // a new day, today's spending
    return () => { window.removeEventListener("storage", on); document.removeEventListener("visibilitychange", vis); clearInterval(t); };
  }, []);
  return useMemo(() => {
    const ledger = j("ledger.v3", null);
    if (!ledger || !(ledger.accounts || []).length) return null;
    const cfg = j(KEY, {});
    // v8.7 the money planner: this month's share of each savings pot not put in yet is kept aside too
    const life = j("attune:life:v1", { items: [] }), pots = planMonth({ ledger, life, pots: loadPots(), now: Date.now() }).pots.reduce((a, p) => a + Math.max(0, p.monthly - (p.putThisMonth || 0)), 0);
    return { ...safeToSpend({ ledger, life, radar: j("attune:radar:v1", { items: [] }), cushion: (cfg.cushion || 0) + pots }), cushion: cfg.cushion || 0, pots };
  }, [v, nonce]);
}

const dayName = (s) => { try { return new Date(s + "T12:00:00").toLocaleDateString(dateLocale(), { day: "numeric", month: "short" }); } catch (e) { return s; } };   // v10.8: in the app's language («٣٠ نوفمبر», not "Nov 30")

function Details({ s, setCushion }) {
  const [c, setC] = useState(String(s.cushion || ""));
  return (
    <div className="grid gap-2 text-[12.5px]" data-testid="safe-details">
      <p className="m-0 text-[var(--c-ink)]">{tr("You have {b}. Until {d} ({n} days) these are due: {t}. What is left, shared over the days, is what you can spend each day.").replace("{b}", withCur(fmt(s.balance), s.cur)).replace("{d}", dayName(s.until)).replace("{n}", s.days).replace("{t}", withCur(fmt(s.dueTotal), s.cur))}</p>
      {s.due.length ? (
        <ul className="grid gap-1 m-0 p-0 list-none">
          {s.due.slice(0, 12).map((d, i) => (
            <li key={i} className="flex justify-between gap-3 py-1 border-b border-[var(--c-ln)] last:border-0"><span className="min-w-0 truncate" dir="auto">{dayName(d.date)} · {d.what} <span className={U.muted}>· {tr(FROM[d.from])}</span></span><b className="shrink-0 tabular-nums font-extrabold" dir="ltr">{fmt(d.amount)}</b></li>))}
          {s.due.length > 12 ? <li className={U.muted}>+{s.due.length - 12}</li> : null}
        </ul>) : <p className={"m-0 " + U.muted}>{tr("Nothing due before then.")}</p>}
      {!s.income ? <p className={"m-0 " + U.muted}>{tr("Tip: add your salary as a repeating income in Money, and this counts until payday.")}</p> : null}
      <label className="flex items-center gap-2"><span className="font-bold">{tr("Keep aside")}</span>
        <input value={c} onChange={(e) => setC(e.target.value.replace(/[^\d.]/g, ""))} onBlur={() => setCushion(Number(c) || 0)} inputMode="decimal" data-testid="safe-cushion"
          className={U.inp.replace("w-full", "w-28") + " tabular-nums"} placeholder="0" /><span className={U.muted}>{curLabel(s.cur)}</span></label>
    </div>);
}

/** calm = a big Overview card; card = the v7.2 Money calm view's card (Gemini's mock-up); inline = inside the computer's balance
 *  card (the number and its line, at the end); else the phone's slim row. */
export function SafeSpend({ calm = false, card = false, inline = false }) {
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const s = useSafe(nonce);
  if (!s) return null;
  // v8.5 (I1 of the 27 Oct review): with nothing written yet, one first step instead of "0 a day"
  if (!((j("ledger.v3", {}).txns || []).length) && !s.income && !(s.today > 0)) return (
    <div data-testid="safe-empty"><U.EmptyStart testid="money-start" title={tr("Your money starts here")} sub={tr("Write what you spend or earn above — then Attune shows what is safe to spend each day.")}
      examples={[ex("lunch"), ex("salary"), ex("taxi")]}
      onPick={(x) => { const m = x.match(/^(.+?)\s+([\d,]+)$/), inc = /salary|مرتب/i.test(x); try { window.dispatchEvent(new CustomEvent("attune-money-add", { detail: { type: inc ? "income" : "expense", amount: +String(m ? m[2] : 0).replace(/,/g, ""), note: m ? m[1].replace(/^ال/, "") : x, ...(inc ? {} : { cat: /taxi|تاكسي/i.test(x) ? "transport" : "food" }) } })); } catch (e) {} }} /></div>);
  // v8.7 (Ali picked P5-F): day one with no income written — not "0 a day", but one clear step (or "just track spending")
  const L0 = j("ledger.v3", {}), opts = j(KEY, {});
  if (!opts.trackOnly && !((L0.txns || []).some((t) => t.type === "income")) && !s.income && !s.incomeMonth) {
    const hide = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...j(KEY, {}), trackOnly: true })); } catch (e) {} setNonce((x) => x + 1); };
    return (
      <div className={(calm || card || !inline ? U.card + " p-4 " : "") + "space-y-2"} data-testid="safe-noincome">
        <b className="block text-[15px] font-extrabold">{tr("Add your income to see what's safe to spend")}</b>
        <p className={"m-0 text-[13px] " + U.muted}>{tr("Write it like you'd say it — “salary 25,000 on the 1st”. Attune then shows how much you can spend each day and keeps your bills aside.")}</p>
        <div className="flex flex-wrap gap-2">
          <button className={U.btnP + " h-10! min-h-[40px]!"} onClick={() => { try { window.dispatchEvent(new CustomEvent("attune-money-add", { detail: { type: "income" } })); } catch (e) {} }} data-testid="safe-add-income">{tr("Add my income")}</button>
          <button className={U.btnS + " " + U.muted} onClick={hide} data-testid="safe-track-only">{tr("Just track spending")}</button>
        </div>
      </div>);
  }
  if (opts.trackOnly && !((L0.txns || []).some((t) => t.type === "income"))) return null;
  const setCushion = (v) => { try { localStorage.setItem(KEY, JSON.stringify({ ...j(KEY, {}), cushion: v })); } catch (e) {} setNonce((x) => x + 1); };
  const line = s.short > 0
    ? tr("Short by {x} before {d}").replace("{x}", withCur(fmt(s.short), s.cur)).replace("{d}", dayName(s.income ? s.income.d : s.until))
    // v10.9.8 OK-W3: once something is spent today, two clear parts — today (why it's 0, when it is) and FROM TOMORROW, worked out from
    // what is left after today (never "0 today · about 2,070 a day")
    : (s.spentToday > 0 && s.afterToday > 0
      ? (s.over > 0 ? tr("You spent {s} today, {o} over today's share", { s: fmt(s.spentToday), o: fmt(s.over) }) + " · " : "")
        + tr("From tomorrow: about {x} a day until {d}", { x: fmt(s.fromTomorrow), d: dayName(s.until) })
      : tr("about {x} a day until {d}").replace("{x}", fmt(s.perDay)).replace("{d}", dayName(s.until)))
      + (s.basis === "month" ? " · " + tr("from this month's income — savings not counted") : "");
  const good = s.short > 0 ? "text-[var(--c-warn)]" : "text-[var(--c-pos)]";
  if (inline) return (
    <div className="text-end shrink-0" data-testid="safe-spend" title={line}>
      <div className={"text-[12px] font-bold " + U.muted}>{tr("Safe to spend today")}</div>
      <div className={"tabular-nums text-[22px] font-black " + good} dir="ltr" data-testid="safe-today">{withCur(fmt(s.today), s.cur)}</div>
      <div className={"text-[11.5px] max-w-[240px] " + (s.short > 0 ? "font-bold text-[var(--c-warn)]" : U.muted)}>{line}{s.cushion ? " · " + tr("{a} kept aside", { a: withCur(fmt(s.cushion), s.cur) }) : ""}{s.pots ? " · " + tr("{a} for your savings goals", { a: fmt(s.pots) }) : ""}</div>
    </div>);
  if (card) return (
    <div className="calm rounded-[20px] bg-[var(--c-surf)] border border-[var(--c-ln)] px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.06)]" data-testid="safe-spend">
      <button className="w-full min-h-[36px] flex items-center justify-between gap-2 text-start" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="safe-spend-toggle">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
          <span className={"text-[12.5px] font-bold " + U.muted}>{tr("Safe to spend today")}</span>
          <b className={"tabular-nums font-black text-[16px] " + good} dir="ltr" data-testid="safe-today">{withCur(fmt(s.today), s.cur)}</b>
          <span className={"basis-full text-[12px] font-semibold " + (s.short > 0 ? "text-[var(--c-warn)]" : U.muted)} data-testid="safe-line">{line}</span></span>
        {open ? <ChevronUp size={15} className={"shrink-0 " + U.muted} /> : <ChevronDown size={15} className={"shrink-0 " + U.muted} />}
      </button>
      {open ? <div className="mt-2.5 pt-2.5 border-t border-[var(--c-ln)]"><Details s={s} setCushion={setCushion} /></div> : null}
    </div>);
  if (calm) return (
    <div className={U.cardPad} data-testid="safe-spend">
      <button className="w-full text-start flex items-start justify-between gap-2" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="min-w-0"><span className={U.label}>{tr("Safe to spend today")}</span>
          <span className={"mt-1 block tabular-nums text-[28px] font-black tracking-tight " + (s.short > 0 ? "text-[var(--c-neg)]" : "")} dir="ltr" data-testid="safe-today">{withCur(fmt(s.today), s.cur)}</span>
          <span className={"block text-[12.5px] " + (s.short > 0 ? "font-bold text-[var(--c-neg)]" : U.muted)}>{line}</span></span>
        {open ? <ChevronUp size={16} className={"shrink-0 " + U.muted} /> : <ChevronDown size={16} className={"shrink-0 " + U.muted} />}
      </button>
      {open ? <div className="mt-3"><Details s={s} setCushion={setCushion} /></div> : null}
    </div>);
  return (
    <div className="calm shrink-0 border-b border-[var(--c-ln)] px-3 py-1" data-testid="safe-spend">
      <button className="w-full min-h-[44px] flex items-center gap-2 text-start" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={"text-[12px] font-bold shrink-0 " + U.muted}>{tr("Safe to spend today")}</span>
        <b className={"tabular-nums font-black text-[15px] shrink-0 " + (s.short > 0 ? "text-[var(--c-warn)]" : "text-[var(--c-acc)]")} dir="ltr" data-testid="safe-today">{withCur(fmt(s.today), s.cur)}</b>
        <span className={"flex-1 min-w-0 truncate text-[11.5px] " + U.muted}>{line}</span>
        {open ? <ChevronUp size={15} className={"shrink-0 " + U.muted} /> : <ChevronDown size={15} className={"shrink-0 " + U.muted} />}
      </button>
      {open ? <div className="pt-1 pb-2"><Details s={s} setCushion={setCushion} /></div> : null}
    </div>);
}
