/* ---- v10.9.13 REPAIR P0 · D4A (Ali OK'd 28 Nov): Settings › Make a test pack. The panel: what goes in (counts), what is hidden on this
   phone, a preview of every message as it will be sent, then the share sheet (WhatsApp to yourself, Drive, email). Nothing is sent by
   itself. Logic: testpack.js. */
import React, { useMemo, useState } from "react";
import { X, Share2, Package, ChevronLeft } from "lucide-react";
import { tr, getLang } from "./i18n.js";
import * as TK from "./testpack.js";
import { allNotes } from "./notelabels-ui.jsx";
import { moneySourceNote } from "./paylog.js";
import { loadGmail, WAIT_KEY } from "./gmail.js";
import { loadDir } from "./entities.js";
import { savedCountry } from "./country.js";
import { homeCurrency } from "./locale.js";

const readJson = (f, d = []) => { try { return JSON.parse(f() || "null") || d; } catch (e) { return d; } };
const b64of = (s) => { try { return btoa(unescape(encodeURIComponent(s))); } catch (e) { return ""; } };

/** What the phone (or the computer) has to put in the pack. */
export function gatherPack(N, now = Date.now()) {
  const sms = N && N.smsInboxMoney ? readJson(() => N.smsInboxMoney(TK.DAYS)) : [];
  const g = loadGmail();
  const wait = readJson(() => localStorage.getItem(WAIT_KEY)).filter((x) => x && x.pkg === "gmail");
  const emails = [...(g.emails || []), ...wait];
  const chats = readJson(() => localStorage.getItem("attune:chats:v1"));
  return TK.collect({ notes: allNotes(N), sms, emails, chats, known: (loadDir().items || []), now, moneySource: moneySourceNote });
}

export function TestPackPanel({ onClose, native, nativeCall, version, wide, flash }) {
  const items = useMemo(() => { try { return gatherPack(native); } catch (e) { return []; } }, [native]);
  const c = TK.counts(items);
  const [view, setView] = useState(false);
  const [shown, setShown] = useState(60);
  const share = async () => {
    const now = Date.now();
    let home = ""; try { home = homeCurrency(null) || ""; } catch (e) {}
    const file = TK.packFile(items, { version, lang: getLang(), country: savedCountry() || "", home, now, wide }), name = TK.fileName(now);
    const text = tr("Attune test pack · {n} messages, names and numbers hidden", { n: c.all });
    try { if (native && native.shareFile && nativeCall) { await nativeCall("shareFile", { name, mime: "application/json", b64: b64of(file), text }); return; } } catch (e) {}
    try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([file], { type: "application/json" })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); flash && flash(tr("The test pack is saved")); } catch (e) {}
  };
  const row = (label, n, id) => <div className="flex items-center justify-between min-h-[40px] border-b border-[var(--c-ln)] last:border-b-0" data-testid={"pack-count-" + id}><span className="text-[14px] text-[var(--c-ink)]">{label}</span><span className="text-[14px] font-extrabold tabular-nums text-[var(--c-ink)]">{n}</span></div>;
  const srcName = (x) => x.src === "typed" ? tr("You typed") : x.src === "gmail" ? "Gmail" : x.src === "sms" ? "SMS" : x.app || x.title;
  return (
    <div className="fixed inset-0 z-[90] bg-black/60 flex items-end sm:items-center justify-center" onClick={onClose} data-testid="pack-bg">
      <div className="calm att-scroll w-full sm:max-w-xl max-h-[88vh] overflow-y-auto overflow-x-hidden rounded-t-[20px] sm:rounded-[20px] bg-[var(--c-surf)]! text-[var(--c-ink)] border border-[var(--c-ln)] p-4 sm:p-6 space-y-4"
        style={{ paddingBottom: "calc(16px + env(safe-area-inset-bottom))" }} onClick={(e) => e.stopPropagation()} data-testid="pack-panel" data-solid="">
        <div className="flex items-center gap-2">
          {view ? <button onClick={() => setView(false)} aria-label={tr("Back")} className="w-11 h-11 grid place-items-center rounded-[12px] text-[var(--c-mut)]" data-testid="pack-back"><ChevronLeft size={20} className="rtl:-scale-x-100" /></button> : <Package size={20} className="text-[var(--c-acc)]" />}
          <h2 className="flex-1 m-0 text-[18px] font-black">{view ? tr("Preview") : tr("Make a test pack")}</h2>
          <button onClick={onClose} aria-label={tr("Close")} className="w-11 h-11 grid place-items-center rounded-[12px] text-[var(--c-mut)]" data-testid="pack-close"><X size={18} /></button>
        </div>
        {!view ? <>
          <p className="m-0 text-[13.5px] text-[var(--c-mut)]">{tr("So the tests check what Attune does with your own messages. Made here, sent only when you share it.")}</p>
          <div className="rounded-[16px] border border-[var(--c-ln)] bg-[var(--c-bg)] px-3.5 py-1">
            <p className="m-0 pt-2 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[var(--c-mut)]">{tr("Goes in (last {n} days)", { n: TK.DAYS })}</p>
            {row(tr("Money messages"), c.money, "money")}
            {row(tr("Adverts and offers"), c.advert, "advert")}
            {row(tr("What you typed to Attune"), c.typed, "typed")}
          </div>
          <div className="rounded-[16px] border border-[var(--c-ln)] bg-[var(--c-bg)] p-3.5" data-testid="pack-hidden">
            <p className="m-0 mb-1 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[var(--c-mut)]">{tr("Hidden on this phone")}</p>
            <p className="m-0 text-[13.5px] text-[var(--c-ink)]">{tr("Names → Person 1, 2… · phone numbers, card and account digits → •••• · emails → a1@x · passwords and codes never go in.")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setView(true)} disabled={!c.all} className="min-h-[44px] px-4 rounded-[12px] border border-[var(--c-ln)] bg-[var(--c-surf)] font-extrabold text-[14px] disabled:opacity-40" data-testid="pack-preview">{tr("Preview")}</button>
            <button onClick={share} disabled={!c.all} className="min-h-[44px] px-4 rounded-[12px] bg-[var(--c-acc)] text-[var(--c-on-acc,#fff)] font-extrabold text-[14px] inline-flex items-center gap-1.5 disabled:opacity-40" data-testid="pack-share"><Share2 size={16} />{tr("Share the file")}</button>
          </div>
          {!c.all ? <p className="m-0 text-[13px] text-[var(--c-mut)]" data-testid="pack-empty">{tr("Nothing to put in yet — Attune hasn't read any money messages on this device.")}</p> : null}
        </> : <>
          <p className="m-0 text-[13px] text-[var(--c-mut)]" data-testid="pack-preview-count">{tr("{i} of {n} — exactly as they will be sent", { i: Math.min(shown, c.all), n: c.all })}</p>
          <ul className="m-0 p-0 list-none space-y-2" data-testid="pack-list">
            {items.slice(0, shown).map((x) => (
              <li key={x.id} className="rounded-[14px] border border-[var(--c-ln)] bg-[var(--c-bg)] p-3" data-testid="pack-item" data-kind={x.kind}>
                <p className="m-0 text-[12px] font-extrabold text-[var(--c-mut)]">{srcName(x)}{x.kind === "advert" ? " · " + tr("advert") : ""}</p>
                <p className="m-0 text-[13.5px] text-[var(--c-ink)] break-words" dir="auto">{x.title && x.src !== "typed" && x.title !== x.app ? x.title + ": " : ""}{x.text}</p>
              </li>))}
          </ul>
          {shown < c.all ? <button onClick={() => setShown(shown + 100)} className="min-h-[44px] px-4 rounded-[12px] border border-[var(--c-ln)] font-extrabold text-[14px]" data-testid="pack-more">{tr("Show more")}</button> : null}
          <div className="flex gap-2 sticky bottom-0 bg-[var(--c-surf)] pt-2">
            <button onClick={share} className="min-h-[44px] px-4 rounded-[12px] bg-[var(--c-acc)] text-[var(--c-on-acc,#fff)] font-extrabold text-[14px] inline-flex items-center gap-1.5" data-testid="pack-share2"><Share2 size={16} />{tr("Share the file")}</button>
            <button onClick={onClose} className="min-h-[44px] px-4 rounded-[12px] border border-[var(--c-ln)] font-extrabold text-[14px]">{tr("Cancel")}</button>
          </div>
        </>}
      </div>
    </div>
  );
}
