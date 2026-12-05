/* ---- v6.27: the Deadline Radar page (design A "Calm") — see deadlines.js ---------------------------------------------------
   Automatic first: payment/app notifications are read by themselves (runAutoRadar at app open and on every return; the sure
   ones are added and reminded, the others wait here as suggestions). Then three ways in by hand: scan a receipt or document
   (the phone reads it), paste or type a sentence, or "Add by hand" (a form). Each item gets a reminder before its deadline;
   "Cancelled it" / "Returned it" / "Claimed" count in the Guardian's honest "saved" counter.
   Free: 3 active deadlines; Pro: as many as you like, plus the receipt vault. Tests: tests/e2e_v727radar.py.            */
import { readBankCard, cardTitle } from "./bankcard.js";
import { showDay } from "./when.js";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { choosePhoto } from "./photopick.js";
import { readMrz } from "./mrz.js";
import { findIds, decodeId } from "./egid.js";
import { checkPhoto, ADVICE } from "./photoquality.js";
import { Radar, Camera, ClipboardPaste, Plus, Search, Trash2, Check, X, Bell, Crown, FileText, ChevronDown } from "lucide-react";
import { tr, getLang, dateLocale } from "./i18n.js";
import { DocPhotos, DocDetails, DocCover, coverNote } from "./docs-ui.jsx";
import * as D from "./deadlines.js";
import { homeCurrency, dateOrder } from "./locale.js";
import { loadGuardian, saveGuardian, markSaved, savedTotals } from "./guardian.js";
import { fmt } from "./money-calm.js";
import * as O from "./owed.js";
import { openOwed } from "./owed-ui.jsx";
import { payReader, openAccess, RestrictedHelp } from "./paylog-ui.jsx";
import { LEFT, RIGHT, DeskEmpty } from "./desk.jsx";
import * as U from "./ui-kit.jsx";

// v9.9.4 (Ali: "why is the date like that" — 2030-08-03): a date reads like a date, in the phone's language ("3 Aug 2030")
const niceDate = (d) => showDay(d);   // v10.9.20 review: one date style everywhere (when.js)
const KIND_LABEL = { trial: "Free trial", renewal: "Renewal", return: "Return window", warranty: "Warranty", expiry: "Document expiry", other: "Other" };
const DOC_LABEL = { passport: "Passport", visa: "Visa", licence: "Driving licence", id: "ID card", insurance: "Insurance", registration: "Car registration", card: "Bank card" };
const DONE_ACTS = { trial: [["cancelled", "Cancelled it"], ["kept", "Keep it"]], renewal: [["cancelled", "Cancelled it"], ["renewed", "Let it renew"]],
  return: [["returned", "Returned it"], ["kept", "Keep it"]], warranty: [["claimed", "Claimed"], ["kept", "Ended"]], expiry: [["renewed", "Renewed it"]], other: [["kept", "Done"]] };
// v6.27 computer layout A: a narrower left panel here, so the deadlines on the right fit two cards side by side
const PANES_N = "lg:grid lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] lg:gap-6 lg:items-start";
const opts = () => ({ now: Date.now(), home: homeCurrency(), order: dateOrder() });

// ---- receipt photos: kept on the phone in IndexedDB (never in the backup text, never online) ----
const PDB = "attune-radar", PST = "photos";
function pdb() { return new Promise((ok, no) => { try { const r = indexedDB.open(PDB, 1); r.onupgradeneeded = () => r.result.createObjectStore(PST); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } }); }
export async function putPhoto(key, dataUrl) { try { const db = await pdb(); await new Promise((ok) => { const t = db.transaction(PST, "readwrite"); t.objectStore(PST).put(dataUrl, key); t.oncomplete = ok; t.onerror = ok; }); } catch (e) {} }
async function getPhoto(key) { try { const db = await pdb(); return await new Promise((ok) => { const r = db.transaction(PST).objectStore(PST).get(key); r.onsuccess = () => ok(r.result || ""); r.onerror = () => ok(""); }); } catch (e) { return ""; } }
async function delPhoto(key) { try { const db = await pdb(); db.transaction(PST, "readwrite").objectStore(PST).delete(key); } catch (e) {} }
/** A picture file → a JPEG data URL no wider than 1400 px (small enough to keep, sharp enough to read). */
function shrink(file) {
  return new Promise((ok, no) => {
    const fr = new FileReader();
    fr.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 1400 / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL("image/jpeg", 0.8)); }; img.onerror = () => ok(fr.result); img.src = fr.result; };
    fr.onerror = () => no(fr.error); fr.readAsDataURL(file);
  });
}

// ---- automatic: notifications → deadlines (app open, every return) ----
/** Adds the sure deadlines found in the phone's notifications (a trial or renewal with its date, from the notification
 *  itself), schedules their reminders, and keeps the rest as suggestions. Respects the Free limit. → how many were added. */
export function runAutoRadar(N, { pro, remind } = {}) {
  if (!N || !N.payQueue) return 0;
  let q = []; try { q = JSON.parse(N.payQueue() || "[]"); } catch (e) {}
  let data = D.loadRadar();
  const found = D.fromNotifications(q, data.seen, opts());
  if (!found.length) return 0;
  let added = 0;
  for (const f of found) {
    const active = data.items.filter((x) => x.status !== "done").length;
    if (f.confidence !== "high" || (!pro && active >= D.FREE_LIMIT) || f.date < D.isoDay(Date.now())) continue;
    const r = D.addDeadline(data, { ...f, source: "notification" });
    data = D.markSeen(r.data, [f.nid]);
    if (!r.dup) { added++; const rem = D.radarReminder(r.item); if (rem && remind) remind(rem); }
  }
  D.saveRadar(data);
  if (added) { try { localStorage.setItem("attune:radar:auto", String(added + (+localStorage.getItem("attune:radar:auto") || 0))); } catch (e) {} }
  return added;
}

/** The form: an item to check or edit, or a new one by hand. */
function Form({ init, onSave, onCancel, photo, live, onPatch, unlock }) {
  const [f, setF] = useState(() => ({ kind: "trial", title: "", date: "", amount: "", currency: homeCurrency(), doc: "", note: "", ...init, amount: init && init.amount ? String(init.amount) : "" }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const field = U.inp;
  const st = undefined;
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(f.date);
  return (
    <div className={U.cardPad + " space-y-2.5"} data-testid="radar-form">
      <div className="flex flex-wrap gap-1.5">
        {Object.keys(KIND_LABEL).map((k) => <button key={k} onClick={() => set("kind", k)} className={U.chip(f.kind === k)} aria-pressed={f.kind === k} data-testid={"radar-kind-" + k}>{tr(KIND_LABEL[k])}</button>)}
      </div>
      {f.kind === "expiry" ? (
        <select value={f.doc} onChange={(e) => { set("doc", e.target.value); if (!f.title && e.target.value) set("title", tr(DOC_LABEL[e.target.value])); }} className={field} style={st} data-testid="radar-doc">
          <option value="">{tr("Which document?")}</option>
          {Object.keys(DOC_LABEL).map((k) => <option key={k} value={k}>{tr(DOC_LABEL[k])}</option>)}
        </select>) : null}
      <input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={tr("What is it? (Netflix, the TV, my passport…)")} className={field} style={st} dir="auto" data-testid="radar-title" />
      <label className="block space-y-1"><span className={U.label}>{f.kind === "trial" ? tr("Trial ends on") : f.kind === "renewal" ? tr("Renews on") : f.kind === "return" ? tr("Last day to return") : f.kind === "warranty" ? tr("Warranty ends on") : f.kind === "expiry" ? tr("Expires on") : tr("Date")}</span>
        <input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} className={field} style={st} data-testid="radar-date" /></label>
      <div className="flex gap-2">
        <input value={f.amount} onChange={(e) => set("amount", e.target.value.replace(/[^\d.,]/g, ""))} inputMode="decimal" placeholder={tr("Amount (optional)")} className={field} style={st} data-testid="radar-amount" />
        <input value={f.currency} onChange={(e) => set("currency", e.target.value.toUpperCase().slice(0, 3))} className={field + " max-w-[5.5rem]"} style={st} aria-label={tr("Currency")} />
      </div>
      <input value={f.note} onChange={(e) => set("note", e.target.value)} placeholder={tr("Note (optional): order number, where to cancel…")} className={field} style={st} dir="auto" />
      {photo ? <img src={photo} alt="" className="max-h-28 rounded-[12px] border border-[var(--c-ln)]" /> : null}
      {/* R3 (Ali, 10 Nov: "the additional things in the edit"): photos and details are added, locked and timed here, not on the card */}
      {live && onPatch ? <div className="space-y-1 pt-1" data-testid="radar-form-extras">
        <span className={U.label}>{tr("Photos")}</span><DocPhotos x={live} onPatch={onPatch} />
        <span className={U.label + " block pt-1.5"}>{tr("Details")}</span><DocDetails x={{ ...live, doc: f.doc || live.doc }} onPatch={onPatch} unlock={unlock} /></div> : null}
      <div className="flex gap-2 pt-1">
        <button className={U.btnP} disabled={!okDate || !f.title.trim()} onClick={() => onSave({ ...f, amount: parseFloat(String(f.amount).replace(",", ".")) || 0, title: f.title.trim() })} data-testid="radar-save">{tr("Save and remind me")}</button>
        <button className={U.btnS} onClick={onCancel}>{tr("Cancel")}</button>
      </div>
    </div>);
}

function Item({ x, onDone, onEdit, onDelete, onPatch, unlock }) {
  const [renew, setRenew] = useState("");
  const left = D.daysLeft(x), [img, setImg] = useState(""), [kit, setKit] = useState(false), [copied, setCopied] = useState(false), [more, setMore] = useState(false);
  const K = kit ? D.cancelKit(x, getLang() === "ar" ? "ar" : "en") : null;
  const when = left < 0 ? tr("{n} days ago", { n: -left }) : left === 0 ? tr("today") : left === 1 ? tr("tomorrow") : left < 60 ? tr("in {n} days", { n: left }) : left < 730 ? tr("in {n} months", { n: Math.round(left / 30.4) }) : tr("in {n} years", { n: Math.round(left / 365) });
  const tone = x.status === "done" ? "gray" : left <= 2 ? "red" : left <= D.alertDays(x) ? "amber" : "green";
  // R3 (Ali picked, 10 Nov 2026): a document (ID, passport, visa, licence, bank card…) looks like the real card; the rest keep the list card
  const isDoc = x.kind === "expiry";
  const paper = isDoc || (!["trial", "renewal", "return", "warranty"].includes(x.kind) && /passport|licen[cs]e|\bID\b|identity|visa|insurance|registration|residen|permit|جواز|رخص|بطاق|تأشير|تاشير|إقامة|اقامة|تأمين|تامين/i.test(x.title || ""));
  const nDetails = (x.fields || []).length;
  return (
    <div className={U.cardPad} data-testid="radar-item" data-doc={isDoc ? "1" : ""}>
      {isDoc ? <DocCover x={x} title={x.title || tr(DOC_LABEL[x.doc] || KIND_LABEL[x.kind])} sub={tr("Expires {d}", { d: niceDate(x.date) })} when={x.status === "done" ? tr("done") : when} tone={tone} />
      : <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[12px] grid place-items-center bg-[var(--c-soft)] text-[var(--c-acc)] shrink-0"><Bell size={17} /></div>
        <div className="flex-1 min-w-0">
          <b className="block font-extrabold text-[14.5px]" dir="auto">{x.title || tr(KIND_LABEL[x.kind])}</b>
          <div className={"text-[12.5px] tabular-nums " + U.muted}>{[KIND_LABEL[x.kind] ? tr(KIND_LABEL[x.kind]) : "", x.doc ? tr(DOC_LABEL[x.doc] || x.doc) : "", niceDate(x.date), x.amount ? fmt(x.amount) + " " + (x.currency || "") : ""].filter(Boolean).join(" · ")}</div>
        </div>
        <span className={U.tag(tone)} data-testid="radar-when">{x.status === "done" ? tr("done") : when}</span>
      </div>}
      {x.note && !(isDoc && coverNote(x)) ? <p className={"text-[12.5px] mt-1.5 " + U.muted} dir="auto">{x.note}</p> : null}
      {/* the card only SHOWS photos and details (Show · Copy); adding, locks and times are in Edit */}
      {!isDoc ? <DocPhotos x={x} onPatch={onPatch || (() => {})} edit={false} /> : null}
      {nDetails ? (isDoc ? <button onClick={() => setMore(!more)} aria-expanded={more} className={"mt-2 min-h-[36px] inline-flex items-center gap-1 text-[12.5px] font-bold " + U.muted} data-testid="radar-details-toggle">
          <ChevronDown size={14} className={more ? "rotate-180" : ""} />{tr("Details ({n})", { n: nDetails })}</button> : null) : null}
      {nDetails && (!isDoc || more) ? <DocDetails x={x} onPatch={onPatch || (() => {})} unlock={unlock} edit={false} /> : null}
      {img ? <img src={img} alt="" className="mt-2 max-h-64 rounded-[12px] border border-[var(--c-ln)]" /> : null}
      {renew ? <div className="mt-2.5 flex flex-wrap items-end gap-2" data-testid="radar-renew-ask">
        <label className="block"><span className={"block text-[12.5px] font-bold " + U.muted}>{tr("New expiry date?")}</span>
          <input type="date" className={U.inp + " w-auto"} value={renew} onChange={(e) => setRenew(e.target.value)} data-testid="radar-renew-date" /></label>
        <button className={U.btnP} disabled={!renew || renew <= x.date} onClick={() => { onPatch && onPatch(x.id, { date: renew, status: "" }); setRenew(""); }} data-testid="radar-renew-save">{tr("Save")}</button>
        <button className={U.btnS + " " + U.muted} onClick={() => setRenew("")}>{tr("Cancel")}</button></div> : null}
      {x.status !== "done" ? (
        <div className="flex flex-wrap gap-2 mt-2.5">
          {/* v10.9.21 R5A (Ali's pick): a paper (passport, licence, ID, visa…) is RENEWED, not "done" — it asks the new expiry date and keeps the card */}
          {paper ? <button className={U.btnP} onClick={() => setRenew(renew ? "" : x.date)} aria-expanded={!!renew} data-testid="radar-renewed"><Check size={14} />{tr("Renewed")}</button>
          : (DONE_ACTS[x.kind] || DONE_ACTS.other).map(([o, l], i) => <button key={o} className={i === 0 ? U.btnP : U.btnS} onClick={() => onDone(x, o)} data-testid={"radar-" + o}>{i === 0 ? <Check size={14} /> : null}{tr(l)}</button>)}
          {D.cancelLink(x) ? <button className={U.btnS} onClick={() => window.dispatchEvent(new CustomEvent("attune-agent", { detail: { link: D.cancelLink(x), plan: null, inApp: false } }))} data-testid="radar-cancel-page">{tr("Where to cancel")}</button> : null}
          {x.kind === "trial" || x.kind === "renewal" ? <button className={U.btnS} onClick={() => setKit(!kit)} aria-expanded={kit} data-testid="radar-kit">{tr("Cancel kit")}</button> : null}
          {x.kind === "return" || x.kind === "warranty" ? <button className={U.btnS} onClick={() => openOwed({ letter: { title: x.kind === "return" ? "Return request" : "Warranty claim", text: x.kind === "return" ? O.returnLetter(x, { lang: getLang() === "ar" ? "ar" : "en" }) : O.warrantyLetter(x, { lang: getLang() === "ar" ? "ar" : "en" }) } })} data-testid="radar-letter">{tr("Write the request")}</button> : null}
          <button className={U.btnS} onClick={() => onEdit(x)} data-testid="radar-edit">{tr("Edit")}</button>
          {x.photo ? <button className={U.btnS} onClick={async () => setImg(img ? "" : await getPhoto(x.photo))} data-testid="radar-photo">{img ? tr("Hide receipt") : tr("Receipt")}</button> : null}
          <button className={U.btnS + " ms-auto w-11 px-0 " + U.muted} aria-label={tr("Delete")} onClick={() => onDelete(x)}><Trash2 size={14} /></button>
        </div>) : null}
      {/* v6.37 (M5): the cancel kit — the steps and a ready message */}
      {K ? (
        <div className="mt-2.5 rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-bg)] p-3 text-[12.5px] grid gap-2" data-testid="radar-kit-panel">
          <ol className="m-0 ps-5 grid gap-1">{K.steps.map((st, i) => <li key={i} dir="auto">{st}</li>)}</ol>
          <p className={U.muted} dir="auto" data-testid="radar-kit-msg">{K.message}</p>
          <div className="flex flex-wrap gap-2">
            <button className={U.btnP} onClick={() => { try { navigator.clipboard.writeText(K.message).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {}); } catch (e) {} }} data-testid="radar-kit-copy">{copied ? tr("Copied") : tr("Copy the message")}</button>
            {K.link ? <button className={U.btnS} onClick={() => window.dispatchEvent(new CustomEvent("attune-agent", { detail: { link: K.link, plan: null, inApp: false } }))}>{tr("Open the page")}</button> : null}
          </div>
        </div>) : null}
    </div>);
}

export function RadarPage({ pro, openPlan, flash, N, readText, ask, remind, unremind }) {
  const [data, setData] = useState(() => D.loadRadar());
  const put = (d) => setData(D.saveRadar(d));
  const patchItem = (id, patch) => put({ ...D.loadRadar(), items: D.loadRadar().items.map((y) => (y.id === id ? { ...y, ...patch } : y)) });
  const unlockFn = (a) => (N && N.vaultUnlock ? new Promise((ok, bad) => { const nc = window.__attuneNativeCall; if (!nc) return bad(new Error("no")); nc("vaultUnlock", a).then(ok, bad); }) : Promise.resolve(true));
  const [mode, setMode] = useState(null);        // null | "paste" | "form"
  const [drafts, setDrafts] = useState([]);       // found in a paste / photo, to check
  const [edit, setEdit] = useState(null);         // an item or a draft in the form
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState("");
  const [mrz, setMrz] = useState(null);
  const [egid, setEgid] = useState(null);
  const [retake, setRetake] = useState(null);   // v9.9.23 (Ali: "if the photo isn't clear, tell me to take another"): { why, file }   // v9.9.23: an Egyptian national ID number found in the photo   // v9.9.22 X1: a passport / ID read from its photo, to check and save
  const [busy, setBusy] = useState("");
  const [q, setQ] = useState("");
  // v9.9.23 N1: a person's page opened one of their dates → its form opens on it
  useEffect(() => { const go = () => { try { const id = localStorage.getItem("attune:radar:open"); if (!id) return; localStorage.removeItem("attune:radar:open");
    const it = D.loadRadar().items.find((y) => String(y.id) === id); if (it) { setEdit(it); setMode("form"); } } catch (e) {} };
    go(); window.addEventListener("attune-open-item", go); return () => window.removeEventListener("attune-open-item", go); }, []);   // (v10.9.9 B1: kept pages too)
  const fileRef = useRef(null);
  const [sugg, setSugg] = useState([]);
  const [access, setAccess] = useState(() => { try { return !!(N && N.payAccess && N.payAccess()); } catch (e) { return false; } });
  const V = D.radarView(data);
  const radarSaved = (loadGuardian().saved || []).filter((s) => s.kind === "radar").reduce((a, s) => a + s.amount, 0);
  const auto = (() => { try { return +localStorage.getItem("attune:radar:auto") || 0; } catch (e) { return 0; } })();
  const full = !pro && V.active >= D.FREE_LIMIT;

  // the notifications not added by themselves (unsure ones, or over the Free limit) → suggestions
  const scan = () => {
    try { setAccess(!!(N && N.payAccess && N.payAccess())); } catch (e) {}
    runAutoRadar(N, { pro, remind });
    const d = D.loadRadar(); setData(d);
    let qq = []; try { qq = JSON.parse((N && N.payQueue && N.payQueue()) || "[]"); } catch (e) {}
    setSugg(D.fromNotifications(qq, d.seen, opts()).filter((f) => f.date >= D.isoDay(Date.now())));
  };
  useEffect(() => {
    scan();
    // from Chat: «my Netflix trial ends on 20 November» → Watch it
    let t0 = ""; try { t0 = localStorage.getItem("attune:radar:ask") || ""; localStorage.removeItem("attune:radar:ask"); } catch (e) {}
    if (t0) { setText(t0); read(t0); }
    // (v10.9.13: the page is kept built after start — a "Watch it" from Chat comes while it is already open, so it is heard here too)
    // (…a moment later, and only if no fresh copy of the page took it first — the app may build the page again when it opens)
    let alive = true;
    const h = () => setTimeout(() => { if (!alive) return; let tx = ""; try { tx = localStorage.getItem("attune:radar:ask") || ""; if (tx) localStorage.removeItem("attune:radar:ask"); } catch (x) {} if (tx) { setText(tx); read(tx); } }, 350);
    window.addEventListener("attune-radar", h);
    const f = () => scan(); document.addEventListener("visibilitychange", f); return () => { alive = false; document.removeEventListener("visibilitychange", f); window.removeEventListener("attune-radar", h); };
  }, []);

  const saveOne = (d0, ph) => {
    if (full) { openPlan && openPlan(); return null; }
    const r = D.addDeadline(D.loadRadar(), { ...d0, photo: ph || d0.photo || "" });
    put(r.data);
    if (!r.dup) { const rem = D.radarReminder(r.item); if (rem && remind) remind(rem); }
    flash && flash(r.dup ? tr("Already on your Radar") : tr("Saved — Attune reminds you before it"));
    return r.item;
  };
  const read = async (t) => {
    let found = D.readDeadlines(t, opts());
    if (!found.length && ask) { setBusy(tr("Reading…")); try { found = D.readDeadlineModel(await ask(D.deadlineModelPrompt(t)), opts()); } catch (e) { found = []; } setBusy(""); }
    if (!found.length) { setEdit({ note: t.slice(0, 200) }); setMode("form"); flash && flash(tr("No date found — fill it in")); return; }
    setDrafts(found.map((x, i) => ({ ...x, note: x.note || "", _k: Date.now() + ":" + i }))); setMode(null);
  };
  const onPhoto = async (file, anyway) => {
    if (!file) return;
    setRetake(null); setBusy(tr("Reading the photo…"));
    let url = ""; try { url = await shrink(file); } catch (e) {}
    // the photo's quality first: blurry / dark / glare / too far → say why and ask for another (or use it anyway)
    if (url && !anyway) { const q = await checkPhoto(url); if (!q.ok) { setBusy(""); setRetake({ why: q.why, file }); return; } }
    const key = "p" + Date.now().toString(36);
    if (url) { await putPhoto(key, url); setPhoto(url); }
    let txt = "";
    try { if (readText && url) { const r = await readText(url.split(",")[1]); txt = (r && r.text) || ""; } } catch (e) {}
    setBusy("");
    // v9.9.22 X1 (Ali: "upload the photo of the passport … it fills out all info"): a passport / ID card's coded lines → every field
    const mz = txt ? readMrz(txt) : null;
    if (mz && mz.expiry) { setMrz({ ...mz, photo: key }); return; }
    const eg = txt ? findIds(txt).map((n) => decodeId(n)).find((x) => x.ok) : null;
    if (eg) { const exp = D.readDeadlines(txt, opts()).find((x) => x.kind === "expiry"); setEgid({ number: eg.number, expiry: exp ? exp.date : "", photo: key }); return; }
    // v10.0.3 (Ali, 16 Nov: his bank card's scan put "CB WealthEGP5576 0199 17 3251…" in the note and found no date): a bank card is
    // read as one — its expiry (VALID THRU MM/YY), the bank, and ONLY the last 4 digits; its number is never written anywhere
    const bc = txt ? readBankCard(txt) : null;
    if (bc) { const title = cardTitle(bc, tr(D.DOC_NAME.card));
      if (bc.expiry) setDrafts([{ kind: "expiry", doc: "card", title, date: bc.expiry, note: "", photo: key, source: "photo", _k: key + ":0" }]);
      else { setEdit({ kind: "expiry", doc: "card", title, photo: key, source: "photo", note: "" }); setMode("form"); flash && flash(tr("I found the card (·· {n}) but not its expiry date — type the MM/YY printed on it", { n: bc.last4 })); }
      return; }
    const found = txt ? D.readDeadlines(txt, opts()) : [];
    if (found.length) setDrafts(found.map((x, i) => ({ ...x, photo: key, source: "photo", _k: key + ":" + i })));
    else if (!anyway && !/\d/.test(txt)) { setRetake({ why: "unread", file }); }
    else { setEdit({ photo: key, source: "photo", note: txt.slice(0, 160) }); setMode("form"); flash && flash(tr("Couldn't find a date in the photo — fill it in, the photo is kept")); }
  };
  const done = (x, outcome) => {
    const r = D.resolveDeadline(data, x.id, outcome); put(r.data);
    unremind && unremind("radar-" + x.id);
    if (r.saved > 0) { saveGuardian(markSaved(loadGuardian(), { id: "radar:" + x.id, kind: "radar", amount: r.saved, title: x.title })); flash && flash(tr("Counted as saved: {a}", { a: fmt(r.saved) + " " + (x.currency || "") })); }
  };
  const del = (x) => { if (!window.confirm(tr("Delete this?"))) return; put(D.removeDeadline(data, x.id)); unremind && unremind("radar-" + x.id); if (x.photo) delPhoto(x.photo); };
  const search = q.trim().toLowerCase();
  const match = (x) => !search || [x.title, x.note, x.doc, KIND_LABEL[x.kind]].join(" ").toLowerCase().includes(search);
  // the right panel has something a phone shows (else it keeps no gap, as before)
  const rightHas = data.items.length > 3 || (!V.soon.length && !V.later.length && !drafts.length && mode !== "form") || [V.soon, V.later, V.done.slice(0, 20)].some((l) => l.filter(match).length);

  if (egid) return <EgIdCard m={egid} onCancel={() => setEgid(null)} onSave={(v) => {
    const d = decodeId(v.number); const it = saveOne({ kind: "expiry", doc: "id", title: tr("National ID") + (v.name ? " · " + v.name : ""), date: v.expiry,
      note: [v.number, d.ok ? tr("Born {d}", { d: d.birth }) : "", d.ok ? (getLang() === "ar" ? d.governorateAr : d.governorate) : ""].filter(Boolean).join(" · "), photo: v.photo, source: "photo" });
    if (it) setEgid(null); }} />;
  if (mrz) return <MrzCard m={mrz} onCancel={() => setMrz(null)} onSave={(v) => {
    const label = { passport: tr("Passport"), id: tr("ID card"), visa: tr("Visa") }[v.doc] || tr("Document");
    const name = [v.given, v.surname].filter(Boolean).join(" ");
    const note = [name, v.number, v.nationality ? tr("Nationality: {c}", { c: v.nationality }) : "", v.birth ? tr("Born {d}", { d: v.birth }) : "", v.sex].filter(Boolean).join(" · ");
    const it = saveOne({ kind: "expiry", doc: v.doc === "visa" ? "visa" : v.doc === "id" ? "id" : "passport", title: label + (name ? " · " + name : ""), date: v.expiry, note, photo: v.photo, source: "photo" });
    if (it) setMrz(null);
  }} />;

  return (
    <div className={U.page + " rounded-[20px] p-4 md:p-6 space-y-4"} style={{ minHeight: "70vh" }} data-testid="radar-page">
      <div><h2 className={U.pageH1 + " flex items-center gap-2"}><Radar size={20} className="text-[var(--c-acc)]" />{tr("Deadline Radar")}</h2>
        <p data-intro="" className={"m-0 mt-0.5 text-[13px] lg:max-w-[70ch] " + U.muted}>{tr("Free trials, renewals, returns, warranties and documents — Attune warns you before each one. Everything stays on this phone.")}</p></div>
      {retake ? <div className="rounded-[16px] p-3 space-y-2" style={{ background: "var(--c-amber, #FBF0DC)", color: "var(--c-ink)" }} data-testid="radar-retake" data-why={retake.why}>
        <p className="m-0 text-[14px] font-bold">{tr(ADVICE[retake.why] || ADVICE.unread)}</p>
        <div className="flex flex-wrap gap-2"><button className={U.btnP} onClick={() => { setRetake(null); choosePhoto(fileRef.current); }} data-testid="radar-retake-again">{tr("Take another photo")}</button>
          <button className={U.btnS} onClick={() => onPhoto(retake.file, true)} data-testid="radar-retake-anyway">{tr("Use this one anyway")}</button></div></div> : null}

      {/* v6.27 computer layout A: the counters and the ways in on the left, the deadlines on the right (stacked on a phone) */}
      <div className={PANES_N}><div className={LEFT}>
      {radarSaved > 0 || auto > 0 ? (
        <div className="grid grid-cols-2 gap-3">
          <div className={U.card + " p-3.5 space-y-1.5"}><span className={"block text-[12px] font-bold truncate " + U.muted}>{tr("Saved by the Radar")}</span><b className="block tabular-nums text-[clamp(17px,4.6vw,21px)] font-black tracking-tight text-[var(--c-pos)]" dir="ltr" data-testid="radar-saved">{fmt(radarSaved)}</b></div>
          <div className={U.card + " p-3.5 space-y-1.5"}><span className={"block text-[12px] font-bold truncate " + U.muted}>{tr("Added by itself")}</span><b className="block tabular-nums text-[clamp(17px,4.6vw,21px)] font-black tracking-tight" dir="ltr">{auto}</b></div>
        </div>) : null}

      {/* automatic */}
      {payReader(N) && !access ? (
        <div className={U.cardPad} data-testid="radar-access"><b className="flex items-center gap-2 font-extrabold"><Bell size={15} className="text-[var(--c-acc)]" />{tr("Find deadlines by itself")}</b>
          <p className={"text-[13px] mt-1 " + U.muted}>{tr("Turn on notification access and the Radar catches free trials and renewals from your apps and bank by itself. Nothing leaves the phone.")}</p>
          <button className={U.btnP + " mt-2"} onClick={() => openAccess(N)}>{tr("Turn on")}</button><RestrictedHelp N={N} /></div>
      ) : null}
      {sugg.length ? (
        <div className={U.cardPad + " space-y-2"} data-testid="radar-suggestions"><span className={U.label}>{tr("Found in your notifications")}</span>
          {sugg.slice(0, 8).map((s) => (
            <div key={s.nid + s.kind} className="flex items-center gap-2" data-testid="radar-sugg">
              <span className="flex-1 min-w-0"><b className="block text-[14px] font-extrabold" dir="auto">{s.title || tr(KIND_LABEL[s.kind])}</b><span className={"text-[12px] " + U.muted}>{[KIND_LABEL[s.kind] ? tr(KIND_LABEL[s.kind]) : "", niceDate(s.date), s.app].filter(Boolean).join(" · ")}</span></span>
              <button className={U.btnP} onClick={() => { if (saveOne(s)) { put(D.markSeen(D.loadRadar(), [s.nid])); setSugg((x) => x.filter((y) => y !== s)); } }} data-testid="radar-sugg-keep">{tr("Keep")}</button>
              <button className={U.btnS + " w-11 px-0 " + U.muted} aria-label={tr("Not this")} onClick={() => { put(D.markSeen(data, [s.nid])); setSugg((x) => x.filter((y) => y !== s)); }}><X size={15} /></button>
            </div>))}
        </div>) : null}

      {/* by hand */}
      <div className="grid grid-cols-3 gap-2">
        <button className={U.card + " text-center py-3 px-1 min-h-[72px] hover:border-[var(--c-acc)]"} onClick={() => (full ? openPlan && openPlan() : choosePhoto(fileRef.current))} data-testid="radar-scan"><Camera size={18} className="text-[var(--c-acc)] mx-auto" /><span className="block text-[12.5px] font-bold mt-1">{tr("Scan a receipt")}</span></button>
        <button className={U.card + " text-center py-3 px-1 min-h-[72px] hover:border-[var(--c-acc)]"} onClick={() => (full ? openPlan && openPlan() : setMode(mode === "paste" ? null : "paste"))} data-testid="radar-paste"><ClipboardPaste size={18} className="text-[var(--c-acc)] mx-auto" /><span className="block text-[12.5px] font-bold mt-1">{tr("Paste or type")}</span></button>
        <button className={U.card + " text-center py-3 px-1 min-h-[72px] hover:border-[var(--c-acc)]"} onClick={() => { if (full) { openPlan && openPlan(); return; } setEdit({}); setMode("form"); }} data-testid="radar-add"><Plus size={18} className="text-[var(--c-acc)] mx-auto" /><span className="block text-[12.5px] font-bold mt-1">{tr("Add by hand")}</span></button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onPhoto(e.target.files && e.target.files[0]); e.target.value = ""; }} data-testid="radar-file" />
      {full ? (
        <button className={U.cardPad + " w-full text-start hover:border-[var(--c-acc)]"} onClick={openPlan} data-testid="radar-limit"><b className="flex items-center gap-2 font-extrabold"><Crown size={15} className="text-[var(--c-acc-2)]" />{tr("Free watches {n} deadlines", { n: D.FREE_LIMIT })}</b>
          <span className={"text-[13px] " + U.muted}>{tr("Pro watches all of them and keeps your receipts — one cancelled trial usually pays for it.")}</span></button>) : null}
      {busy ? <p className={U.muted} data-testid="radar-busy">{busy}</p> : null}
      {mode === "paste" ? (
        <div className={U.cardPad + " space-y-2"}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={tr("Paste an email or message, or type: “my Netflix trial ends on 20 November”")} className={U.area} dir="auto" data-testid="radar-text" />
          <button className={U.btnP} disabled={!text.trim()} onClick={() => read(text)} data-testid="radar-read">{tr("Find the deadline")}</button>
        </div>) : null}
      {drafts.map((d, i) => (
        <div key={d._k || i} className="space-y-1.5"><span className={U.label}>{tr("Check it, then save")}</span>
          <Form init={d} photo={i === 0 ? photo : ""} onCancel={() => setDrafts((x) => x.filter((y) => y !== d))}
            onSave={(f) => { const { _k, ...rest } = { ...d, ...f }; if (saveOne(rest)) setDrafts((x) => x.filter((y) => y !== d)); }} /></div>))}
      {mode === "form" && edit ? (
        <Form init={edit} photo={edit.photo && photo ? photo : ""} onCancel={() => { setMode(null); setEdit(null); }}
          live={edit.id ? data.items.find((y) => y.id === edit.id) : null} onPatch={patchItem} unlock={unlockFn}
          onSave={(f0) => {
            const { photos: _p, fields: _f, ...f } = f0;   // photos + details are saved as they are changed (never put back from when Edit opened)
            if (edit.id) { const d = D.updateDeadline(D.loadRadar(), edit.id, { ...f }); put(d); const it = d.items.find((x) => x.id === edit.id); unremind && unremind("radar-" + edit.id); const rem = D.radarReminder(it); if (rem && remind) remind(rem); flash && flash(tr("Saved")); }
            else saveOne({ ...edit, ...f, source: edit.source || "manual" });
            setMode(null); setEdit(null); setPhoto(""); }} />) : null}
      </div><div className={rightHas ? RIGHT : "min-w-0"}>

      {data.items.length > 3 ? (
        <div className="relative"><Search size={15} className={"absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none " + U.muted} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Find a receipt or document…")} className={U.inp + " ps-10"} data-testid="radar-search" /></div>) : null}
      {!V.soon.length && !V.later.length && !drafts.length && mode !== "form" ? (
        <p className={"text-[13.5px] " + U.muted} data-testid="radar-empty">{tr("Nothing to watch yet. Scan a receipt, paste a trial email, or add a passport or warranty by hand.")}</p>) : null}
      {[["Soon", V.soon], ["Later", V.later], ["Done", V.done.slice(0, 20)]].map(([h, list]) => list.filter(match).length ? (
        <div key={h} className="space-y-2 @container" data-testid={"radar-" + h.toLowerCase()}><span className={U.label}>{tr(h)}</span>
          {/* v6.28: two columns only when each card has room for its buttons on one line (they wrapped at 1366 px) */}
          <div className="space-y-2 @[920px]:space-y-0 @[920px]:grid @[920px]:grid-cols-2 @[920px]:gap-3 @[920px]:items-start" data-testid="radar-grid">
          {list.filter(match).map((x) => <Item key={x.id} x={x} onDone={done} onEdit={(it) => { setEdit(it); setMode("form"); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {} }} onDelete={del} onPatch={patchItem} unlock={unlockFn} />)}
          </div>
        </div>) : null)}
      {!data.items.length && (drafts.length || mode === "form") ? <DeskEmpty icon={Radar} title={tr("Your deadlines appear here")} testid="radar-desk-empty" /> : null}
      </div></div>
    </div>);
}

/* ---- v9.9.22 X1: what was read from the passport / ID — every field editable; a field whose check digit didn't agree says so */
function MrzCard({ m, onCancel, onSave }) {
  const [v, setV] = useState({ ...m });
  const F = [["given", "Given names", "text"], ["surname", "Surname", "text"], ["number", "Number", "text"], ["nationality", "Nationality", "text"], ["birth", "Date of birth", "date"], ["sex", "Sex", "text"], ["expiry", "Expiry date", "date"]];
  const unsure = (k) => (k === "number" || k === "birth" || k === "expiry") && m.ok && m.ok[k] === false;
  return <div className={U.page + " rounded-[20px] p-4 space-y-3"} data-testid="radar-mrz">
    <h2 className={U.pageH1}>{m.doc === "passport" ? tr("Passport — I read this") : tr("ID — I read this")}</h2>
    <p className={"m-0 text-[13px] " + U.muted}>{m.sure ? tr("Read from the coded lines at the bottom and checked. Change anything that's wrong.") : tr("Some parts didn't pass their check — look at the marked ones before saving.")}</p>
    <div className={U.cardPad + " space-y-2"}>
      {F.map(([k, l, t]) => <label key={k} className="block" data-testid={"mrz-field-" + k}>
        <span className={"text-[12px] font-extrabold " + (unsure(k) ? "text-[var(--c-warn)]" : U.muted)}>{tr(l)}{unsure(k) ? " · " + tr("check this") : ""}</span>
        <input type={t} dir="auto" value={v[k] || ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={U.inp + (unsure(k) ? " !border-[var(--c-warn)]" : "")} data-testid={"mrz-" + k} /></label>)}
    </div>
    <p className={"m-0 text-[12.5px] " + U.muted}>{m.doc === "passport" ? tr("I'll remind you 6 months before it ends — many countries ask for 6 months left.") : tr("I'll remind you before it ends.")}</p>
    <div className="flex gap-2"><button className={U.btnP + " flex-1"} disabled={!v.expiry} onClick={() => onSave(v)} data-testid="mrz-save">{tr("Save")}</button>
      <button className={U.btnS} onClick={onCancel}>{tr("Cancel")}</button></div>
  </div>;
}

/* ---- v9.9.23: an Egyptian national ID — the 14-digit number decoded by code (egid.js): birth date, governorate, sex; the expiry from the back */
function EgIdCard({ m, onCancel, onSave }) {
  const [v, setV] = useState({ ...m, name: "" }), d = decodeId(v.number);
  const WHY = { length: "The number must have 14 digits.", century: "It must start with 2 or 3.", date: "The birth date inside it isn't a real date.", future: "The birth date inside it is in the future.", governorate: "The governorate code inside it doesn't exist." };
  const sexName = (x) => (x === "M" ? tr("Male") : tr("Female"));
  return <div className={U.page + " rounded-[20px] p-4 space-y-3"} data-testid="radar-egid">
    <h2 className={U.pageH1}>{tr("National ID — I read this")}</h2>
    <div className={U.cardPad + " space-y-2"}>
      <label className="block"><span className={"text-[12px] font-extrabold " + U.muted}>{tr("National ID number")}</span>
        <input dir="ltr" inputMode="numeric" value={v.number} onChange={(e) => setV({ ...v, number: e.target.value })} className={U.inp + (d.ok ? "" : " !border-[var(--c-warn)]")} data-testid="egid-number" /></label>
      {d.ok ? <div className="text-[13.5px] space-y-0.5" data-testid="egid-decoded"><div>{tr("Date of birth")}: <b>{d.birth}</b></div><div>{tr("Governorate")}: <b>{getLang() === "ar" ? d.governorateAr : d.governorate}</b></div><div>{tr("Sex")}: <b>{sexName(d.sex)}</b></div>
        <p className={"m-0 text-[12px] " + U.muted}>{tr("Worked out from the number itself — exact.")}</p></div>
        : <p className="m-0 text-[13px] text-[var(--c-warn)]" data-testid="egid-why">{tr(WHY[d.why] || "Check the number.")}</p>}
      <label className="block"><span className={"text-[12px] font-extrabold " + U.muted}>{tr("Name (optional)")}</span><input dir="auto" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className={U.inp} data-testid="egid-name" /></label>
      <label className="block"><span className={"text-[12px] font-extrabold " + (v.expiry ? U.muted : "text-[var(--c-warn)]")}>{tr("Expiry date")}{v.expiry ? "" : " · " + tr("on the back of the card")}</span>
        <input type="date" value={v.expiry} onChange={(e) => setV({ ...v, expiry: e.target.value })} className={U.inp} data-testid="egid-expiry" /></label>
    </div>
    <div className="flex gap-2"><button className={U.btnP + " flex-1"} disabled={!d.ok || !v.expiry} onClick={() => onSave(v)} data-testid="egid-save">{tr("Save")}</button><button className={U.btnS} onClick={onCancel}>{tr("Cancel")}</button></div>
  </div>;
}
