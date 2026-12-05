/* ---- v7.6 Money's bottom bar and its pages (Ali, 24 Oct 2026, layout A): Home · Accounts · (+) · Bills · Zakāt, and More (Goals,
   Trends, Notes, Invoices, the full ledger). Every page is calm first, then "See all → … report" (Gemini's Option C). The + sheet
   adds an expense, an income or a transfer to the ledger (Yusr) through the bridge, with the account the person picked; lending /
   borrowing and new bills open the ledger's own forms. Numbers: money-pages.js (code). Zakāt is shown as Yusr calculated it. */
import { withCur, curLabel } from "./curshow.js";   // v10.9.21 R7A: "600 ج.م" in Arabic
import { photoOk, askRetake } from "./photogate.js";
import React, { useState, useMemo } from "react";
import { House as HomeIc, Wallet, Plus, RefreshCw as Repeat, Moon, X, ChevronRight, ArrowLeft, Target, TrendingUp, FileText, Zap, BookOpen, SlidersHorizontal as Settings, Download, Check, Users } from "lucide-react";
import { tr, getLang } from "./i18n.js";
import { faithOn } from "./faith.js";   // v10.9.19 per country: Zakāt by the person's country / their own switch
import { KINDS as ZC_KINDS, ANIMALS } from "./zakatcalc.js";
import { sharePdf } from "./share-pdf.js";
import { fmt } from "./money-calm.js";
import { accountsPage, billsPage, zakatPage, sheetCats, sheetTxn, receiptTotal } from "./money-pages.js";
/** A photo → a small JPEG data URL (900 px, like the ledger kept receipts). */
export function shrinkPhoto(file) {
  return new Promise((res, rej) => { const rd = new FileReader(); rd.onerror = rej; rd.onload = () => { const img = new Image(); img.onerror = rej; img.onload = () => {
    try { const max = 900; let w = img.width, h = img.height; if (w > h && w > max) { h *= max / w; w = max; } else if (h > max) { w *= max / h; h = max; }
      const cv = document.createElement("canvas"); cv.width = Math.round(w); cv.height = Math.round(h); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); res(cv.toDataURL("image/jpeg", 0.6)); } catch (e) { rej(e); } };
    img.src = rd.result; }; rd.readAsDataURL(file); });
}
import { isoDay } from "./money-report.js";
import { Bars, SeeAll } from "./dash-kit.jsx";
import * as U from "./ui-kit.jsx";

const ar = () => getLang() === "ar";
const I = (s) => "⁦" + s + "⁩";
const T = (k, v) => tr(k, v ? Object.fromEntries(Object.entries(v).map(([x, y]) => [x, /\d/.test(String(y)) ? I(y) : y])) : v);
const amt = (n, cur) => withCur(fmt(n), cur);
const monthLabel = (key) => { try { return new Date(key + "-15T12:00:00").toLocaleDateString(ar() ? "ar-EG-u-nu-latn" : "en-US", { month: "short" }); } catch (e) { return key; } };
const dayLabel = (iso) => { try { return new Date(iso + "T12:00:00").toLocaleDateString(ar() ? "ar-EG-u-nu-latn" : undefined, { day: "numeric", month: "short" }); } catch (e) { return iso; } };
const C1 = "var(--c-chart-1)", C2 = "var(--c-chart-2)";
const FREQ = { daily: "Every day", weekly: "Every week", monthly: "Every month", yearly: "Every year" };
const csvOf = (rows) => "﻿" + rows.map((r) => r.map((c) => { const s = String(c ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(",")).join("\n");

function Tile({ label, value, sub, tone, pill, testid }) {
  return <div className={U.card + " p-3.5 min-w-0 space-y-1"} data-testid={testid}>
    <div className="flex items-start justify-between gap-2"><span className="text-[12px] font-bold text-[var(--c-mut)] leading-tight">{label}</span>{pill ? <span className={U.tag(tone === "neg" ? "red" : tone === "warn" ? "amber" : "green") + " shrink-0"}>{pill}</span> : null}</div>
    <b className={"block tabular-nums text-[clamp(18px,5vw,22px)] font-black tracking-tight leading-tight " + (tone === "pos" ? "text-[var(--c-pos)]" : tone === "neg" ? "text-[var(--c-neg)]" : tone === "warn" ? "text-[var(--c-warn)]" : "")} dir="ltr">{value}</b>
    {sub ? <span className="block text-[11.5px] text-[var(--c-mut)] leading-snug">{sub}</span> : null}
  </div>;
}
const Head = ({ title, back, right, testid }) => <div className="flex items-center gap-2.5 pt-1" data-testid={testid}>
  {back ? <button onClick={back} aria-label={tr("Back")} className="w-10 h-10 rounded-full grid place-items-center bg-[var(--c-surf)] border border-[var(--c-ln)] shrink-0" data-testid="money-pane-back"><ArrowLeft size={17} className="rtl:-scale-x-100" /></button> : null}
  <h3 className="flex-1 min-w-0 text-[18px] font-black tracking-tight m-0 truncate">{title}</h3>{right}</div>;
const Row = ({ icon, title, sub, end, endSub, tone, onClick, testid }) => <button onClick={onClick} data-testid={testid}
  className="w-full text-start flex items-center gap-3 min-h-[60px] py-2.5 px-1 border-t border-[var(--c-ln)] first:border-t-0">
  <span className="w-10 h-10 rounded-[12px] grid place-items-center bg-[var(--c-bg)] border border-[var(--c-ln)] shrink-0 text-[17px]">{icon}</span>
  <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-bold truncate" dir="auto">{title}</span>{sub ? <span className="block text-[12px] text-[var(--c-mut)] truncate">{sub}</span> : null}</span>
  <span className="text-end shrink-0"><b className={"block tabular-nums text-[14.5px] " + (tone === "neg" ? "text-[var(--c-neg)]" : tone === "warn" ? "text-[var(--c-warn)]" : "")} dir="ltr">{end}</b>{endSub ? <span className={"block text-[11.5px] " + (tone === "warn" ? "text-[var(--c-warn)] font-bold" : "text-[var(--c-mut)]")}>{endSub}</span> : null}</span>
</button>;
const Card = ({ title, right, children, testid }) => <div className={U.card + " p-4 min-w-0"} data-testid={testid}>
  {title ? <div className="flex items-center justify-between gap-2 mb-1.5"><p className="text-[15px] font-extrabold m-0">{title}</p>{right}</div> : null}{children}</div>;

// ---- the bar ---------------------------------------------------------------------------------------------------------------------------
// v7.9 (Ali, 24 Oct: "Yusr — the new home but with the old app in everything… in the bottom bar like it was before, with Gemini's
// interface"; he picked A): Yusr's own tabs, in Yusr's order (Notes gone), drawn by Attune in Quiet Atelier. Home = the calm view;
// every other tab is Yusr's own screen. The + floats over the page.
export const PANES = [["home", "Home", HomeIc], ["trends", "Trends", TrendingUp], ["accounts", "Accounts", Wallet], ["goals", "Goals", Target], ["bills", "Bills", Repeat], ["zakat", "Zakāt", Moon]];
/** v8.0 (Ali: Yusr's "Tabs to show" did nothing): the bar follows Money → Ledger settings → Tabs to show — its order, and a tab
 *  switched off is left out. Home always comes first. L = the ledger (ledger.v3). */
export function panesFor(L) {
  const z = faithOn("zakat"), out = panesFor0(L);
  return z ? out : out.filter((p) => p[0] !== "zakat");   // v10.9.19 (Ali): no Zakāt tab where it is off (a non-Muslim-majority country, or switched off)
}
function panesFor0(L) {
  const ui = (L && L.ui) || {}, by = Object.fromEntries(PANES.map((p) => [p[0], p]));
  if (!ui.tabsSet) return PANES;   // never changed there: the bar Ali picked (a new ledger starts with some tabs off)
  const order = [...(Array.isArray(ui.tabOrder) ? ui.tabOrder : []).filter((k) => by[k] && k !== "home"), ...PANES.map((p) => p[0]).filter((k) => k !== "home")];
  return [by.home, ...[...new Set(order)].filter((k) => !(ui.tabs && ui.tabs[k] === 0)).map((k) => by[k])];
}
/** Phone: the bottom bar with the + in the middle. Computer: the same as pills under the title, with "+ Add". */
export function MoneyBar({ pane, setPane, onAdd, wide, dots = {}, panes = PANES }) {
  if (wide) return <div className="flex flex-wrap items-center gap-2 mb-4" data-testid="money-bar">
    {panes.map(([id, l, Ic]) => <button key={id} onClick={() => setPane(id)} data-testid={"money-bar-" + id}
      className={"h-10 px-4 rounded-full border text-[13.5px] font-extrabold inline-flex items-center gap-1.5 transition-colors duration-150 " + (pane === id ? "bg-[var(--c-soft)] text-[var(--c-acc)] border-[var(--c-acc)]" : "bg-[var(--c-surf)] border-[var(--c-ln)] text-[var(--c-mut)] hover:text-[var(--c-ink)]")}>
      <Ic size={15} />{tr(l)}{dots[id] ? <i className="w-2 h-2 rounded-full bg-[var(--c-warn)]" /> : null}</button>)}
    <button onClick={onAdd} className={U.btnP + " h-10! min-h-[40px]! rounded-full ms-auto"} data-testid="money-add"><Plus size={16} />{tr("Add")}</button>
  </div>;
  // v8.7 (Ali picked P5-A option 2: "no bottom bars anywhere"): on a phone the parts are a row of tabs at the top, like Health and
  // Students; the + is a round button that floats at the bottom corner
  return <>
    <div className="att-hscroll flex gap-1.5 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 pt-2.5" role="tablist" data-testid="money-bar">
      {panes.map(([id, l, Ic]) => <button key={id} role="tab" onClick={() => setPane(id)} data-testid={"money-bar-" + id} aria-selected={pane === id} aria-current={pane === id ? "page" : undefined}
        className={"relative shrink-0 h-10 px-3.5 rounded-full border text-[13px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors duration-150 " + (pane === id ? "bg-[var(--c-soft)] text-[var(--c-acc)] border-[var(--c-acc)]" : "bg-[var(--c-surf)] border-[var(--c-ln)] text-[var(--c-mut)]")}>
        <Ic size={15} />{tr(l)}{dots[id] ? <i className="w-2 h-2 rounded-full bg-[var(--c-warn)]" /> : null}</button>)}
    </div>
    <button onClick={onAdd} aria-label={tr("Add an expense, income or transfer")} data-testid="money-add" style={{ bottom: "calc(16px + env(safe-area-inset-bottom))" }}
      className="fixed end-4 w-14 h-14 rounded-full grid place-items-center bg-[var(--c-acc)] text-[var(--c-on-acc)] shadow-[0_6px_18px_rgba(0,0,0,0.3)] z-30"><Plus size={26} strokeWidth={2.6} /></button>
  </>;
}

// ---- the + sheet -----------------------------------------------------------------------------------------------------------------------
export function AddSheet({ L, onSave, onDebt, onClose, prefill = null }) {
  const accs = ((L && L.accounts) || []).filter((a) => !["gold", "silver", "camels", "cattle", "sheep"].includes(a.kind));
  const [type, setType] = useState(prefill && prefill.type === "income" ? "income" : "expense");
  const [amount, setAmount] = useState(prefill && prefill.amount ? String(prefill.amount) : "");
  const [cat, setCat] = useState(prefill && prefill.cat ? prefill.cat : prefill && prefill.type === "income" ? "salary" : "food");   // (persona 4: a Carrefour SMS opened as Food)
  const [account, setAccount] = useState(accs[0] ? accs[0].id : "");
  const [toAccount, setTo] = useState("");
  const [date, setDate] = useState(prefill && prefill.date ? prefill.date : isoDay(Date.now()));
  const [note, setNote] = useState(prefill && prefill.note ? prefill.note : "");
  const [err, setErr] = useState("");
  // v9.2 (Ali, 5 Nov: "there was an option to add receipts"): a receipt photo kept with the entry; its total is read on the phone
  const [photo, setPhoto] = useState(prefill && prefill.photo ? prefill.photo : null);
  const [readLine, setReadLine] = useState("");
  const photoRef = React.useRef(null);
  const onReceipt = async (f) => {
    if (!f || !/^image\//.test(f.type || "")) return;
    const small = await shrinkPhoto(f).catch(() => null); if (!small) { setErr(tr("Couldn't open that picture")); return; }
    if (!(await photoOk(small, photoRef.current))) return;   // v9.9.23: a blurry / dark receipt → "take another photo"
    setPhoto(small); setErr("");
    const call = typeof window !== "undefined" ? window.__attuneNativeCall : null;
    if (call && !String(amount).trim()) {
      try { const r = await call("readText", { b64: small.split(",")[1] }); const v = receiptTotal((r && r.lines) || []);
        if (v) { setAmount(String(v)); setReadLine(tr("Read from the receipt: {a} — check it", { a: fmt(v) })); } } catch (e) {}
    }
  };
  const cats = useMemo(() => sheetCats(L, type, ar()), [L, type]);
  const from = accs.find((a) => a.id === account);
  const tos = accs.filter((a) => a.id !== account && (!from || (a.currency || "") === (from.currency || "")));
  const pick = (t) => { setType(t); setErr(""); if (t === "income") setCat("salary"); else if (t === "expense") setCat("food"); };
  const save = () => { const r = sheetTxn({ type, amount, cat, account, toAccount, date, note, photo }); if (!r.ok) return setErr(tr(r.why)); onSave(prefill && prefill.evidence ? { ...r.txn, evidence: prefill.evidence } : r.txn); };
  const pill = (on) => "min-h-[40px] px-3.5 rounded-full border text-[13px] font-bold whitespace-nowrap transition-colors duration-150 " + (on ? "bg-[var(--c-soft)] text-[var(--c-acc)] border-[var(--c-acc)]" : "bg-[var(--c-bg)] border-[var(--c-ln)] text-[var(--c-mut)]");
  return <div className="calm fixed inset-0 z-[80] bg-black/55 flex flex-col justify-end lg:items-center lg:justify-center" onClick={onClose} data-testid="money-add-sheet">
    <div onClick={(e) => e.stopPropagation()} className="bg-[var(--c-surf)] text-[var(--c-ink)] rounded-t-[20px] lg:rounded-[20px] w-full lg:max-w-lg max-h-[92vh] overflow-y-auto p-4 pb-6 space-y-3.5 shadow-[0_-8px_30px_rgba(0,0,0,0.3)]" style={{ paddingBottom: "calc(24px + env(safe-area-inset-bottom))" }}>
      <div className="flex items-center gap-2"><p className="flex-1 text-[18px] font-black m-0">{tr("Add to Money")}</p>
        <button onClick={onClose} aria-label={tr("Close")} className="w-10 h-10 rounded-full grid place-items-center c-sub" data-testid="money-add-close"><X size={18} /></button></div>
      {prefill && prefill.evidence && prefill.evidence.text ? <details className="rounded-[12px] border border-[var(--c-ln)] bg-[var(--c-bg)] px-3 py-2" data-testid="add-evidence">
        <summary className="text-[12.5px] font-extrabold c-sub cursor-pointer">{tr("Read from the message — check it")}</summary>
        <p className="m-0 mt-1.5 text-[13px] whitespace-pre-wrap break-words" dir="auto">{prefill.evidence.text}</p></details> : null}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[var(--c-bg)] border border-[var(--c-ln)]" role="radiogroup" data-testid="add-type">
        {[["expense", "Expense"], ["income", "Income"], ["transfer", "Transfer"], ["debt", "Lend / borrow"]].map(([id, l]) => <button key={id} role="radio" aria-checked={type === id}
          onClick={() => (id === "debt" ? onDebt() : pick(id))} data-testid={"add-type-" + id}
          className={"min-h-[38px] rounded-full text-[12.5px] font-extrabold leading-tight px-1 " + (type === id ? (id === "income" ? "bg-[var(--c-pos)] text-white" : id === "expense" ? "bg-[var(--c-neg)] text-white" : "bg-[var(--c-soft)] text-[var(--c-acc)]") : "c-sub")}>{tr(l)}</button>)}
      </div>
      <div className="flex items-baseline gap-2 border-b-2 border-[var(--c-acc)] pb-1">
        <input value={amount} onChange={(e) => { setAmount(e.target.value); setErr(""); }} inputMode="decimal" placeholder="0" autoFocus dir="ltr" data-testid="add-amount"
          className="flex-1 min-w-0 bg-transparent font-black tabular-nums focus:outline-none placeholder:text-[var(--c-mut)]" style={{ fontSize: 34, lineHeight: 1.15 }} />
        <span className="text-[15px] font-bold c-sub">{from ? from.currency || "" : ""}</span></div>
      {type !== "transfer" ? <div><p className={U.label + " m-0 mb-1.5"}>{tr("Category")}</p>
        <div className="flex flex-wrap gap-1.5" data-testid="add-cats">{cats.map((c) => <button key={c.id} onClick={() => setCat(c.id)} className={pill(cat === c.id)} data-testid={"add-cat-" + c.id}><span className="me-1">{c.emoji}</span>{c.name}</button>)}</div></div> : null}
      <div><p className={U.label + " m-0 mb-1.5"}>{type === "transfer" ? tr("From§account") : tr("Account")}</p>
        <div className="flex flex-wrap gap-1.5" data-testid="add-accounts">{accs.map((a) => <button key={a.id} onClick={() => { setAccount(a.id); if (toAccount === a.id) setTo(""); }} className={pill(account === a.id)} data-testid="add-account"><span className="me-1">{a.emoji}</span>{a.name}</button>)}
          {!accs.length ? <span className="text-[13px] c-sub">{tr("No account yet — add one in Accounts.")}</span> : null}</div></div>
      {type === "transfer" ? <div><p className={U.label + " m-0 mb-1.5"}>{tr("To§account")}</p>
        <div className="flex flex-wrap gap-1.5">{tos.map((a) => <button key={a.id} onClick={() => setTo(a.id)} className={pill(toAccount === a.id)} data-testid="add-to-account"><span className="me-1">{a.emoji}</span>{a.name}</button>)}
          {!tos.length ? <span className="text-[13px] c-sub">{tr("You need a second account in the same currency.")}</span> : null}</div></div> : null}
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={U.inp + " !w-auto"} dir="ltr" data-testid="add-date" />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("Note (optional)")} className={U.inp} dir="auto" data-testid="add-note" /></div>
      {type !== "transfer" ? <div className="flex items-center gap-2.5" data-testid="add-receipt">
        <input ref={photoRef} type="file" accept="image/*" className="hidden" data-testid="add-receipt-input" onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; onReceipt(f); }} />
        {photo ? <><img src={photo} alt={tr("Receipt")} className="w-14 h-14 rounded-[12px] object-cover border border-[var(--c-ln)]" data-testid="add-receipt-thumb" />
          <span className="flex-1 min-w-0 text-[13px] font-bold">{tr("Receipt added")}{readLine ? <span className="block text-[12px] font-semibold c-sub" data-testid="add-receipt-read">{readLine}</span> : null}</span>
          <button onClick={() => { setPhoto(null); setReadLine(""); }} className="min-h-[40px] px-3 rounded-[12px] border border-[var(--c-ln)] text-[12.5px] font-bold" data-testid="add-receipt-remove">{tr("Remove")}</button></>
          : <button onClick={() => photoRef.current && photoRef.current.click()} className="min-h-[44px] px-3.5 rounded-[12px] border border-dashed border-[var(--c-acc)] text-[var(--c-acc)] text-[13.5px] font-extrabold inline-flex items-center gap-2" data-testid="add-receipt-btn">📷 {tr("Add a receipt")}</button>}
      </div> : null}
      {err ? <p className="m-0 text-[13px] font-bold text-[var(--c-neg)]" data-testid="add-err">{err}</p> : null}
      <button onClick={save} className={U.btnP + " w-full"} data-testid="add-save"><Check size={17} />{tr("Save")}</button>
    </div></div>;
}

// v8.0: what a page needs to draw its own header and cards (used by money-sheets-ui.jsx)
export { Head as MoneyHead, Card as MoneyCard };
// ---- More ----------------------------------------------------------------------------------------------------------------------------
export function MoreSheet({ open, onClose }) {
  // v7.9 (Ali): Notes left Money (its notes were copied into Mind). v9.1: the "Invoices → Business → Books" line is gone (Business is archived)
  const items = [["automations", "Automations", Zap, "When money comes in or goes out, do something by itself"], ["home", "Full ledger", BookOpen, "Every entry, edit or delete"], ["split", "Split with anyone", Users, "A trip or a flat: who paid what, and who pays whom"], ["salary", "Salary plan", BookOpen, "Where the salary goes, ticked as you pay"], ["settings", "Ledger settings", Settings, "Currency, categories, budgets, backup"],
    ["share", "Share with family", Users, "One account or all of Money, with the people you choose"]];   // v9.3 (Ali picked D4 — A and B)
  return <div className="calm fixed inset-0 z-[80] bg-black/55 flex flex-col justify-end lg:items-center lg:justify-center" onClick={onClose} data-testid="money-more-sheet">
    <div onClick={(e) => e.stopPropagation()} className="bg-[var(--c-surf)] text-[var(--c-ink)] rounded-t-[20px] lg:rounded-[20px] w-full lg:max-w-md p-3 pb-5" style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}>
      <div className="flex items-center gap-2 px-1 pb-1"><p className="flex-1 text-[17px] font-black m-0">{tr("More")}</p>
        <button onClick={onClose} aria-label={tr("Close")} className="w-10 h-10 rounded-full grid place-items-center c-sub"><X size={18} /></button></div>
      {items.map(([id, l, Ic, sub]) => <button key={id} onClick={() => open(id)} data-testid={id === "home" ? "money-open-ledger" : "money-more-" + id}
        className="w-full text-start flex items-center gap-3 min-h-[56px] px-2 rounded-[20px] hover:bg-[var(--c-bg)]">
        <span className="w-10 h-10 rounded-[12px] grid place-items-center bg-[var(--c-soft)] text-[var(--c-acc)] shrink-0"><Ic size={18} /></span>
        <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-bold">{tr(l)}</span><span className="block text-[12px] c-sub">{tr(sub)}</span></span>
        <ChevronRight size={17} className="c-sub rtl:rotate-180" /></button>)}
    </div></div>;
}

// ---- Accounts ----------------------------------------------------------------------------------------------------------------------------
export function AccountsPane({ L, wide, openLedger, saveFile }) {
  const [rep, setRep] = useState(false);
  const a = useMemo(() => accountsPage(L, { ar: ar() }), [L]);
  const cur = a.cur;
  if (rep) return <div className="space-y-3" data-testid="money-accounts-report">
    <Head title={tr("Accounts report")} back={() => setRep(false)} right={saveFile ? <button className={U.btnS + " h-10! min-h-[40px]!"} onClick={() => saveFile("accounts-" + isoDay(Date.now()) + ".csv", csvOf([[tr("Account"), tr("Currency"), tr("Balance"), tr("In this month"), tr("Out this month")], ...a.money.map((x) => [x.name, x.currency, x.balance, x.in, x.out])]), "text/csv")} data-testid="money-accounts-csv"><Download size={14} />CSV</button> : null} />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <Tile label={tr("Balance")} value={amt(a.balance, cur)} tone={a.balance < 0 ? "neg" : undefined} testid="acc-rep-balance" />
      <Tile label={tr("In this month")} value={amt(a.monthIn, cur)} tone="pos" />
      <Tile label={tr("Out this month")} value={amt(a.monthOut, cur)} tone="neg" />
      <Tile label={tr("Accounts")} value={String(a.money.length + a.other.length)} sub={a.other.length ? T("{n} gold, silver or livestock", { n: a.other.length }) : null} />
    </div>
    <Card title={T("Balance at the end of each month ({c})", { c: cur })} testid="acc-rep-trend">
      <Bars rows={a.trend.map((x, i) => ({ ...x, hi: i === a.trend.length - 1, pos: Math.max(0, x.balance), neg: Math.max(0, -x.balance) }))} bars={[{ key: "pos", color: C1 }, { key: "neg", color: C2 }]} label={(r) => monthLabel(r.key)} height={150} /></Card>
    <Card title={tr("This month by account")} testid="acc-rep-table">
      {a.money.map((x) => <div key={x.id} className="grid grid-cols-[1fr_auto_auto] gap-3 items-center text-[13.5px] py-2 border-t border-[var(--c-ln)] first:border-t-0">
        <span className="truncate font-semibold" dir="auto">{x.emoji} {x.name}</span><span className="tabular-nums text-[var(--c-pos)]" dir="ltr">+{fmt(x.in)}</span><span className="tabular-nums text-[var(--c-neg)]" dir="ltr">−{fmt(x.out)}</span></div>)}
    </Card>
  </div>;
  return <div className="space-y-3" data-testid="money-accounts">
    <Head title={tr("Accounts")} right={<button className={U.btnS + " h-10! min-h-[40px]!"} onClick={() => openLedger("add-account")} data-testid="money-accounts-add"><Plus size={15} />{tr("Account")}</button>} />
    <div className={U.card + " p-4"} data-testid="acc-total"><p className="text-[12px] font-bold c-sub m-0">{tr("All your money")}</p>
      <b className={"block text-[30px] font-black tabular-nums tracking-tight " + (a.balance < 0 ? "text-[var(--c-neg)]" : "")} dir="ltr">{amt(a.balance, cur)}</b>
      {a.totals.filter((x) => x.currency !== cur).map((x) => <span key={x.currency} className="me-3 text-[13px] font-bold c-sub tabular-nums" dir="ltr">{amt(x.balance, x.currency)}</span>)}</div>
    <div className={wide ? "grid grid-cols-2 gap-3" : "space-y-3"}>
      <Card title={tr("Money accounts")}>
        {a.money.map((x) => <Row key={x.id} icon={x.emoji} title={x.name} sub={x.last ? T("{n} entries · last {d}", { n: x.count, d: dayLabel(x.last) }) : tr("No entries yet")} end={amt(x.balance, x.currency)} tone={x.balance < 0 ? "neg" : undefined} onClick={() => openLedger("account:" + x.id)} testid="acc-row" />)}
        {!a.money.length ? <p className="text-[13px] c-sub m-0 py-2">{tr("No account yet.")}</p> : null}
      </Card>
      {a.other.length ? <Card title={tr("Gold, silver & livestock")}>
        {a.other.map((x) => <Row key={x.id} icon={x.emoji} title={x.name} sub={x.unit} end={fmt(x.balance) + " " + (x.kind === "herd" ? tr("head") : tr("g"))} onClick={() => openLedger("account:" + x.id)} testid="acc-row-other" />)}</Card> : null}
    </div>
    <SeeAll testid="money-accounts-open-report" onClick={() => setRep(true)} title={tr("See all → Accounts report")} sub={tr("Balance month by month, money in and out of each account")} cta={tr("Report")} />
  </div>;
}

// ---- Bills -------------------------------------------------------------------------------------------------------------------------------
const whenText = (b) => b.next == null ? "" : b.late ? T("late since {d}", { d: dayLabel(b.next) }) : b.daysTo === 0 ? tr("today") : b.daysTo === 1 ? tr("tomorrow") : b.daysTo < 8 ? T("in {n} days", { n: b.daysTo }) : dayLabel(b.next);
export function BillsPane({ L, wide, openLedger, saveFile }) {
  const [rep, setRep] = useState(false);
  const b = useMemo(() => billsPage(L, { ar: ar() }), [L]);
  const cur = b.cur;
  if (rep) return <div className="space-y-3" data-testid="money-bills-report">
    <Head title={tr("Bills report")} back={() => setRep(false)} right={saveFile ? <button className={U.btnS + " h-10! min-h-[40px]!"} onClick={() => saveFile("bills-" + isoDay(Date.now()) + ".csv", csvOf([[tr("Bill"), tr("Amount"), tr("How often"), tr("Next"), tr("A month")], ...b.list.map((x) => [x.name, x.amount, tr(FREQ[x.freq] || x.freq), x.next || "", x.monthly])]), "text/csv")} data-testid="money-bills-csv"><Download size={14} />CSV</button> : null} />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <Tile label={tr("Bills a month")} value={amt(b.monthly, cur)} testid="bills-rep-monthly" />
      <Tile label={tr("Paid this month")} value={amt(b.paidThisMonth, cur)} />
      <Tile label={tr("Due in 7 days")} value={amt(b.dueTotal, cur)} tone={b.late ? "warn" : undefined} pill={b.late ? T("{n} late", { n: b.late }) : null} />
      <Tile label={tr("Bills")} value={String(b.list.length)} />
    </div>
    <Card title={T("What bills cost each month ({c})", { c: cur })} testid="bills-rep-chart">
      <Bars rows={b.months.map((x, i) => ({ ...x, hi: i === b.months.length - 1 }))} bars={[{ key: "out", color: C1 }]} hiColor={C2} label={(r) => monthLabel(r.key)} height={150} /></Card>
    <Card title={tr("Paid this month")} testid="bills-rep-paid">
      {b.paid.length ? b.paid.map((x) => <div key={x.id} className="flex justify-between gap-3 text-[13.5px] py-2 border-t border-[var(--c-ln)] first:border-t-0"><span className="truncate" dir="auto">{x.name} · <span className="c-sub">{dayLabel(x.date)}</span></span><b className="tabular-nums" dir="ltr">{fmt(x.amount)}</b></div>)
        : <p className="text-[13px] c-sub m-0">{tr("Nothing paid yet this month.")}</p>}</Card>
  </div>;
  return <div className="space-y-3" data-testid="money-bills">
    <Head title={tr("Bills")} right={<button className={U.btnS + " h-10! min-h-[40px]!"} onClick={() => openLedger("add-bill")} data-testid="money-bills-add"><Plus size={15} />{tr("Bill")}</button>} />
    <div className="grid grid-cols-2 gap-2.5">
      <Tile label={tr("Bills a month")} value={amt(b.monthly, cur)} sub={b.list.length === 1 ? tr("1 bill") : T("{n} bills", { n: b.list.length })} testid="bills-monthly" />
      <Tile label={tr("Due in 7 days")} value={amt(b.dueTotal, cur)} tone={b.late ? "warn" : undefined} pill={b.late ? T("{n} late", { n: b.late }) : null} sub={b.due7.length === 1 ? tr("1 bill") : T("{n} bills", { n: b.due7.length })} testid="bills-due" />
    </div>
    <Card title={tr("Coming up")} testid="bills-list">
      {b.list.map((x) => <Row key={x.id} icon={x.emoji} title={x.name} sub={tr(FREQ[x.freq] || x.freq) + (x.account ? " · " + x.account : "")} end={amt(x.amount, x.currency)} endSub={whenText(x)} tone={x.late ? "warn" : undefined} onClick={() => openLedger("bill:" + x.id)} testid="bill-row" />)}
      {!b.list.length ? <p className="text-[13px] c-sub m-0 py-2" data-testid="bills-empty">{tr("No bills yet — add rent, internet, school fees… and Attune posts them on their day.")}</p> : null}
    </Card>
    <SeeAll testid="money-bills-open-report" onClick={() => setRep(true)} title={tr("See all → Bills report")} sub={tr("What bills cost each month, and what was paid")} cta={tr("Report")} />
  </div>;
}

// ---- Zakāt ---------------------------------------------------------------------------------------------------------------------------
/* v9.2 (Ali, 4 Nov 2026: "make sure the zakat is complete and has everything from the past"): the parts of the old ledger's Zakāt tab
   Attune's page did not show yet — Ramadan (Zakāt al-Fiṭr), the one question about debts, each pool on its own, livestock with its
   own ḥawl, paid vs due, "Close this Zakāt year", the closed years with their certificate, and the disclaimer. Every figure is the
   ledger's own (snapshot → zakat.more); Attune only shows it and sends the person's choices back (runDo). */
const POOL = { cash: ["💵", "Cash"], gold: ["🥇", "Gold"], silver: ["⚪", "Silver"] };
const LIVE_EMOJI = { camels: "🐪", cattle: "🐄", sheep: "🐑" };
const animalLine = (owed) => { const o = Array.isArray(owed) && Array.isArray(owed[0]) && Array.isArray(owed[0][0]) ? owed[0] : owed;
  return (o || []).map(([n, k]) => n + " × " + ((ANIMALS[k] || [k, k])[ar() ? 1 : 0])).join(" + "); };
export function ZakatMore({ more, cur, runDo, openLedger, flash }) {
  const [busy, setBusy] = useState("");
  if (!more) return null;
  const go = async (op, args, okMsg) => { if (!runDo || busy) return null; setBusy(op); try { const r = await runDo(op, args || {}); if (r && r.ok && okMsg && flash) flash(okMsg); return r; } finally { setBusy(""); } };
  const cert = async (h) => { const r = await go("zakat-cert", { id: h.id }); if (r && r.ok && r.html) await sharePdf({ html: r.html, name: "Zakat-Certificate-" + h.date, flash }); };
  const close = () => { if (window.confirm(tr("Close this Zakāt year? Its payments become one closed year with a certificate, and a new Zakāt year starts today."))) go("zakat-close", {}, tr("Closed — the certificate is under Closed years")); };
  return <>
    {more.ramadan ? <button onClick={() => openLedger("zakat-calc:fitr")} className={U.card + " w-full p-4 text-start flex items-center gap-3 border-[var(--c-acc)]!"} data-testid="zakat-ramadan">
      <span className="text-[22px]">🌙</span><span className="flex-1 min-w-0"><b className="block text-[14.5px]">{tr("Ramadan is here — Zakāt al-Fiṭr is due before the Eid prayer")}</b>
        <span className="block text-[12.5px] c-sub">{tr("Work it out")} ›</span></span></button> : null}
    {more.debtQuestion ? <Card title={tr("One question before your Zakāt is worked out")} testid="zakat-debt-q">
      <p className="m-0 mb-2 text-[13px] c-sub leading-relaxed">{T("You owe {a}. Scholars differ on whether a debt is taken off the wealth you pay Zakāt on. It is your choice — until you choose, nothing is taken off.", { a: amt(more.debtQuestion.owed, cur) })}</p>
      <div className="space-y-2">{(more.debtQuestion.policies || []).map((p) => <button key={p.id} disabled={!!busy} onClick={() => go("zakat-debtpolicy", { policy: p.id }, tr("Saved"))} data-testid={"zakat-debt-" + p.id}
        className="w-full text-start rounded-[14px] border border-[var(--c-ln)] bg-[var(--c-bg)] p-3 min-h-[52px]"><b className="block text-[14px]" dir="auto">{p.name}</b><span className="block text-[12px] c-sub leading-snug" dir="auto">{p.who}</span></button>)}</div>
    </Card> : null}
    {more.pools && more.pools.length ? <Card title={tr("Each on its own")} testid="zakat-pools">
      {more.pools.map((p) => <div key={p.pool} className="py-2.5 border-t border-[var(--c-ln)] first:border-t-0" data-testid={"zakat-pool-" + p.pool}>
        <div className="flex items-center justify-between gap-2"><b className="text-[14px]">{POOL[p.pool][0]} {tr(POOL[p.pool][1])}</b>
          <span className={U.tag(p.isDue ? "amber" : "gray")}>{p.isDue ? tr("Due now") : p.below ? tr("Below the niṣāb") : p.due ? T("due {d}", { d: dayLabel(p.due) }) : tr("Not due yet")}</span></div>
        <p className="m-0 text-[12.5px] c-sub tabular-nums" dir="auto">{p.isDue || (!p.below && p.amount) ? T("Zakāt {a} · 2.5% of {b}", { a: amt(p.amount, cur), b: amt(p.val, cur) }) : p.pool === "cash" ? T("Niṣāb {a}", { a: amt(p.N, cur) }) : T("{n} g of {m} g", { n: p.units, m: p.N })}</p></div>)}
    </Card> : null}
    {more.livestock && more.livestock.length ? <Card title={tr("Livestock Zakāt")} testid="zakat-livestock">
      {more.livestock.map((a, i) => <div key={i} className="flex items-start gap-2.5 py-2.5 border-t border-[var(--c-ln)] first:border-t-0" data-testid="zakat-live-row">
        <span className="text-[20px]">{LIVE_EMOJI[a.kind] || "🐑"}</span>
        <span className="flex-1 min-w-0"><b className="block text-[14px]" dir="auto">{a.name} · <span className="tabular-nums">{T("{n} head", { n: a.count })}</span></b>
          <span className={"block text-[12.5px] " + (a.isDue ? "font-extrabold text-[var(--c-warn)]" : "c-sub")} dir="auto">
            {!a.grazing ? tr("Not free-grazing — no Zakāt on them") : a.below ? T("Below the niṣāb ({n} head)", { n: a.N }) : a.isDue ? T("Due now: {x}", { x: animalLine(a.owed) }) : T("Its ḥawl is running — due {d} (in {n} days)", { d: dayLabel(a.due), n: a.daysLeft })}</span></span></div>)}
    </Card> : null}
    {more.dueNow > 0 || more.paid > 0 ? <Card title={tr("Paid vs due")} testid="zakat-distribution">
      {more.dueNow > 0 ? <div className="c-bar my-1.5" aria-hidden="true"><i style={{ width: Math.min(100, Math.round(more.paid / more.dueNow * 100)) + "%", background: more.remaining <= 0 ? "var(--c-pos)" : undefined }} /></div> : null}
      <div className="flex justify-between gap-2 text-[13px]"><span className="c-sub">{tr("Paid so far")} <b className="text-[var(--c-ink)] tabular-nums" dir="ltr">{amt(more.paid, cur)}</b></span>
        {more.dueNow > 0 ? (more.remaining > 0 ? <span className="c-sub">{tr("Still to pay")} <b className="text-[var(--c-warn)] tabular-nums" dir="ltr" data-testid="zakat-remaining">{amt(more.remaining, cur)}</b></span>
          : <b className="text-[var(--c-pos)]" data-testid="zakat-fully-paid">{tr("Fully paid — may Allah accept it")}</b>) : null}</div>
      <button onClick={close} disabled={!!busy} className={U.btnS + " w-full mt-3"} data-testid="zakat-close-year">{busy === "zakat-close" ? tr("Saving…") : tr("Close this Zakāt year")}</button>
    </Card> : null}
    <Card title={tr("Closed years")} testid="zakat-history">
      {(more.history || []).map((h) => <div key={h.id} className="flex items-center gap-2 py-2.5 border-t border-[var(--c-ln)] first:border-t-0" data-testid="zakat-history-row">
        <span className="flex-1 min-w-0"><b className="block text-[14px] tabular-nums" dir="ltr">{amt(h.paid, h.currency)}</b>
          <span className="block text-[12px] c-sub">{dayLabel(h.date)}{h.hijri ? " · " + h.hijri : ""}{h.due ? " · " + T("due {d}", { d: amt(h.due, h.currency) }) : ""}</span></span>
        <button onClick={() => cert(h)} disabled={!!busy} className={U.btnS + " shrink-0"} data-testid="zakat-cert">{tr("Zakāt certificate")}</button></div>)}
      {!(more.history || []).length ? <p className="m-0 text-[13px] c-sub py-1">{tr("No closed year yet — when you finish paying a year's Zakāt, close it here and keep its certificate.")}</p> : null}
    </Card>
    {/* the old tab's closing note (the ledger's own words), in the person's language */}
    <p className="m-0 px-1 text-[11.5px] c-sub leading-relaxed" dir="auto" data-testid="zakat-disclaimer">{tr("An estimate to guide you. It uses the gold nisab (85g) and 2.5% on cash, gold, silver and money owed to you — not your home, car, or work equipment. Rulings on debts and on dropping below nisab during the year differ between scholars; confirm your case with a trusted scholar.")}</p>
  </>;
}
export function ZakatPane({ L, snap, wide, openLedger, runDo, flash }) {
  const [rep, setRep] = useState(false);
  const [why, setWhy] = useState(false);
  const z = useMemo(() => zakatPage(L, snap), [L, snap]);
  const cur = (L && L.currency) || "";
  const s = z.status;
  if (rep) return <div className="space-y-3" data-testid="money-zakat-report">
    <Head title={tr("Zakāt report")} back={() => setRep(false)} />
    <div className="grid grid-cols-2 gap-2.5">
      <Tile label={tr("Paid in the last 12 months")} value={amt(z.paidYear, cur)} tone="pos" testid="zakat-rep-year" />
      <Tile label={tr("Payments recorded")} value={String(z.payments.length)} />
    </div>
    <Card title={tr("Zakāt paid each year")} testid="zakat-rep-years">
      {z.years.length ? <Bars rows={z.years.map((x, i) => ({ ...x, hi: i === z.years.length - 1 }))} bars={[{ key: "amount", color: C1 }]} label={(r) => r.year} height={140} />
        : <p className="text-[13px] c-sub m-0">{tr("No payment recorded yet.")}</p>}</Card>
    <Card title={tr("Payments")}>{z.payments.map((p) => <div key={p.id || p.date + p.amount} className="flex justify-between gap-3 text-[13.5px] py-2 border-t border-[var(--c-ln)] first:border-t-0">
      <span className="truncate" dir="auto">{dayLabel(p.date)}{p.to ? " · " + p.to : ""}</span><b className="tabular-nums" dir="ltr">{fmt(p.amount)}</b></div>)}</Card>
  </div>;
  return <div className="space-y-3" data-testid="money-zakat">
    <Head title={tr("Zakāt")} />
    <div className={U.card + " p-4 space-y-2.5"} data-testid="zakat-status">
      {!s ? <><p className="m-0 text-[14.5px] font-bold">{tr("Zakāt is worked out by the ledger's own Zakāt engine.")}</p><p className="m-0 text-[13px] c-sub">{tr("Set your madhhab and today's gold price in Zakāt settings — then the figures show here.")}</p></>
        : s.noPrice ? <p className="m-0 text-[14.5px] font-bold">{tr("Add today's gold price in Zakāt settings to see the niṣāb.")}</p>
        : <>
          <div className="flex items-start justify-between gap-2"><span className="text-[12px] font-bold c-sub">{s.due ? tr("Zakāt due") : tr("Not due yet")}</span>
            {z.hawlDays != null ? <span className={U.tag(s.due ? "amber" : "gray")}>{z.hawlDays > 0 ? T("ḥawl ends in {n} days", { n: z.hawlDays }) : tr("ḥawl complete")}</span> : null}</div>
          <b className={"block text-[30px] font-black tabular-nums tracking-tight " + (s.due ? "text-[var(--c-warn)]" : "")} dir="ltr" data-testid="zakat-amount">{s.due ? amt(s.amount, cur) : "—"}</b>
          {z.projected ? <p className="m-0 text-[13.5px] rounded-[12px] bg-[var(--c-soft)] px-3 py-2" data-testid="zakat-projected">{z.projected.above
            ? T("If your money stays as it is, you will pay about {a} on {d} ({p}% of {b}).", { a: amt(z.projected.amount, cur), d: z.projected.on ? dayLabel(z.projected.on) : tr("the end of your ḥawl"), p: +(z.projected.rate * 100).toFixed(3), b: fmt(s.base) })
            : tr("If your money stays as it is, it stays under the niṣāb — no Zakāt this year.")}</p> : null}
          {s.base != null && s.nisab != null ? <>
            <div className="flex justify-between text-[12.5px] c-sub"><span>{tr("Your zakatable wealth")} <b className="text-[var(--c-ink)] tabular-nums" dir="ltr">{fmt(s.base)}</b></span><span>{tr("Niṣāb")} <b className="text-[var(--c-ink)] tabular-nums" dir="ltr">{fmt(s.nisab)}</b></span></div>
            <div className="c-bar" aria-hidden="true"><i style={{ width: Math.min(100, s.pct || 0) + "%", background: (s.pct || 0) >= 100 ? "var(--c-warn)" : undefined }} /></div>
            <p className="m-0 text-[12px] c-sub">{T("{p}% of the niṣāb", { p: s.pct })}{z.madhhab ? " · " + tr(({ jumhur: "Most scholars", majority: "Most scholars", hanafi: "Hanafi", maliki: "Maliki", shafii: "Shafiʿi", hanbali: "Hanbali" })[z.madhhab] || z.madhhab) : ""}</p></> : null}
          {z.basis ? <button onClick={() => setWhy((v) => !v)} className="text-[13px] font-bold c-acc min-h-[36px]" data-testid="zakat-why">{why ? tr("Hide how it was worked out") : tr("How it was worked out")}</button> : null}
          {why ? <div className="text-[12.5px] leading-relaxed c-sub space-y-1" dir="auto"><p className="m-0 whitespace-pre-line">{z.basis}</p>{z.sources.map((x, i) => <p key={i} className="m-0">· {x}</p>)}</div> : null}
        </>}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button className={U.btnP} onClick={() => openLedger("zakat-settings")} data-testid="zakat-open">{tr("Zakāt settings")}</button>
        <button className={U.btnS + " h-12! min-h-[48px]!"} onClick={() => openLedger("zakat-pay")} data-testid="zakat-pay">{tr("Record a payment")}</button></div>
    </div>
    {/* v8.8 (Ali: "restore the worn gold — I don't know where it went"): what is counted, part by part, as in the old ledger */}
    {(() => { const P = (snap && snap.zakat && snap.zakat.parts) || null, Z = (L && L.zakat) || {};
      const jewOn = P ? P.jewelryOn : !!Z.jewelryZakat, jewG = P ? P.jewelryGrams : +Z.jewelryGrams || 0;
      const jewV = P ? P.jewelry : jewOn ? (+Z.jewelryGrams || 0) * ((+Z.jewelryKarat || 24) / 24) * (+Z.goldPrice || 0) : 0;
      const rows = [["💵", tr("Cash in your accounts"), P && P.cash], ["🪙", tr("Gold you keep"), P ? P.gold : null], ["💍", tr("Worn jewellery"), jewOn ? jewV : null, !jewOn],
        ["🥈", tr("Silver"), P && P.silver], ["🤝", tr("Money people owe you"), P && P.recv], ["➖", tr("Debts deducted"), P && P.owe ? -P.owe : null]];
      return <Card title={tr("What's counted")} right={<button className="text-[13px] font-bold c-acc min-h-[36px]" onClick={() => openLedger("zakat-settings")} data-testid="zakat-parts-edit">{tr("Change")}</button>} testid="zakat-parts">
        {rows.map(([e, l, v, off], i) => (v != null && (v !== 0 || i === 0)) || off ? <div key={l} className="flex items-center gap-2 text-[13.5px] py-2 border-t border-[var(--c-ln)] first:border-t-0" data-testid={"zakat-part-" + i}>
          <span className="w-6 text-center">{e}</span><span className="flex-1 min-w-0">{l}{i === 2 && jewG ? <span className="c-sub text-[12px]"> · {jewG} g</span> : null}</span>
          {off ? <span className="c-sub text-[12px] text-end">{tr("Not counted — your school")}</span> : <b className="tabular-nums" dir="ltr">{amt(v, cur)}</b>}</div> : null)}
        {!jewOn ? <p className="m-0 pt-1 text-[12px] c-sub">{tr("Worn jewellery is counted in the Hanafi school. To count it, turn it on in Zakāt settings → Gold and silver you own.")}</p> : null}
        {s && s.base != null ? <div className="flex justify-between text-[14px] font-extrabold pt-2 border-t-2 border-[var(--c-ln)]"><span>{tr("Your zakatable wealth")}</span><b className="tabular-nums" dir="ltr">{amt(s.base, cur)}</b></div> : null}
      </Card>; })()}
    <ZakatMore more={snap && snap.zakat && snap.zakat.more} cur={cur} runDo={runDo} openLedger={openLedger} flash={flash} />
    {/* v8.7 (Ali: "where is the gold rate, auto-updating for each country?"): today's price, updated by itself twice a day */}
    {L && L.zakat && L.zakat.goldPrice ? <div className={U.card + " p-4 flex items-center gap-3"} data-testid="zakat-gold">
      <span className="text-[22px]">🪙</span>
      <div className="flex-1 min-w-0"><p className="m-0 text-[12px] font-bold c-sub">{tr("Gold today (24k, 1 g)")}</p>
        <b className="block text-[18px] font-black tabular-nums" dir="ltr">{amt(L.zakat.goldPrice, cur)}</b>
        <p className="m-0 text-[11.5px] c-sub">{L.zakat.goldPriceUpdated ? T("updated by itself {t} · twice a day", { t: dayLabel(new Date(L.zakat.goldPriceUpdated).toISOString().slice(0, 10)) }) : tr("typed by hand — choose your country in Zakāt settings for the live price")}</p></div>
      <button className={U.btnS} onClick={() => openLedger("zakat-settings")} data-testid="zakat-gold-change">{tr("Change")}</button></div> : null}
    {/* v8.7 (Ali: "and the other zakat calculators, restore them all") */}
    <Card title={tr("More Zakāt calculators")} testid="zakat-calcs">
      <div className="grid grid-cols-2 gap-2">{ZC_KINDS.map(([k, e, en, a]) => <button key={k} onClick={() => openLedger("zakat-calc:" + k)} className="min-h-[52px] rounded-[16px] border border-[var(--c-ln)] bg-[var(--c-bg)] px-3 flex items-center gap-2 text-start text-[13.5px] font-bold" data-testid={"zakat-calc-" + k}><span className="text-[20px]">{e}</span>{getLang() === "ar" ? a : tr(en)}</button>)}</div>
    </Card>
    {/* v8.8 (Ali: "the Zakāt rulings for everything, like in the old app") */}
    <button onClick={() => openLedger("zakat-rulings")} className="w-full min-h-[52px] rounded-[16px] border border-[var(--c-ln)] bg-[var(--c-surf)] px-4 flex items-center justify-between gap-2 text-start" data-testid="zakat-rulings-open">
      <span><b className="block text-[14px]">📖 {tr("Zakāt rulings & sources")}</b><span className="block text-[12px] c-sub">{tr("Niṣāb, the year, the rate, livestock, crops, jewellery, the eight recipients — with the evidence")}</span></span><span className="c-acc text-[18px]">›</span></button>
    <Card title={tr("Paid")} right={<span className="text-[12.5px] font-bold c-sub tabular-nums">{T("last 12 months: {a}", { a: amt(z.paidYear, cur) })}</span>} testid="zakat-paid">
      {z.payments.slice(0, 4).map((p) => <Row key={p.id || p.date + p.amount} icon="☪" title={p.to || tr("Zakāt")} sub={dayLabel(p.date)} end={amt(p.amount, cur)} onClick={() => openLedger("home")} testid="zakat-row" />)}
      {!z.payments.length ? <p className="text-[13px] c-sub m-0 py-2">{tr("No payment recorded yet.")}</p> : null}</Card>
    <SeeAll testid="money-zakat-open-report" onClick={() => setRep(true)} title={tr("See all → Zakāt report")} sub={tr("What you paid each year, every payment")} cta={tr("Report")} />
  </div>;
}
