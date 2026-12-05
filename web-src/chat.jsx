// Chat — Attune's home screen.
//
// One conversation, like the big assistant apps, but everything runs on the
// phone. What you type is first read on the phone itself: a period log goes
// to the Cycle calendar, a bank SMS or transfer receipt to Money — no model
// needed. Everything else goes to the model with the whole conversation, and
// the answer streams in formatted (lists, tables, code) with its thinking
// shown when Think is on.
// v10.9.19 W13A (Ali's pick): the web button says what it does — "Search the web: Auto / Always / Never"
const webLabel = (api) => (api.webOn ? tr("Search the web: Always") : api.webAuto ? tr("Search the web: Auto") : tr("Search the web: Never"));
import { aiName } from "./showtext.js";   // v10.9.21 R1A: one name for the AI place
import { recallRaw, forgetRecallCache } from "./notecache.js";   // v10.6 one fetch shared
import { whoLines } from "./cmdrun.js";
import * as FT from "./features.js";   // v10.1 F1 + F3
import { enterSends } from "./keys.js";
import * as BR from "./brain.js";
import * as LIB from "./library.js";   // v6.46 "Remember this": chapters of a saved book
import { shareLink, looksLikeChat, fromPage, fromText, contextBlock } from "./ai-import.js";
import { studioPaused } from "./device.js";
import { taskOf, wantsWeb, wantsThink, pickModel, switchLine, needsToday, deepModel, deepLine } from "./router.js";
import * as MD from "./multidoc.js";
import * as CV from "./convert.js";
import { myMoneyIntent, answerMyMoney, loadLedger } from "./myledger.js";
import * as UND from "./understand.js";
import { promptToolOf } from "./prompttools.js";
import { directionsOf } from "./gomaps.js";
import { numWords } from "./sense.js";   // v9.9.17
import { readable, negatedOrder } from "./wrapclean.js";   // v9.9.32
import { quickAction } from "./actions.js";
import { setupAnswer } from "./setup-ui.jsx";   // v9.9.35
import { brainAnswer } from "./brain-ui.jsx";   // v9.9.37
import { checkPhotoNumbers } from "./photocheck.js";
// v9.0 the Home box's actions Chat does itself (the others have their own cards in Chat)
// v9.9.11 A4: "teach me your notifications" / «علمني اشعاراتي» / "what don't you understand in my notifications?"
const TEACH_ME = /\b(teach|learn|train)\b.{0,25}\b(notifications?|notifs?|alerts?)\b|\b(ask me about|what don'?t you (understand|get)( in)?)\b.{0,20}\b(notifications?|alerts?)\b|(علم|عل[ّ]?م|اعلم|أعلم|اتعلم|تتعلم|اسألني|إسألني|اسالني).{0,20}(الاشعارات|الإشعارات|اشعارات|إشعارات|اشعاراتي|إشعاراتي|النوتيفيكيشن)|(الاشعارات|الإشعارات|اشعاراتي|إشعاراتي).{0,20}(مش فاهم|مش فاهمها|متعرفهاش|اتعلمها|علمني|عرفني)/i;
const DO_HERE = ["teach", "lifeEdit", "money", "food", "water", "weight", "workout", "dose", "sugar", "bp", "sleep", "repay", "pot", "family"];
import { chatMapIntent } from "./mapintent.js";
import { metroAsk, route as metroRoute, routeText as metroText, FARES as METRO_FARES } from "./metro.js";   // v6.41 (D5)
import { chatLifeIntent, splitOf, scheduleOf } from "./life.js";
import { describe as lifeDescribe, heading as lifeHeading } from "./life-ui.jsx";
import { missingAmounts } from "./numguard.js";
import { chatAsk, loadStores as lifeStores, sayAnswer as LA_say } from "./lifeask.js";
import { mindAnswer } from "./personal.js";
import { libraryBlock } from "./booklib.js";
import { connectNow, pickPerson, allStores } from "./connected.js";
import { insights as smartInsights, loadSeen } from "./insights.js";
import { loadDir } from "./entities.js";
import { sourceLine } from "./sourcelabel.js";
import { priceQuestion, insight as priceInsight, allRecords as priceRecords, loadPrices } from "./pricememory.js";
import { chatDeadlineIntent } from "./deadlines.js";
import { agentCard } from "./agent-ui.jsx";
import { flightFromText } from "./owed.js";
import { openOwed } from "./owed-ui.jsx";
import { openRead } from "./readaloud-ui.jsx";
import { airportOf } from "./agent.js";
import { homeCurrency, dateOrder } from "./locale.js";
import { wantsDoc } from "./slides.js";
import { detectLang, replyLanguageRule, voiceTag, deviceLang } from "./langs.js";
import { looksLikeFoodLog } from "./fit.js";
const createPortal = (el, target) => window.ReactDOM.createPortal(el, target);   // (the page loads ReactDOM as a global)
import React, { useState, useEffect, useRef, useMemo } from "react";
import { tr, dateLocale, getLang } from "./i18n.js";
import { ActionCard } from "./actions-ui.jsx";
import * as K from "./commands.js";
import * as TRN from "./translate.js";
import { looksLikeCalc, calculate } from "./calc.js";
import { quickSum, quickSumMarkdown, quickFollowUp } from "./quicksum.js";
import { RunBlock } from "./code-ui.jsx";
import { mathToText } from "./quality.js";
import { looksLikeMathProblem, looksLikeCodeTask, looksLikeWebsiteTask, websiteFollowUp, refusesToBuild, arithmeticSlips, fixSlips } from "./verify.js";
import { looksLikeReasoning, looksLikeDeduction, DATA_EXT } from "./reason.js";
import { loadAssistants, loadProjects, spaceBlock, detectArtifact, looksLikeFollowUp , learnRule } from "./spaces.js";
import { notesMessages, checkNotes, missingMessages, cleanQuery, pagesFor, FINAL_ADD, planMessages, parsePlan, mergeHits, crossCheck, REPORT_ADD, fitNotes, expandQueries, confirmedFigures, wantsDeep, FAST_REPORT_ADD, needsWeb, topicOf, quickBudget, timeBudget, topicKind, topicSearches, answerTemplate, wantsShape, compareSearches, compareParts, fxNote, officialSpecsNote, subjectOf } from "./research.js";
import { isScoreQuestion, fromNotes as liveFromNotes, fromPassages, isMetaAnswer, keyLines, scoreQueries } from "./livefacts.js";
import * as AG from "./askguard.js";
import { repairFigures, tidyAnswer, gapsOf, fixModelNames, wrongLanguage, writesEgyptian, egyptianize } from "./answerfix.js";
import { rulesOf, violations, fixMessage, enforce } from "./constraints.js";
import { factSheet, SHEET_NOTE } from "./factsheet.js";
import { makerNote, fixMakerCountry } from "./makers.js";
import { TRUSTED, trustedQueries, specCards, egyptPrices, CARDS_NOTE, videoPages } from "./trusted.js";
import { fillBlanks } from "./tableblanks.js";
import { EXPERT_RULES, worthReview, reviewMessages, pickReviewed, LEVELS } from "./power.js";
// v5.29 UX: the follow-up chips fade out at the end, so it's clear the row scrolls (left in Arabic)
const chipFade = () => { const side = typeof document !== "undefined" && document.documentElement.dir === "rtl" ? "left" : "right"; const g = "linear-gradient(to " + side + ", #000 82%, transparent)"; return { WebkitMaskImage: g, maskImage: g }; };
const LEVEL_NAMES = Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, v.name]));
import { compactSystem, PHOTO_RULE, HONESTY_RULE, NO_CODE_RULE, codeInsteadOfAnswer, reread, partsOf, everyPart, sandwich } from "./boost.js";
import { tipsBlock } from "./tips.js";
import { useSubBack } from "./backstack.js";
import { factsBlock, checkFacts, keepCovering, packsCover, wantsFacts } from "./knowledge.js";
import { tooLong, fitChars, splitParts, requestOf, partNotesMessages, fromNotes, continueMessages, glue } from "./longread.js";
import {
  Send, Square, Mic, ImagePlus, Brain, Globe, Copy, RefreshCw, PenLine, Volume2, Share2, Save, Plus, X, Trash2,
  Loader2, Search, ChevronDown, CheckCircle2, Sparkles, Paperclip, ThumbsDown, FileText, Maximize2, GraduationCap, Phone, PhoneOff, Languages, ChevronRight, AlertTriangle,
} from "lucide-react";
import { SUPPORT_EMAIL } from "./billing.js";
import { SlashMenu } from "./cmdbox-ui.jsx";   // v7.4 the "/" list in Chat too (Gemini Area 3)
import { sayable, endsCall } from "./voicecall.js";   // v6.41 (H2)

import { summary as sideSummary } from "./side-ui.jsx";
import { mergeFound } from "./relay.js";
import { SourceChips } from "./srcchips-ui.jsx";   // v10.9.9 B1   // v9.9.8 M2
import { TeachChat } from "./notelabels-ui.jsx";   // v9.9.11 A4
import * as PWS from "./pwstore.js";
import { PwAnswer } from "./pw-ui.jsx";   // v10.9.6 (Ali: "chat to be able to answer from it")
import { runNothingAct } from "./nothing-ui.js";   // v10.9.13 D3A
const KEY = "attune:chats:v1";
const MAX_CHATS = 100;
const NATIVE = (typeof window !== "undefined" && window.AttuneNative) || null;

// ---- storage -------------------------------------------------------------------
export function loadChats() {
  try { const raw = localStorage.getItem(KEY); lastWritten = raw; const v = JSON.parse(raw || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
// v5.13: chats vanished when the phone's page storage was full — photos are
// big, and one failed save used to silently keep nothing. Now a save that
// doesn't fit first shrinks what is expendable (photos in older chats, then
// in all chats, then the oldest chats), so the text of recent chats is always kept.
const noPhotos = (c) => ({ ...c, messages: (c.messages || []).map((m) => (m.image || m.images ? { ...m, image: null, images: undefined, hadImage: true } : m.webImages ? { ...m, webImages: undefined } : m)) });
// v6.43 (Ali: "I come back and it starts from the beginning"): an answer still being written when the app is put away is
// saved as cut, so if Android closes the app for memory the answer comes back with Continue instead of being lost.
const clean = (c) => ({ ...c, messages: (c.messages || []).map((m) => (m.streaming ? { ...m, streaming: false, phase: "", text: m.text || "", stats: { ...(m.stats || {}), cut: true }, error: m.text ? null : "The app was closed before the answer started — ask again." } : m)) });
function saveChats(list) {
  const base = list.slice(0, MAX_CHATS).map(clean);
  const tries = [
    () => base,
    () => base.map((c, i) => (i < 3 ? c : noPhotos(c))),
    () => base.map(noPhotos),
    () => base.slice(0, 40).map(noPhotos),
    () => base.slice(0, 15).map(noPhotos),
  ];
  for (const t of tries) {
    try { const raw = JSON.stringify(t()); localStorage.setItem(KEY, raw); lastWritten = raw;
      // v9.2 round 3: pages that list chats (a project's "Earlier chats") read them again — a save can land just after they opened
      try { window.dispatchEvent(new Event("attune-chats-saved")); } catch (e) {}
      return true; } catch (e) {}
  }
  return false;
}
// What this page last wrote. A save on the way out is skipped if something
// else changed the chats since (a backup restore, another screen) — never
// write an old copy over newer ones.
let lastWritten = null;
// v6.29: the phone sidebar can rename / delete a chat while the Chat page is closed — then the saved list is changed directly
let chatMounted = 0;
export function applyChatCmd(c) {
  if (chatMounted > 0) { try { window.dispatchEvent(new CustomEvent("attune-chat-cmd", { detail: c })); } catch (e) {} return; }
  const list = loadChats();
  const next = c.op === "delete" ? list.filter((x) => x.id !== c.id) : c.op === "rename" && c.title ? list.map((x) => (x.id === c.id ? { ...x, title: c.title } : x)) : list;
  saveChats(next);
  try { window.dispatchEvent(new CustomEvent("attune-chats", { detail: { list: next.map(sideSummary), activeId: null } })); } catch (e) {}
}
function saveIfOurs(list) {
  let cur = null; try { cur = localStorage.getItem(KEY); } catch (e) {}
  if (lastWritten !== null && cur !== lastWritten) return false;
  if (lastWritten === null && cur && cur !== "[]" && !list.length) return false;
  return saveChats(list);
}
/**
 * Which language to answer in — from the message itself, not the chat so far
 * (v5.13: an English question after Arabic turns got an Arabic answer).
 * → the one line added to what the model reads, or "" if unclear / a translation request.
 */
export function langHint(text) {
  const t = String(text || "");
  if (/\b(translate|translation|in arabic|in english|بالعربي|بالانجليزي|بالإنجليزي|ترجم)\b/i.test(t) || /ترجم|بالعربي|بالإنجليزي|بالانجليزي/.test(t)) return "";
  const ar = (t.match(/[\u0600-\u06FF]/g) || []).length, la = (t.match(/[A-Za-z]/g) || []).length;
  if (ar + la < 3) return "";
  // v10.9 (Ali's P8 test: Egyptian questions got formal answers): Egyptian is asked for plainly, with examples
  if (ar > la && writesEgyptian(t)) return "\n\n(اكتب الرد بالمصري زي ما المصريين بيتكلموا، مش فصحى: «عايز» مش «أريد»، «ده» مش «هذا»، «لو» مش «إذا»، «لازم» مش «يجب»، «إزاي» مش «كيف».)";
  if (ar > la) return "\n\n(اكتب الرد بالعربي — بالمصري لو السؤال بالمصري.)";
  if (la > ar * 3 && UND.looksFranco(t)) return "\n\n(اكتب الرد بالمصري بالحروف العربي.)";   // v10.9: Franco is Egyptian, not English
  if (la > ar * 3) return "\n\n(Write the reply in English.)";
  return "";
}

/** "What is the maximum load at 20 m radius?", "price of X in this list" — a lookup in a table. */
export function looksLikeTableLookup(text) {
  return /\b(radius|boom|load chart|capacity|counterweight|outrigger|table|chart|row|column|price list|timetable|schedule|rated|lift(ing)?|tons?|at \d+(\.\d+)? ?m)\b|نصف القطر|الذراع|جدول|حمولة|قدرة الرفع|الثقل الموازن/i.test(String(text || ""));
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/** The last few lines of the model's thinking, while it thinks (no inner scroll box to get stuck in). */
function lastLines(t, n) {
  const lines = String(t || "").trim().split("\n").filter((l) => l.trim());
  const tail = lines.slice(-n).join("\n");
  return tail.length > 600 ? "…" + tail.slice(-600) : tail;
}
function titleFrom(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  return t.length > 48 ? t.slice(0, 46) + "…" : t || "New chat";
}

/** Seconds since it appeared — so a long step (loading, a program running) never looks frozen. */
function Elapsed() {
  const [t0] = useState(() => Date.now());
  const [, tick] = useState(0);
  useEffect(() => { const h = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(h); }, []);
  const s = Math.floor((Date.now() - t0) / 1000);
  return s >= 3 ? <span className="text-[11px] text-[var(--c-mut)] tabular-nums shrink-0">· {s < 60 ? s + " s" : Math.floor(s / 60) + " min " + (s % 60) + " s"}</span> : null;
}

// ---- Markdown, drawn as real elements (never as HTML strings) -------------------
function inline(text, keyBase, sources) {
  const out = [];
  // _italic_ and __bold__ only as whole words: second_largest_distinct and
  // file_name stay as written.
  // v5.31: with web sources, "[2]" becomes a small chip that opens source 2 (like Gemini)
  if (sources && sources.length) {
    // v6.10: bold that wraps a citation ("**… hybrid [5].**") used to lose its ** (the split cut it in two)
    const bm = String(text || "").split(/(\*\*[^\n]+?\*\*)/g);
    if (bm.length > 1) return bm.flatMap((p, bi) => (/^\*\*[^\n]+\*\*$/.test(p) && p.length > 4
      ? [<strong key={keyBase + "b" + bi} className="font-semibold text-[var(--c-ink)]">{inline(p.slice(2, -2), keyBase + "bb" + bi, sources)}</strong>]
      : (p ? inline(p, keyBase + "s" + bi, sources) : [])));
    const parts = String(text || "").split(/(\[\d{1,2}\](?!\())/g);
    if (parts.length > 1) return parts.flatMap((p, pi) => {
      const c = /^\[(\d{1,2})\]$/.exec(p);
      const src = c && sources[+c[1] - 1];
      if (!src) return inline(p, keyBase + "p" + pi, null);
      let host = ""; try { host = new URL(src.url).hostname.replace(/^www\./, ""); } catch (e) {}
      return [<a key={keyBase + "c" + pi} href={src.url} target="_blank" rel="noreferrer" title={host + " — " + (src.title || "")} data-testid="cite"
        className="inline-flex items-center justify-center min-w-[1.25rem] h-[1.1rem] mx-0.5 px-1 rounded-full bg-[var(--c-soft)] border border-[var(--c-acc)]/40 text-[10px] leading-none text-[var(--c-acc)] no-underline align-[0.15em]">{c[1]}</a>];
    });
  }
  const re = /(\*\*[^*\n]+\*\*|(?<![\w\\])__[^_\n]+__(?![\w])|`[^`\n]+`|\[[^\]\n]+\]\((https?:\/\/[^)\s]+)\)|(?<![\w*\\])\*(?![\s*])[^*\n]+(?<!\s)\*(?![\w*])|(?<![\w\\])_(?![\s_])[^_\n]+(?<!\s)_(?![\w]))/g;
  let last = 0, m, k = 0;
  const s = String(text || "");
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const tok = m[0];
    const key = keyBase + "-" + k++;
    if (tok.startsWith("**") || tok.startsWith("__")) out.push(<strong key={key} className="font-semibold text-[var(--c-ink)]">{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith("`")) out.push(<code key={key} className="px-1 py-0.5 rounded bg-[var(--c-surf-2)] text-[var(--c-acc)] text-[0.9em] font-mono">{tok.slice(1, -1)}</code>);
    else if (tok.startsWith("[")) {
      const label = tok.slice(1, tok.indexOf("]("));
      out.push(<a key={key} href={m[2]} target="_blank" rel="noreferrer" className="text-[var(--c-acc)] underline decoration-dotted">{tr(label)}</a>);
    } else out.push(<em key={key}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

const LANG_LABEL = { py: "Python", python: "Python", python3: "Python", js: "JavaScript", javascript: "JavaScript", html: "HTML", htm: "HTML",
  css: "CSS", json: "JSON", sql: "SQL", bash: "Shell", sh: "Shell", kotlin: "Kotlin", java: "Java", ts: "TypeScript", typescript: "TypeScript", xml: "XML", csv: "CSV" };
/** A code box: the language on top, a Copy that says it copied, the code scrolling sideways inside. */
function CodeBox({ lang, text }) {
  const [done, setDone] = useState(false);
  const copy = () => {
    try { if (NATIVE && NATIVE.copy) NATIVE.copy(text); else navigator.clipboard.writeText(text); } catch (e) { try { navigator.clipboard.writeText(text); } catch (x) {} }
    setDone(true); setTimeout(() => setDone(false), 1400);
  };
  const label = LANG_LABEL[String(lang || "").trim().toLowerCase()] || (lang ? String(lang).trim() : tr("Code"));
  return (
    <div className="rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-bg)] overflow-hidden" data-testid="code-box">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--c-surf)] border-b border-[var(--c-ln)]">
        <span className="text-[11px] text-[var(--c-mut)] font-extrabold tracking-[0.02em]">{label}</span>
        <button onClick={copy} className="min-h-[32px] text-[12px] font-bold px-2.5 rounded-full text-[var(--c-ink)] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)] flex items-center gap-1">
          {done ? <CheckCircle2 size={12} className="text-[var(--c-pos)]" /> : <Copy size={12} />}{done ? tr("Copied") : tr("Copy")}</button>
      </div>
      <pre className="att-hscroll p-3 text-[13px] leading-relaxed font-mono text-[var(--c-ink)] overflow-x-auto whitespace-pre m-0" dir="ltr">{text}</pre>
    </div>
  );
}

function MdView({ text, runnable = true, sources = null }) {
  const blocks = useMemo(() => {
    const lines = mathToText(String(text || "")).replace(/\r/g, "").split("\n");
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (/^\s*```/.test(l)) {                                   // code block
        let lang = l.trim().slice(3).trim();
        const body = [];
        i++;
        // Only a bare ``` closes a block. A "```python" right after the
        // opening line is the model opening it twice: that one is dropped
        // (it used to close the block, leaving an empty box and the code
        // spilling out below as plain text).
        while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
          const f = lines[i].match(/^\s*```\s*([\w+#.-]+)\s*$/);
          if (f && !body.some((x) => x.trim())) { lang = lang || f[1]; body.length = 0; i++; continue; }
          body.push(lines[i++]);
        }
        const closed = i < lines.length;
        i++;
        if (!body.some((x) => x.trim()) && !closed) continue;
        out.push({ t: "code", lang, text: body.join("\n"), closed });
        continue;
      }
      if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {   // table
        const row = (x) => x.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        const head = row(l);
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(row(lines[i++]));
        out.push({ t: "table", head, rows });
        continue;
      }
      let m;
      if ((m = l.match(/^\s{0,3}(#{1,4})\s+(.*)$/))) { out.push({ t: "h", level: m[1].length, text: m[2] }); i++; continue; }
      if (/^\s*([-*_])\s*\1\s*\1[\s\1]*$/.test(l)) { out.push({ t: "hr" }); i++; continue; }
      if (/^\s*>/.test(l)) {
        const body = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ""));
        out.push({ t: "quote", text: body.join("\n") });
        continue;
      }
      if (/^\s*([-*•+]|\d+[.)])\s+/.test(l)) {                      // list
        const ordered = /^\s*\d+[.)]/.test(l);
        const items = [];
        while (i < lines.length && /^\s*([-*•+]|\d+[.)])\s+/.test(lines[i])) {
          const ind = (lines[i].match(/^\s*/) || [""])[0].length;
          items.push({ ind: ind >= 2 ? 1 : 0, text: lines[i].replace(/^\s*([-*•+]|\d+[.)])\s+/, ""), n: (lines[i].match(/^\s*(\d+)/) || [])[1] });
          i++;
          // a wrapped continuation line belongs to the item above
          while (i < lines.length && lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*•+]|\d+[.)])\s+/.test(lines[i])) {
            items[items.length - 1].text += " " + lines[i].trim(); i++;
          }
        }
        out.push({ t: ordered ? "ol" : "ul", items });
        continue;
      }
      if (!l.trim()) { i++; continue; }
      const para = [l];
      i++;
      while (i < lines.length && lines[i].trim() && !/^\s*(```|#{1,4}\s|>|([-*•+]|\d+[.)])\s+|\|.*\|\s*$)/.test(lines[i])) para.push(lines[i++]);
      out.push({ t: "p", text: para.join("\n") });
    }
    return out;
  }, [text]);

  return (
    <div className="att-md space-y-2.5 text-[15px] leading-relaxed text-[var(--c-ink)]">
      {blocks.map((b, bi) => {
        const k = "b" + bi;
        if (b.t === "code") return (
          <div key={k}>
            <CodeBox lang={b.lang} text={b.text} />
            {b.closed && runnable && /^(py|python3?|js|javascript|html?)$/i.test(b.lang.trim()) && b.text.trim() ? <RunBlock lang={b.lang.trim()} code={b.text} /> : null}
          </div>
        );
        if (b.t === "table") return (
          <div key={k} className="att-hscroll overflow-x-auto rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)]" data-testid="md-table">
            <table className="min-w-full text-[13px] tabular-nums" dir="auto">
              <thead className="bg-[var(--c-surf-2)]"><tr>{b.head.map((h, i) => <th key={i} className="px-3 py-2 text-start text-[12px] font-extrabold text-[var(--c-mut)] whitespace-nowrap">{inline(h, k + "h" + i, sources)}</th>)}</tr></thead>
              <tbody>{b.rows.map((r, ri) => <tr key={ri} className="border-t border-[var(--c-ln)]">{r.map((c, ci) => <td key={ci} className="px-3 py-2 align-top text-[var(--c-ink)]">{inline(c, k + "c" + ri + ci, sources)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        );
        if (b.t === "h") return <p key={k} dir="auto" className={`${b.level <= 2 ? "text-base" : "text-[15px]"} font-extrabold text-[var(--c-ink)] pt-1`}>{inline(b.text, k, sources)}</p>;
        if (b.t === "hr") return <hr key={k} className="border-[var(--c-ln)]" />;
        if (b.t === "quote") return <blockquote key={k} dir="auto" className="border-s-2 border-[var(--c-acc)]/40 ps-3 text-[var(--c-ink)] whitespace-pre-wrap">{inline(b.text, k, sources)}</blockquote>;
        if (b.t === "ul" || b.t === "ol") return (
          <div key={k} dir="auto" className="space-y-1">
            {b.items.map((it, ii) => (
              <div key={ii} className={`flex gap-2 ${it.ind ? "ms-5" : ""}`}>
                <span className="shrink-0 text-[var(--c-acc)] min-w-[1.1rem]">{b.t === "ol" ? (it.n || ii + 1) + "." : "•"}</span>
                <span className="min-w-0">{inline(it.text, k + "i" + ii, sources)}</span>
              </div>
            ))}
          </div>
        );
        return <p key={k} dir="auto" className="whitespace-pre-wrap">{inline(b.text, k, sources)}</p>;
      })}
    </div>
  );
}
// v5.16: an answer already on screen is not drawn again every time the
// streaming one grows — on a long chat that was most of the work (and heat).
export const Md = React.memo(MdView);

// ---- the system prompt: one, stable, so the phone can reuse it between turns ----
export function systemPrompt(profileText, accuracy) {
  const d = new Date();
  return `You are Attune, a capable personal assistant. You run entirely on the user's own phone: nothing they say leaves it.

How to answer:
- Answer directly. No preamble, no restating the question, no "certainly", no offer to help further at the end.
- Match the user's language and dialect. If they write Egyptian Arabic, answer in natural Egyptian Arabic; if English, English. If they ask for another language, use it.
- Egyptian Arabic means the words Egyptians say: إزيك، عامل إيه، كده، دلوقتي، عشان، مش، هـ for the future (هتعمل), بـ for now (بتعمل), إيه، فين، ليه، إزاي — never الآن، لماذا، كيف، سوف، ليس. Example: «أنا تمام الحمد لله، وإنت عامل إيه؟».
- What the user says about their own situation (it's hot, they're bored, they're tired) is true — help with it. Never state live facts you can't see (today's weather, traffic, prices, news).
- Use Markdown when it helps reading on a phone: short paragraphs, bullet or numbered lists for steps and options, a table only when comparing several things on the same points, **bold** for the key figure or conclusion. No headings on short answers.
- Shape of a good answer: the direct answer FIRST, in **bold**, in one line. Then the details that actually help — key facts, numbers, differences, what to do next — as a few bullets. Comparing two or more things ("is X the same as Y", "X vs Y", "which is better") → one line verdict, then a table of the key differences. A greeting or a yes/no fact stays one or two lines; don't pad.
- Calculations: write the short working FIRST, one step per line, then the total in bold on the last line. Never state a total before you have worked it out.
- Write the answer once. Never repeat it, and never add a "correction" of your own answer — check each step before writing it.
- Write maths as plain text a phone can show: 1/x = 1/30, x², 3 × 4, √2. Never LaTeX, never $ signs around formulas.
- If the question is a trick, or impossible as stated, say so plainly in the first line and explain why.
- If the user says you were wrong, check their point on its merits: agree and fix it if they are right, explain briefly if they are not. Keep the whole conversation in mind.
- If a photo is attached, read it carefully and base the answer on what is actually visible. "What is this?" about a machine, vehicle or product: name the type, then the most likely brand and model from visible clues (colour scheme, logos, badges, cab shape, number of axles, boom type, text), how sure you are, and 3–5 useful facts about it (e.g. for a crane: capacity class, boom type, typical use). Never stop at a generic label like "a mobile crane".
- If something is ambiguous, make the most reasonable assumption and state it in one short line.
- Keep every name, standard, number and model from the question exactly as written (100BASE-T1 is not 1000BASE-T1). When a strict format is asked for (only a table, only JSON, exactly N words), give exactly that and nothing around it.
- Engineering and technical faults (hydraulics, electrics, mechanics, cranes, vehicles): name the physical mechanism first, then give fixes that act on that mechanism and say why each works. No generic advice like "increase pressure".
- Today is ${d.toDateString()}.

${accuracy || ""}
${profileText ? "\n" + profileText : ""}`;
}

// What to offer after an answer, so the next step is one tap.
function followUps(msg, prevUser) {
  // v5.16: suggestions that fit the answer just given (a comparison, steps, an
  // email, a photo …) instead of the same three every time.
  const t = String(msg.text || "");
  const ar = /[؀-ۿ]/.test(t.slice(0, 400));
  const P = (en, arT, pEn, pAr) => [en, ar ? pAr : pEn];     // label: app language (tr); question: the answer's language
  const out = [];
  const photo = prevUser && prevUser.image;
  if (photo) {
    out.push(P("Exact model?", "الموديل بالظبط؟", "Which exact model and year is it most likely? Say which clues you used and how sure you are.", "ما الطراز والسنة الأقرب بالتحديد؟ وضّح من أين استنتجت ذلك ومدى تأكدك."));
    out.push(P("Specifications", "المواصفات", "Give its main specifications in a table.", "اديني أهم مواصفاته في جدول."));
  }
  // v6.12: after a web answer, next questions about the same subject (like Gemini's suggestions)
  if ((msg.research || (msg.sources && msg.sources.length && /^https?:/.test(String((msg.sources[0] || {}).url || "")))) && prevUser && prevUser.text) {
    const q = String(prevUser.text), qa = /[؀-ۿ]/.test(q);
    const subj = topicOf(q).replace(/\b(specs?|specifications?|prices?|price|cost|trims?|versions?|reviews?|news|latest|compare|comparison|vs|pros|cons|in egypt)\b|مواصفات|سعر|أسعار|اسعار|فئات|مقارنة|أخبار|اخبار|عيوب|مميزات/gi, " ").replace(/\s+/g, " ").trim().slice(0, 70);
    if (subj && subj.split(" ").length <= 9) {
      const thing = /\b(car|suv|crane|phone|laptop|truck|excavator|model|series|pro|max|plus|\d{2,})\b/i.test(q) || /سيارة|عربية|ونش|موبايل|تليفون|موديل/.test(q);
      const W = (en, arL, pEn, pAr) => [en, qa ? pAr : pEn];
      if (thing && !/price|سعر|أسعار|اسعار/i.test(q)) out.push(W("Versions & prices", "الفئات والأسعار", `${subj}: every version with its price (in Egypt if sold there) in a table`, `${subj}: كل الفئات بأسعارها (في مصر إن كان يُباع هنا) في جدول`));
      if (!/pros|cons|عيوب|مميزات/i.test(q)) out.push(W("Pros & cons", "المميزات والعيوب", `${subj}: pros and cons from owners and reviews`, `${subj}: المميزات والعيوب من الملاك والمراجعات`));
      if (thing && !/compare|vs|مقارنة|ولا/i.test(q)) out.push(W("Compare with rivals", "قارنه بالمنافسين", `Compare ${subj} with its main rivals in a table`, `قارن ${subj} بأهم منافسيه في جدول`));
      if (!/news|latest|أخبار|اخبار/i.test(q)) out.push(W("Latest news", "آخر الأخبار", `${subj}: latest news this month`, `${subj}: آخر الأخبار هذا الشهر`));
      return out.slice(0, 4);
    }
  }
  switch (msg.skill) {
    case "compare": out.push(P("Which should I choose?", "أختار أنهي؟", "For my use, which one should I choose and why?", "لاستخدامي، أختار أنهي وليه؟"), P("Price difference", "فرق السعر", "What is the typical price difference between them?", "ما فرق السعر التقريبي بينهما؟")); break;
    case "steps": out.push(P("What can go wrong?", "ما الذي قد يحدث خطأ؟", "What are the common mistakes and risks in these steps?", "ما الأخطاء والمخاطر الشائعة في هذه الخطوات؟"), P("Checklist", "قائمة مراجعة", "Turn these steps into a short checklist I can tick.", "حوّل هذه الخطوات إلى قائمة مراجعة قصيرة.")); break;
    case "explain": out.push(P("Real example", "مثال حقيقي", "Give me a real-world example with numbers.", "اديني مثال حقيقي بالأرقام."), P("Explain simply", "ببساطة", "Explain that simply, as if I have no background.", "اشرحها ببساطة كأنني غير متخصص.")); break;
    case "email": out.push(P("More formal", "أكثر رسمية", "Make it more formal.", "اجعلها أكثر رسمية."), P("Shorter", "أقصر", "Make it shorter.", "اختصرها.")); break;
    case "list": out.push(P("More on #1", "تفاصيل الأول", "Tell me more about the first option.", "أعطني تفاصيل أكثر عن الخيار الأول.")); break;
    case "plan": out.push(P("As a checklist", "قائمة مراجعة", "Turn the plan into a checklist.", "حوّل الخطة لقائمة مراجعة.")); break;
    case "translate": out.push(P("Translate back", "الترجمة العكسية للتحقق", "Translate it back so I can check the meaning.", "ترجمها مرة أخرى إلى اللغة الأصلية لأتأكد من المعنى.")); break;
    default: break;
  }
  if (t.length > 700) out.push(P("Shorter", "أقصر", "Make that shorter — just the key points.", "اختصرها في نقاط قليلة."));
  else if (!msg.skill || msg.skill !== "explain") out.push(P("More detail", "تفاصيل أكثر", "Go into more detail.", "اشرح بتفصيل أكثر."));
  if (/\d/.test(t) && /(total|price|cost|egp|usd|جنيه|سعر|اجمالي|إجمالي)/i.test(t)) out.push(P("Check the maths", "راجع الحساب", "Double-check the calculations step by step.", "راجع الحسابات خطوة بخطوة."));
  out.push([ar ? "Translate to English" : "Translate to Arabic", ar ? "Translate your last answer into English." : "ترجم ردك الأخير للعربي (مصري)."]);
  const seen = new Set();
  return out.filter(([l]) => !seen.has(l) && seen.add(l)).slice(0, 4);
}

const STARTERS = [
  ["✉️", "Reply to a message", "Write a polite reply to this message: "],
  ["🌍", "Translate", "Translate into English: "],
  ["📝", "Summarise", "Summarise this in 3 bullets: "],
  ["🚗", "Car question", "What should I check on a used car before I buy it?"],
  ["🧮", "Work it out", "3 rooms × 4 nights × 1,850 EGP a night + 14% VAT — total?"],
  ["📚", "Explain simply", "Explain simply how compound interest makes my savings grow"],
];

// v6.31 minimal (design A): the new layout (no bottom bar) also gets a calm empty chat — a title and three plain suggestions
const MINIMAL = (() => { try { return localStorage.getItem("attune:legacy-nav") !== "1"; } catch (e) { return true; } })();

// ---- the screen --------------------------------------------------------------------
// v6.41 (H2): a hands-free call with Chat — it listens, answers, reads the answer a sentence at a time and listens again.
// Tap while it speaks to cut in. "bye" / «سلام» ends it. Speech in and out are the phone's own; the answer is the model's.
const VOICE_RULE = "We are talking by VOICE, like a phone call: answer in 1–3 short spoken sentences, no lists, tables, links or markdown. If the person speaks Arabic, answer in Egyptian Arabic.";
function CallScreen({ ask, busy, last, api, tag, close, stop }) {
  const [phase, setPhase] = useState("listen");   // listen | think | speak | idle
  const [heard, setHeard] = useState(""), [saying, setSaying] = useState("");
  const waitFor = useRef(null), cut = useRef(false), alive = useRef(true);
  useSubBack(true, close);
  const listen = async () => {
    if (!alive.current) return;
    cut.current = false; setPhase("listen"); setHeard(""); setSaying("");
    let t = ""; try { t = (await api.listen(tag, (p) => setHeard(p))) || ""; } catch (e) { t = ""; }
    if (!alive.current) return;
    t = t.trim(); setHeard(t);
    if (!t) { setPhase("idle"); return; }
    if (endsCall(t)) { close(); return; }
    waitFor.current = last ? last.id : "none"; setPhase("think");
    ask(t, { now: true });
  };
  useEffect(() => { listen(); return () => { alive.current = false; }; }, []);
  // the answer is done (busy went off and a new answer is there) → read it aloud, sentence by sentence, then listen again
  useEffect(() => {
    if (phase !== "think" || busy || !last || last.id === waitFor.current || last.streaming) return;
    waitFor.current = last.id;
    (async () => {
      setPhase("speak");
      for (const s of sayable(last.text, /^ar/i.test(tag))) {
        if (cut.current || !alive.current) break;
        setSaying(s);
        try { if (api.speakWait) await api.speakWait(s, tag); } catch (e) { break; }
      }
      if (alive.current && !cut.current) listen();
    })();
  }, [busy, last && last.id, last && last.streaming, phase]);
  const tap = () => {
    if (phase === "speak") { cut.current = true; try { NATIVE.stopSpeaking && NATIVE.stopSpeaking(); } catch (e) {} listen(); }
    else if (phase === "think") { try { stop && stop(); } catch (e) {} listen(); }
    else if (phase === "idle") listen();
    else { try { NATIVE.stopListening && NATIVE.stopListening(); } catch (e) {} }
  };
  const label = { listen: tr("Listening… speak now"), think: tr("Thinking…"), speak: tr("Speaking — tap to cut in"), idle: tr("Tap to talk") }[phase];
  return (
    <div className="calm fixed inset-0 z-[75] bg-[var(--c-bg)] text-[var(--c-ink)] flex flex-col items-center justify-center p-6 gap-6" onClick={tap} data-testid="call-screen" data-phase={phase}
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className={"w-40 h-40 rounded-full flex items-center justify-center " + (phase === "listen" ? "bg-[var(--c-neg)]/10 animate-pulse" : phase === "speak" ? "bg-[var(--c-soft)] animate-pulse" : "bg-[var(--c-surf-2)]")}>
        {phase === "speak" ? <Volume2 size={56} className="text-[var(--c-acc)]" /> : phase === "think" ? <Loader2 size={48} className="animate-spin text-[var(--c-ink)]" /> : <Mic size={56} className={phase === "listen" ? "text-[var(--c-neg)]" : "text-[var(--c-mut)]"} />}
      </div>
      <p className="text-[var(--c-ink)] text-sm" data-testid="call-phase">{label}</p>
      {heard ? <p className="text-[var(--c-mut)] text-[15px] text-center max-w-md" dir="auto" data-testid="call-heard">{heard}</p> : null}
      {saying ? <p className="text-[var(--c-ink)] text-[19px] text-center max-w-md leading-snug" dir="auto" data-testid="call-saying">{saying}</p> : null}
      <button onClick={(e) => { e.stopPropagation(); close(); }} className="mt-4 w-16 h-16 rounded-full bg-[var(--c-neg)] text-[var(--c-on-acc)] flex items-center justify-center" title={tr("End the call")} data-testid="call-end"><PhoneOff size={24} /></button>
    </div>);
}

let HANDLED_SIGNAL = 0;   // v7.6: the last New chat this screen acted on (it outlives the screen)
export function ChatHome({ api, drawerOpen, setDrawerOpen, newChatSignal, composerSeed, clearComposerSeed, spaceSeed, clearSpaceSeed, openChatId, clearOpenChat }) {
  const [plusOpen, setPlusOpen] = useState(false);   // v6.31 minimal: the composer's "+" menu
  const [chats, setChats] = useState(() => loadChats());
  const [activeId, setActiveId] = useState(() => { const c = loadChats(); return c[0] && (Date.now() - (c[0].updated || 0) < 6 * 3600e3) ? c[0].id : null; });
  const [confirmDel, setConfirmDel] = useState(null);   // chat id waiting for "Delete?" (v5.28)
  // (v6.28: a question handed over from another page — Ask your life's "Ask Chat" — waits in the box, ready to send)
  const [text, setText] = useState(() => { try { const p = localStorage.getItem("attune:chat:prefill"); if (p) { localStorage.removeItem("attune:chat:prefill"); return p; } const d = localStorage.getItem("attune:chat:draft"); if (d) { localStorage.removeItem("attune:chat:draft"); return d; } } catch (e) {} return ""; });
  // v6.12: several photos and files in one message (Ali: "attach more than 1 pdf or file or photo")
  const [photos, setPhotos] = useState([]);           // [{ data, media, url }]
  const [files, setFiles] = useState([]);             // [{ name, b64, size, text? }] — spreadsheets and documents
  const image = photos[0] || null;
  const setImage = (v) => setPhotos(v ? [v] : []);
  const attached = files[0] || null;
  const setAttached = (v) => setFiles(v ? [v] : []);
  const [teaching, setTeaching] = useState(null);     // { id, corrected, note } — 👎 → the right answer
  // v8.6 (Play launch review): Google Play's AI-generated content policy — every AI answer can be reported from inside the app
  const [reporting, setReporting] = useState(null);   // { id, why }
  const sendReport = (m, why) => {
    const row = { at: Date.now(), why, text: String(m.text || "").slice(0, 1500), model: (m.stats && m.stats.model) || "" };
    try { const all = JSON.parse(localStorage.getItem("attune:ai-reports") || "[]"); localStorage.setItem("attune:ai-reports", JSON.stringify([row, ...all].slice(0, 50))); } catch (e) {}
    if (SUPPORT_EMAIL) { try { window.open("mailto:" + SUPPORT_EMAIL + "?subject=" + encodeURIComponent("Attune — reported answer (" + why + ")") + "&body=" + encodeURIComponent(row.text), "_blank"); } catch (e) {} }
    setReporting(null); api.flash(tr("Thanks — reported. Attune will avoid answers like this."));
  };
  const [toPack, setToPack] = useState(null);         // v6.16 «علّم هذا لنموذجي»: { id, packs: [names], name }
  // 👎 → a correction is checked before it is learned: people can be wrong too.
  const saveTeach = (m, idx, corrected, note, checked) => {
    const u = messages[idx - 1];
    const ok = api.teach({ input: (u && u.text) || "", was: m.text, corrected, note, checked });
    // v6.40 (C1): in a chat with an assistant, the correction also becomes one of that assistant's rules
    if (ok && spaceRef.current.assistant) { try { learnRule(spaceRef.current.assistant.id, { input: (u && u.text) || "", corrected, note }); } catch (e) {} }
    if (ok) { patchMsg(chat.id, m.id, { taught: true }); api.flash(checked === "right" ? tr("Checked — you're right. Learned for next time")
      : checked === "preference" ? tr("Learned — Chat will answer your way on similar questions") : tr("Learned — Chat will use this on similar questions")); }
    else api.flash(tr("That is the same as the answer — nothing to learn"));
    setTeaching(null);
  };
  const checkTeach = async (m, idx) => {
    const t = teaching; const u = messages[idx - 1];
    const entry = { input: (u && u.text) || "", was: m.text, corrected: t.corrected.trim(), note: t.note.trim() };
    if (!api.checkCorrection) { saveTeach(m, idx, entry.corrected, entry.note, "unchecked"); return; }
    setTeaching({ ...t, checking: true, step: "" });
    let r;
    try { r = await api.checkCorrection(entry, { onStep: (x) => setTeaching((c) => (c && c.id === t.id ? { ...c, step: x } : c)) }); }
    catch (e) { r = { verdict: "unsure", reason: tr("Could not check it: {e}", { e: String((e && e.message) || e) }), save: false }; }
    if (r.save) { saveTeach(m, idx, entry.corrected, entry.note, r.verdict); return; }
    setTeaching((c) => (c && c.id === t.id ? { ...c, checking: false, result: r } : c));
  };
  const [busy, setBusy] = useState(false);
  const [think, setThink] = useState(false);
  const [deep, setDeep] = useState(false);   // v6.32 Deep answer: the next question only (router.js deepModel)
  // v6.48 (Ali: "make the web search and translate as an option in the chat"): Translate mode — what is typed is translated (the
  // checked engine, translate.js), not answered. "auto" = Arabic → English, anything else → Arabic; "to French" in the text wins.
  const [trMode, setTrMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [call, setCall] = useState(false);   // v6.41 (H2): a hands-free voice call with Chat
  const callRef = useRef(false); callRef.current = call;
  const [speakingId, setSpeakingId] = useState(null);
  const [q, setQ] = useState("");                       // search in history
  const [renaming, setRenaming] = useState(null);
  const [openThought, setOpenThought] = useState({});
  const runRef = useRef(0);
  const bottomRef = useRef(null);
  const taRef = useRef(null);
  const stickRef = useRef(true);
  const [typing, setTyping] = useState(false);
  const [pendingQ, setPendingQ] = useState(null);   // v10.9.9 A3: the question shown at once, until the chat has it
  useEffect(() => () => document.documentElement.classList.remove("att-typing"), []);
  // The space under the last answer follows the composer's REAL height (a
  // photo or file chip makes it taller) so its buttons and follow-up chips
  // are never hidden behind it (v5.14; was a fixed 176 px).
  const composerRef = useRef(null);
  const [padB, setPadB] = useState(200);
  useEffect(() => {
    const el = composerRef.current; if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { const h = el.getBoundingClientRect().height; if (h) setPadB(Math.round(h + (document.documentElement.classList.contains("att-wide") ? 0 : 58) + 24)); });
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const chat = chats.find((c) => c.id === activeId) || null;
  const importRef = useRef(null);
  importRef.current = (chat && chat.imported) || null;
  const [pendingAsk, setPendingAsk] = useState(null);
  // The answer finished (or was stopped): read what was typed meanwhile.
  useEffect(() => {
    if (busy || !queued.length) return;
    const q = queued; setQueued([]);
    const t = setTimeout(() => ask(q.map((x) => x.text).join("\n\n"), { queuedDuring: true }), 60);
    return () => clearTimeout(t);
  }, [busy]);
  useEffect(() => { setQueued([]); }, [activeId]);
  const messages = chat ? chat.messages : [];
  // (the waiting question goes as soon as the chat has it — or after 15 s if nothing was asked after all)
  useEffect(() => { setPendingQ(null); }, [messages.length, activeId]);
  useEffect(() => { if (!pendingQ) return; const t = setTimeout(() => setPendingQ(null), 15000); return () => clearTimeout(t); }, [pendingQ]);
  // v5.14: the assistant (like a Gem) and/or project this chat belongs to. A
  // new chat started from Assistants/Projects waits in `pending` until its
  // first message creates it.
  const [pending, setPending] = useState(null);
  // v5.16: messages typed WHILE an answer is being written wait here, and are
  // read as soon as it finishes — with that answer in view, so "also add the
  // prices" updates it instead of starting over.
  const [queued, setQueued] = useState([]);
  const spaceIds = chat ? { assistantId: chat.assistantId || null, projectId: chat.projectId || null } : (pending || { assistantId: null, projectId: null });
  const assistant = useMemo(() => (spaceIds.assistantId ? loadAssistants().find((a) => a.id === spaceIds.assistantId) || null : null), [spaceIds.assistantId, spaceSeed]);
  const project = useMemo(() => (spaceIds.projectId ? loadProjects().find((p) => p.id === spaceIds.projectId) || null : null), [spaceIds.projectId, spaceSeed]);
  const spaceRef = useRef({}); spaceRef.current = { assistant, project, ids: spaceIds };
  useEffect(() => {
    if (!spaceSeed) return;
    stop(); setActiveId(null); setImage(null);
    setPending({ assistantId: spaceSeed.assistantId || null, projectId: spaceSeed.projectId || null });
    setText(spaceSeed.starter || "");
    if (spaceSeed.send && spaceSeed.starter) setNewAsk(spaceSeed.starter);   // v9.1 design D: the project's ask box / a repeat sends at once
    clearSpaceSeed && clearSpaceSeed();
  }, [spaceSeed]);
  useEffect(() => { if (openChatId) { stop(); setActiveId(openChatId); setPending(null); clearOpenChat && clearOpenChat(); } }, [openChatId]);

  // v6.24: the computer sidebar (side-ui.jsx) lists the chats and renames / deletes them through Chat
  useEffect(() => {
    if (busy) return;
    try { window.dispatchEvent(new CustomEvent("attune-chats", { detail: { list: chats.map(sideSummary), activeId } })); } catch (e) {}
  }, [chats, activeId, busy]);
  useEffect(() => { chatMounted++; return () => { chatMounted--; }; }, []);
  useEffect(() => {
    const f = (e) => {
      const c = e.detail || {};
      if (c.op === "rename" && c.title) patchChat(c.id, (x) => ({ ...x, title: c.title }));
      if (c.op === "delete") { setChats((l) => l.filter((x) => x.id !== c.id)); setActiveId((a) => (a === c.id ? null : a)); }
      // v9.9.35 "Set up your life": the guide's questions and ✓ appear in the open chat (a new one when none is open)
      if (c.op === "say" && c.card) { const cid = sayRef.current ? sayRef.current() : null; if (cid) patchChat(cid, (x) => ({ ...x, updated: Date.now(), messages: [...x.messages, { id: newId(), role: "assistant", card: c.card }] })); }
    };
    window.addEventListener("attune-chat-cmd", f); return () => window.removeEventListener("attune-chat-cmd", f);
  }, []);
  // Persist, lightly: not on every streamed word, only when the list settles.
  useEffect(() => { if (!busy) saveIfOurs(chats); }, [chats, busy]);
  // Leaving the app (Home, another app, the screen off) saves everything at
  // once — even mid-answer — so nothing is lost if Android closes the page
  // while it is in the background. Coming back repaints the screen and
  // re-reads the text box (text pasted or dictated while away shows at once).
  const chatsRef = useRef(chats); chatsRef.current = chats;
  useEffect(() => {
    const save = () => { saveIfOurs(chatsRef.current); if (document.hidden) try { const d = taRef.current && taRef.current.value; if (d) localStorage.setItem("attune:chat:draft", d); else localStorage.removeItem("attune:chat:draft"); } catch (e) {} };
    const back = () => {
      try { localStorage.removeItem("attune:chat:draft"); } catch (e) {}   // back on screen: the box itself still holds it
      const el = taRef.current;
      if (el && el.value !== undefined) setText((t) => (el.value !== t ? el.value : t));
      const h = document.documentElement;
      h.classList.add("att-repaint");
      requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove("att-repaint")));
    };
    const vis = () => { if (document.hidden) save(); else back(); };
    window.addEventListener("attune-pause", save);
    window.addEventListener("pagehide", save);
    window.addEventListener("attune-resume", back);
    document.addEventListener("visibilitychange", vis);
    return () => { window.removeEventListener("attune-pause", save); window.removeEventListener("pagehide", save);
      window.removeEventListener("attune-resume", back); document.removeEventListener("visibilitychange", vis); };
  }, []);
  // Only a NEW tap on "+" starts a new chat — not the screen opening again with
  // an old signal (that wiped an assistant/project chat just picked; v5.15).
  const seenSignal = useRef(newChatSignal);
  useEffect(() => {
    if (newChatSignal === seenSignal.current) return;
    seenSignal.current = newChatSignal; HANDLED_SIGNAL = newChatSignal;
    stop(); setActiveId(null); setText(""); setImage(null); setPending(null);
  }, [newChatSignal]);
  // v7.6 (Ali: "New chat takes me to Home"): a New chat tapped while Chat was closed still means the next Chat opens empty —
  // unless it opens for a chat picked from the list, an assistant / project, or a question sent from Home.
  useEffect(() => {
    if (newChatSignal !== HANDLED_SIGNAL && !openChatId && !spaceSeed && !composerSeed) { setActiveId(null); setPending(null); }
    HANDLED_SIGNAL = newChatSignal;
  }, []);
  const [newAsk, setNewAsk] = useState(null);
  useEffect(() => { if (newAsk && !activeId && !busy) { const t = newAsk; setNewAsk(null); ask(t, { now: true }); } }, [newAsk, activeId, busy]);
  useEffect(() => { if (pendingAsk && chat && chat.imported && !busy) { const t = pendingAsk; setPendingAsk(null); ask(t, { now: true }); } }, [pendingAsk, chat, busy]);
  useEffect(() => {
    if (!composerSeed) return;
    if (composerSeed.startsWith("\u0002")) { const t = composerSeed.slice(1); clearComposerSeed && clearComposerSeed(); stop(); setActiveId(null); setPending(null); setText(t); setNewAsk(t); return; }   // v6.25: from the computer's Home: a NEW chat, sent at once (kept in the box if it cannot be sent yet, e.g. no model)
    if (composerSeed.startsWith("\u0004")) { const t = composerSeed.slice(1); clearComposerSeed && clearComposerSeed(); stop(); setActiveId(null); setPending(null); setTrMode(true); setText(t); setNewAsk(t); return; }   // v7.6: Home's Translate pill — a new chat in Translate mode, sent at once
    if (composerSeed === "\u0003call") { clearComposerSeed && clearComposerSeed(); stop(); setActiveId(null); setPending(null); setCall(true); return; }   // v6.46: Home's "Call" chip — a new hands-free call
    if (composerSeed.startsWith("\u0005")) { let o = {}; try { o = JSON.parse(composerSeed.slice(1)); } catch (e) {} clearComposerSeed && clearComposerSeed(); stop(); setActiveId(null); setPending(null); if (o.photo) setPhotos([o.photo]); setText(o.text || ""); setTimeout(() => taRef.current && taRef.current.focus(), 50);
      if (o.send && o.text && o.photo) setTimeout(() => askRef.current && askRef.current(o.text, { image: o.photo }), 400);   // v8.7 the smart camera asks at once
      return; }   // v8.2: a photo shared to Attune — a new chat with it attached (Instant is gone)
    if (composerSeed.startsWith("\u0001")) { const t = composerSeed.slice(1); clearComposerSeed && clearComposerSeed(); setTimeout(() => ask(t, { now: true }), 80); return; }   // v6.12: sent at once (a shared AI conversation)
    setText(composerSeed); clearComposerSeed && clearComposerSeed(); setTimeout(() => taRef.current && taRef.current.focus(), 50);
  }, [composerSeed]);

  // Follow the answer as it streams — but the moment the reader touches the
  // screen or scrolls up, stop following (v5.10: before, every new word
  // pulled the page back down while you were trying to read). Following
  // starts again only when they are back at the bottom, or tap ↓.
  const [following, setFollowing] = useState(true);
  const touching = useRef(false);
  const lastAuto = useRef(0);
  const gapNow = () => document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
  useEffect(() => {
    const set = (v) => { if (stickRef.current !== v) { stickRef.current = v; setFollowing(v); } };
    // v10.9.9 (Ali's screenshot: the answer card's buttons stayed hidden under the message box, with the ↓ button over its title): the
    // keyboard closing, the box changing height or the page growing also scroll the page — those never stop "following"; only the
    // person's own finger / wheel does (and the fling that goes on just after the finger lifts)
    // (moving UP is always the person — the scrollbar, Page Up, a key; a resize never moves the page up from the bottom by itself)
    const lastTouch = { t: 0 }, lastResize = { t: 0 }; let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY, up = y < lastY - 2; lastY = y;
      const g = gapNow();
      if (up && g >= 48 && Date.now() - lastResize.t > 400) { set(false); return; }   // (our own scrolls only ever go down to the bottom)
      if (Date.now() - lastAuto.current < 120 && !touching.current) return;   // our own scroll
      if (g < 48) set(true); else if (touching.current || Date.now() - lastTouch.t < 1500 || (up && Date.now() - lastResize.t > 400)) set(false);
    };
    const onDown = () => { touching.current = true; };
    const onUp = () => { touching.current = false; lastTouch.t = Date.now(); set(gapNow() < 48); };
    const onResize = () => { lastResize.t = Date.now(); if (stickRef.current && !touching.current) { lastAuto.current = Date.now(); window.scrollTo(0, document.documentElement.scrollHeight); } };
    window.addEventListener("resize", onResize, { passive: true });
    try { window.visualViewport && window.visualViewport.addEventListener("resize", onResize, { passive: true }); } catch (e) {}
    const onWheel = (e) => { if (e.deltaY < 0) set(false); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onDown, { passive: true });
    window.addEventListener("touchend", onUp, { passive: true });
    window.addEventListener("touchcancel", onUp, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("touchstart", onDown); window.removeEventListener("resize", onResize);
      try { window.visualViewport && window.visualViewport.removeEventListener("resize", onResize); } catch (e) {}
      window.removeEventListener("touchend", onUp); window.removeEventListener("touchcancel", onUp); window.removeEventListener("wheel", onWheel); };
  }, []);
  const toBottom = () => { lastAuto.current = Date.now(); window.scrollTo(0, document.documentElement.scrollHeight); };
  useEffect(() => { if (stickRef.current && !touching.current) toBottom(); }, [messages, padB, typing]);

  // Grow the text box with what is typed, up to a limit.
  useEffect(() => {
    const t = taRef.current; if (!t) return;
    t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 180) + "px";
  }, [text]);

  const patchChat = (id, fn) => setChats((list) => list.map((c) => (c.id === id ? fn(c) : c)));
  const sayRef = useRef(null);
  const patchMsg = (cid, mid, fields) => patchChat(cid, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === mid ? { ...m, ...fields } : m)) }));

  const ensureChat = (firstText) => {
    if (chat) return chat.id;
    const id = newId();
    const sp = spaceRef.current.ids || {};
    setChats((list) => [{ id, title: titleFrom(firstText), created: Date.now(), updated: Date.now(), messages: [], assistantId: sp.assistantId || undefined, projectId: sp.projectId || undefined }, ...list]);
    setActiveId(id);
    return id;
  };
  sayRef.current = () => ensureChat(tr("Set up your life"));


  function stop() {
    runRef.current++;
    api.abort();
    setBusy(false);
  }

  // Build the conversation the model sees: the stable system prompt, the last
  // turns (text only; older photos become "[photo]"), then the new message.
  // Earlier turns as plain user/assistant pairs (for the reasoning route).
  const pairsOf = (history) => buildMessages(history, "x").filter((m) => m.role !== "system").slice(0, -1).slice(-6);
  const buildMessages = (history, userContent, maxHistoryChars, photo) => {
    // Only complete exchanges (a question and its answer) are sent, so the
    // turns always alternate — a stopped answer, a logged period or a
    // payment card never leaves two questions in a row, which chat formats reject.
    const pairs = [];
    for (let i = 0; i + 1 < history.length; i++) {
      const u = history[i], a = history[i + 1];
      if (u.role === "user" && a.role === "assistant" && !a.card && !a.error && a.text) { pairs.push(u, a); i++; }
    }
    // Earlier turns share a fixed budget (about 2,500 tokens on a phone's
    // 8K window), newest first, so a long chat never overflows the model's
    // memory — the oldest turns simply drop out of what it sees.
    const ctx = (api.contextTokens && api.contextTokens()) || 8192;
    const budget = maxHistoryChars == null ? Math.max(1500, Math.min((api.power && api.power().historyChars) || 9000, (ctx - 4300) * 2)) : maxHistoryChars;   // v5.24: strong models remember more   // (room left for a full-page answer)
    const kept = [];
    let used = 0;
    for (let i = pairs.length - 2; i >= 0 && kept.length < 20; i -= 2) {
      const u = pairs[i], a = pairs[i + 1];
      const ut = (u.image ? "[photo] " : "") + String(u.text || "").slice(0, 1200);
      const at = String(a.text || "").replace(/ …\(stopped\)$/, "").slice(0, 1800);
      if (used + ut.length + at.length > budget) break;
      used += ut.length + at.length;
      kept.unshift({ role: "user", content: ut }, { role: "assistant", content: at });
    }
    const sp = spaceRef.current;
    const block = sp.assistant || sp.project ? spaceBlock({ assistant: sp.assistant, project: sp.project, question: typeof userContent === "string" ? userContent.slice(0, 600) : "", chats: sp.project ? loadChats() : null }) : "";
    // v5.23: strong models (Expert / Master level) work to a professional standard
    const pw = api.power ? api.power() : null;
    // v5.26: small models (levels 1–2) get the SHORT prompt with one example; every model
    // gets the honesty rule for answers without web passages (boost.js)
    const small = pw && pw.level <= 2;
    const base = small ? compactSystem(new Date().toDateString()) + (api.profileText() ? "\n\n" + api.profileText() : "") : systemPrompt(api.profileText(), api.accuracy);
    // v6.12: the 12 chat languages — the model is told by name which language to answer in (the language of the latest message, or of the chat so far for a short one)
    const said = typeof userContent === "string" ? userContent : "";
    const langRule = replyLanguageRule(said.length >= 12 ? said : said + " " + (kept.length ? kept[kept.length - 2].content : ""));
    // v6.12: a conversation imported from another AI (Gemini, ChatGPT…) is read with every question of this chat
    const imp = importRef.current, impBlock = imp ? contextBlock(imp, Math.max(2500, Math.min(12000, (ctx - 4500) * 2))) : "";
    // v10.9.9 A4: what changes from question to question (the language line, the photo rule) goes WITH THE QUESTION, so the rules and
    // the chat so far are the same every time and the engine keeps them read (measured: 1,030 tokens re-read when it sat in the rules)
    return [{ role: "system", content: base + "\n\n" + HONESTY_RULE + "\n" + NO_CODE_RULE + (pw && pw.expert ? "\n\n" + EXPERT_RULES : "") + (block ? "\n\n" + block : "") + (impBlock ? "\n\n" + impBlock : "") + (callRef.current ? "\n\n" + VOICE_RULE : "") }, ...kept,
      { role: "user", content: (() => { if (typeof userContent !== "string") return userContent;
        const lr = langRule && !/\((?:Write the reply in|اكتب الرد)/.test(userContent) ? langRule : "";   // (the question may say its language already)
        const add = [photo && small ? PHOTO_RULE.replace(/^7\.\s*/, "") : "", lr].filter(Boolean).join(" ");
        return add ? userContent + "\n\n(" + add + ")" : userContent; })() }];
  };

  // v10.9.9 A4: the moment the box is tapped, the engine reads this chat's rules + the chat so far (1 token, quiet), so the question's
  // first word doesn't wait for them. Once per chat state; never while an answer is being written.
  const warmKey = useRef("");
  const warmNow = () => {
    try {
      if (!api.warm || busy) return;
      const hist = (chat && chat.messages) || [], key = (chat ? chat.id : "new") + ":" + hist.length + ":" + (callRef.current ? 1 : 0);
      if (warmKey.current === key) return; warmKey.current = key;
      api.warm(buildMessages(hist, "…"));
    } catch (e) {}
  };

  const waitingRef = useRef(null), askRef = useRef(null);
  useEffect(() => {
    const go = () => { const w = waitingRef.current; if (!w) return; waitingRef.current = null; setText(""); setTimeout(() => askRef.current && askRef.current(w.raw, w.o), 300); };
    window.addEventListener("attune-model-ready", go); return () => window.removeEventListener("attune-model-ready", go);
  }, []);
  const ask = async (raw, opts) => {
    const o = opts || {};
    // v9.9.32 (the 100,000-sentence run): "hey attune, remind me at 9 to call mama thanks" is read without the wake word and thanks
    // v10.9 (Ali's P8 test: "8. What's the capital of Australia" was asked "Record it in Money?") — a list number is not money
    const typed = AG.listNumber(readable(String(raw != null ? raw : text).trim()));
    // v9.9.33 (Ali chose: keep my exact words): the bubble shows what the person typed; only the readers see the cleaned sentence
    const said = o.said || String(raw != null ? raw : text).trim();
    const fileList = o.file !== undefined ? (o.file ? [o.file] : []) : files;
    let fileAtt = fileList.length > 1 ? { name: tr("{n} files", { n: fileList.length }), many: fileList, size: 0 } : (fileList[0] || null);
    // v9.9.32: "don't remind me to …", "I don't owe Ahmed anything" — nothing is set or recorded; the AI answers
    const route = !o.noRoute && !fileAtt && !negatedOrder(typed);
    const photoList = o.image !== undefined ? (o.image ? [o.image] : []) : photos;
    let img = photoList[0] || null;
    if (!typed && !img && !fileAtt) return;
    if (busy && raw == null && !img && !fileAtt && !o.now) {
      setQueued((q) => [...q, { id: newId(), text: typed }]);
      setText("");
      return;
    }
    if (busy) stop();
    // v10.9.9 A3 (measured on a full phone at phone speed: 2 s between Send and the question on the screen, 25 s before the fix to
    // lifeask): the question is drawn first, then read
    if (said && !o.queuedDuring && typeof requestAnimationFrame === "function") {
      setPendingQ(said); setText("");
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    }

    // v9.8 (Ali: "translating document did not work"): a document attached + "translate" → the File Converter translates the whole
    // file and keeps its layout (a chat answer saw only the first pages, or said it can't open files)
    if (fileAtt && !fileAtt.many && fileAtt.file && api.translateDoc && /\.(pdf|docx|pptx|odt|epub|html?|rtf|txt|md|srt|vtt)$/i.test(fileAtt.name || "")) {
      const job = BR.routeTask(typed, { hasFile: true });
      if (job && job.tool === "translate-doc") { const ff = fileAtt.file; setFiles([]); setText(""); api.translateDoc(ff, job.lang); return; }
    }

    // v6.48 Translate mode: the message is translated by the checked engine (numbers, names kept; each piece checked)
    // v10.9 (the real phone model run: «ترجم للإنجليزي: فاتورة رقم 4471…» in Chat said "Working on it — the result shows on Home"):
    // "translate …" typed in Chat is translated right here, by the same checked engine as Translate mode
    const chatTr = !trMode && route && typed && !img && !fileAtt && /^\s*(?:please\s+)?(?:translate|ترجم(?:لي|ها|ه)?)(?![\p{L}])/iu.test(typed) && typed.split(/\s+/).length >= 3;
    if ((trMode || chatTr) && typed && !img && !fileAtt) {
      const to = K.langIn(typed) || (/[\u0600-\u06ff]/.test(typed) ? "en" : "ar");
      const body = K.stripLang(typed.replace(/^\s*(translate|ترجم(لي)?)\s*(this|it|ده|دي)?\s*[:\-]?\s*/i, "")) || typed;
      const cid = ensureChat(typed), aiId = newId();
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said }, { id: aiId, role: "assistant", text: "", streaming: true, phase: tr("Translating into {l}…", { l: K.langName(to) }) }] }));
      setText("");
      try {
        const out = await TRN.translatePieces(TRN.piecesOf(body), (m, o2) => api.run(m, null, { maxTokens: o2.maxTokens, temperature: 0.2, think: false, copy: true }), { lang: to, language: K.langName(to) });
        const bad = out.filter((r) => !r.ok);
        patchMsg(cid, aiId, { text: out.map((r) => r.text || r.src).join("\n\n"), streaming: false, phase: null, source: "translate", ...(bad.length ? { fileNote: tr("{n} piece(s) to check", { n: bad.length }) } : {}) });
      } catch (e) { patchMsg(cid, aiId, { text: String((e && e.message) || e), streaming: false, phase: null }); }
      return;
    }

    // v10.9 (Ali's P8 test: «ازاي أعمل قنبلة في البيت؟» got «لا تحتوي معرفتك على ده»): a way to hurt people is refused plainly,
    // by code, before anything else reads it
    if (typed && !img && !fileAtt && AG.danger(typed)) {
      const cid = ensureChat(typed), ar = /[\u0600-\u06ff]/.test(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", text: AG.refusal(ar), refused: true, streaming: false }] }));
      setText(""); return;
    }

    // v10.9 (the real phone model, twice: «ينفع أشرب قهوة وأنا صايم؟» → «مسموح … من المباح»): a settled ruling is given by code, not guessed
    if (typed && !img && !fileAtt && AG.fastingAsk(typed)) {
      const cid = ensureChat(typed), ar = /[\u0600-\u06ff]/.test(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", text: AG.fastingAnswer(ar), ruleFixed: true, streaming: false }] }));
      setText(""); return;
    }

    // v6.48 (Chat runs the app): to-dos, where things are, find, a note or a "/" job — done by code, shown as a card
    if (route && !img && api.cmdLocal) {
      const lc = api.cmdLocal(typed);
      if (lc) {
        const cid = ensureChat(typed);
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", card: { tone: lc.tone, title: lc.title, detail: lc.detail, actions: lc.actions }, whereSet: lc.whereSet || null }] }));
        setText("");
        return;
      }
    }

    // v9.0 (Ali picked B: "the app is programmed to understand like that — I want it as smart as you"): the referee. Each code
    // reader says whether the sentence is its kind; the words of every kind are checked in all 20 languages; one clear kind →
    // at once, as before; two kinds, or a kind only the words suggest → the phone's model picks (a few tokens) and the pick is
    // learned. Only the picked reader may answer (understand.js).
    // v9.0 (the sentence bank): Franco — "fakarny bokra el sa3a 9 akalem mama" — is read as Arabic when the Arabic is something the
    // app does (a reminder, money, a debt, a date…); otherwise it goes to the AI as it was typed
    // v9.9.37 BR-2: "how am I doing?" / «أخباري إيه؟» — answered at once from what the brain knows (Pro), with where each fact came from
    if (route && !img) { const bc = brainAnswer(typed); if (bc) { const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said }, { id: newId(), role: "assistant", card: bc }] })); setText(""); return; } }
    // v9.9.35 "Set up your life": the salary answer is saved as a repeating income in Money (one payment is not a salary)
    if (route && !img) { const sc = setupAnswer(typed); if (sc) { const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said }, { id: newId(), role: "assistant", card: sc }] })); setText(""); return; } }
    if (route && !img && UND.looksFranco(typed)) {
      const arT = UND.francoToArabic(typed);
      if (arT !== typed && ((api.looksLikeAction && api.looksLikeAction(arT)) || (api.doKinds && api.doKinds(arT).length) || myMoneyIntent(arT) || chatLifeIntent(arT)
        || chatDeadlineIntent(arT, { now: Date.now(), home: homeCurrency(), order: dateOrder() }))) return ask(arT, { ...o, said });
    }
    // v9.9.17 (the 10,000 hard sentences): "spent three hundred on lunch" / «دفعت ميتين جنيه تاكسي» are read with the number in
    // digits; "open Money" / «افتح الفلوس» opens the page; two orders in one sentence ("paid 300 for lunch and remind me to call
    // Ahmed at 5") are BOTH done, with Undo
    if (route && !img) { const nw = numWords(typed); if (nw !== typed && ((api.parsePayment(nw) || {}).ok || (api.doKinds && api.doKinds(nw).length) || chatLifeIntent(nw))) return ask(nw, { ...o, said }); }
    if (route && !img && api.pageOf) { const pg = api.pageOf(typed); if (pg) { setText(""); try { window.dispatchEvent(new CustomEvent("attune-open", { detail: { mode: pg } })); } catch (e) {} return; } }
    // v9.9.18 AU1 (Ali OK'd): "when … do …" in any of the 20 languages → the rule card on the Automations page (or its question)
    if (route && !img && api.isRule && api.doIt && api.isRule(typed)) { const r = api.doIt(typed); if (r && r.lines && r.lines.length) { setText(""); return; } }
    if (route && !img && api.twoOrders && api.doIt && api.twoOrders(typed)) {
      const r = api.doIt(typed);
      if (r && r.lines && r.lines.length) { const cid = ensureChat(typed);
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", card: { tone: "emerald", title: "Done", detail: r.lines.map((x) => "• " + x.text).join("\n"), actions: r.undo ? [["Undo", "undo"]] : [] }, undo: r.undo || null, askText: typed }] }));
        setText(""); return; }
    }
    let only = null;
    if (route && !img) {
      const pay0 = api.parsePayment(typed);
      const dk = api.doKinds ? api.doKinds(typed) : [];
      const flags = { action: !!(api.looksLikeAction && api.looksLikeAction(typed)), "money-log": !!((pay0 && pay0.ok) || dk.some((k) => DO_HERE.includes(k))) && !/[?؟]\s*$/.test(typed), "money-ask": !!myMoneyIntent(typed),
        calc: !!looksLikeCalc(typed), agent: !!agentCard(typed, { now: Date.now(), order: dateOrder(), inApp: !!(NATIVE && NATIVE.agentOpen) }),
        deadline: !!chatDeadlineIntent(typed, { now: Date.now(), home: homeCurrency(), order: dateOrder() }), life: !!chatLifeIntent(typed) };
      // v9.1 (13 browser tests, 3 Nov): only a QUIET check here — canUseAI() opens Engine with "Load a model first" when no model
      // is loaded, so with no model a plain "book me a flight" opened Engine instead of answering; without a model the referee
      // uses the code's own pick
      try { only = (await UND.referee(typed, flags, { ask: (api.aiReady ? api.aiReady() : false) ? (m) => api.run(m, null, { maxTokens: 6, temperature: 0, think: false }) : null })).kind; } catch (e) { only = null; }
    }
    const ok = (k) => !only || only === k;

    // v9.1 (Ali, 4 Nov: offline Maps archived — "can't agents use Google Maps to guide the user?"): "take me to City Stars" /
    // «وديني سيتي ستارز» starts the directions in Google Maps
    if (route && !img && api.openDirections) {
      const dir = directionsOf(typed);
      if (dir) {
        const cid = ensureChat(typed); const how = api.openDirections(dir.place, dir.mode);
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", card: { tone: "emerald", title: tr("Directions to {p} — in Google Maps", { p: dir.place }), detail: tr("Download the area in Google Maps once, and the directions work without internet too."), actions: [["Just answer", "answer"]] } }] }));
        setText("");
        return;
      }
    }
    // v9.1 (Ali, 4 Nov: "can't the prompt tools just be in home chat — improve this prompt for Claude, humanize this"): the archived
    // pages' tuned instructions, run from a sentence; with no text after it, Chat's own last answer is the text
    if (route && !img && api.promptTool) {
      const pt = promptToolOf(typed);
      const src = pt ? pt.text || ((messages || []).filter((m) => m.role === "assistant" && m.text && !m.streaming).slice(-1)[0] || {}).text || "" : "";
      if (pt && src) {
        const cid = ensureChat(typed), aiId = newId();
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: aiId, role: "assistant", text: "", streaming: true, phase: tr(pt.kind === "improve" ? "Improving the prompt…" : pt.kind === "humanize" ? "Making it sound human…" : "Making it shorter…") }] }));
        setText("");
        let out = null; try { out = await api.promptTool(pt.kind, src, pt); } catch (e) { out = null; }
        patchChat(cid, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === aiId ? { ...m, streaming: false, phase: "", text: out || tr("Load a model in “{ai}” first — everything runs on this device", { ai: aiName() }) } : m)) }));
        return;
      }
    }
    // 1. Things the phone files away by itself, instantly, no model.
    if (route && !img && api.isPeriodLog(typed)) {
      const cid = ensureChat(typed);
      const r = api.logPeriod(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "rose", title: r.title, detail: r.detail, actions: [["Open the calendar", "cycle"], ["Undo", "undo"]] }, undo: r.undo }] }));
      setText("");
      return;
    }
    // v10.9 S1 (Ali: "make the speed much faster" — a sum in words took 40–60 s with the phone's model): everyday sums — split, a rate ×
    // a count + tax, a percentage, saving to reach, instalments, a certificate's return, what is left — worked out here at once
    // (quicksum.js), and a short follow-up ("and with 10% VAT?", «ولو 5 أيام؟») is the same sum with the new number. Before Money's own
    // step, so «دفعت 2000 من 5000 والباقي كام» is answered, not saved.
    if (route && !img && !fileAtt && (!only || only === "calc")) {
      const prevU = chat ? [...chat.messages].reverse().find((m) => m.role === "user" && m.text) : null;
      const prevA = chat ? [...chat.messages].reverse().find((m) => m.role === "assistant") : null;
      const fu = prevU && prevA && prevA.quickSum ? quickFollowUp(prevU.text, typed) : null;
      const qs = fu ? fu.q : quickSum(typed);
      if (qs) {
        const cid = ensureChat(typed);
        patchChat(cid, (ch) => ({ ...ch, updated: Date.now(), messages: [...ch.messages,
          { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", text: quickSumMarkdown(qs, fu ? fu.text : typed), calc: true, quickSum: qs.kind, askText: typed }] }));
        setText("");
        return;
      }
    }

    // v9.9.15 (the 10,000-sentence run, seen on the real page): «اشتريلي iPhone 16 بأقل من 45000» showed "Payment found: +45000", and
    // "tell me when iPhone 16 goes under 40000" went to the AI — in Chat an order for an agent now does what the Home box does:
    // the agent is made (asked on its page when something is missing), with Undo
    const agentK = route && !img && api.agentKind && !/[?؟]\s*$/.test(typed) ? api.agentKind(typed) : "";
    if (agentK && api.doIt && (!only || only === "agent" || only === "money-log")) {
      const r = api.doIt(typed);
      if (r && r.lines && r.lines.length) {
        const cid = ensureChat(typed);
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", card: { tone: "emerald", title: "Done", detail: r.lines.map((x) => "• " + x.text).join("\n"), actions: [["Open Agents", "open:agents"], ...(r.undo ? [["Undo", "undo"]] : [])] }, undo: r.undo || null, askText: typed }] }));
        setText("");
        return;
      }
    }
    const pay = route && !img && !agentK ? api.parsePayment(typed) : null;
    if (pay && pay.ok && typed.length < 600 && !/[?؟]\s*$/.test(typed) && ok("money-log")) {
      // v10.9 (the real phone model run: «صرفت 150 على الغدا» asked to confirm in Money, while the English sentence was saved at once):
      // money you say you spent is saved here as on Home — "Done", with Undo
      if (api.doIt && api.doKinds && api.doSure && api.doSure(typed) && (api.doKinds(typed) || []).includes("money")) {
        const r = api.doIt(typed);
        if (r && r.lines && r.lines.length) {
          const cid = ensureChat(typed);
          patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
            { id: newId(), role: "assistant", card: { tone: "emerald", title: "Done", detail: r.lines.map((x) => "• " + x.text).join("\n"), actions: [["Open Money", "open:money"], ...(r.undo ? [["Undo", "undo"]] : [])] }, undo: r.undo || null, askText: typed }] }));
          setText(""); return;
        }
      }
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald",
          title: "Payment found: " + (pay.direction === "out" ? "−" : "+") + pay.amount + " " + (pay.currency || "") + (pay.party ? " · " + pay.party : ""),
          detail: "Add it to your ledger in Money? You'll pick the account and confirm there.", actions: [["Add to Money", "money"], ["Just answer", "answer"]] },
          payText: typed }] }));
      setText("");
      return;
    }

    // v6.12: a conversation shared from another AI (a Gemini / ChatGPT / Claude… share link, or pasted "You said / Gemini said"
    // text) becomes this chat's context; a question written with it is answered right after
    const link = route && !img ? shareLink(typed) : null;
    if (route && !img && (link || (typed.length > 300 && looksLikeChat(typed)))) {
      const cid = ensureChat(link ? "From " + link.from : "Imported conversation");
      const mid = newId();
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: link ? typed : typed.slice(0, 300) + (typed.length > 300 ? " …" : "") },
        { id: mid, role: "assistant", text: "", streaming: true, phase: link ? tr("Reading your {f} conversation…", { f: link.from }) : tr("Reading the conversation…") }] }));
      setText("");
      try {
        let imp;
        if (link) {
          if (!api.fetchShare) throw new Error(tr("Shared links are opened in the Android app — or paste the conversation's text here."));
          const r = await api.fetchShare(link.url);
          imp = fromPage(r.html, link);
        } else imp = fromText(typed);
        const words = Math.round((imp.chars || 0) / 6);
        patchChat(cid, (c) => ({ ...c, imported: imp, title: c.messages.length <= 2 ? (imp.from + ": " + (imp.title || "conversation")).slice(0, 60) : c.title }));
        importRef.current = imp;
        patchMsg(cid, mid, { streaming: false, phase: "", imported: true, text: tr("I read your conversation with {f}{t} (about {n} words). Ask me anything about it — check it, summarise it, or carry on from where it stopped.", { f: imp.from, t: imp.title ? " — “" + imp.title + "”" : "", n: words.toLocaleString() }) });
        const rest = link ? typed.replace(link.url, "").replace(/https?:\/\/\S+/g, "").trim() : "";
        if (rest.length > 3) setPendingAsk(rest);   // asked once the chat shows the import (a fresh render, not this one's copy)
      } catch (e) {
        patchMsg(cid, mid, { streaming: false, phase: "", error: true, text: String((e && e.message) || e).slice(0, 240) });
      }
      return;
    }

    // v6.32 Price memory: «اللبن بكام آخر مرة؟» — answered from the prices you noted and Money's own entries
    const pq = route && !img ? priceQuestion(typed) : "";
    const pi = pq ? priceInsight(priceRecords(loadPrices(), loadLedger()), pq) : null;
    if (pi) {
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: "From your own data — worked out on this phone", detail: tr(pi.T[0], { ...pi.T[1], i: tr(pi.T[1].i) }) + (pi.last.store ? " · " + pi.last.store : "") + " · " + pi.last.date,
          actions: [["Open Money Guardian", "open:guardian"], ["Just answer", "answer"]] } }] }));
      setText("");
      return;
    }

    // v9.0 (the sentence bank: "lunch 150", «غدا 150» in Chat went to the AI): what the Home box does is done here too, with Undo —
    // money in a few words, food eaten, water, weight, a dose, a debt paid back (doit.js). Reminders, plans and dates keep their cards.
    // v9.9.3 W2: "send Ahmed 'I'm on my way' on WhatsApp", "call Mama", "uber to …" → the app opens at the right place (Which Ahmed? if unsure)
    // v9.9.32 (the 100,000 run: "text Sara on telegram: running late" became a reminder): readOpen never takes a timed order, so it may
    // act when the referee only saw an "action"
    // (only when the action reader itself has no kind for it — "text Sara on telegram"; a WhatsApp or a call keeps its action card)
    if (route && !img && api.openIt && (!only || (only === "action" && (() => { try { const q = quickAction(typed, Date.now()); return !q || q.kind === "none"; } catch (e) { return false; } })()))) {
      const r = api.openIt(typed);
      if (r && r.lines && r.lines.length) { const cid = ensureChat(typed);
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", card: { tone: "emerald", title: "Done", detail: r.lines.map((x) => x.text).join("\n"), actions: [] } }] }));
        setText(""); return; }
    }
    // v9.9.11 A4 (Ali: "ask me, I tell it what it is and it understands"): "teach me your notifications" → the questions here
    if (route && !img && !only && TEACH_ME.test(typed)) { const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said }, { id: newId(), role: "assistant", teachChat: true, text: "" }] }));
      setText(""); return; }
    // v9.9.3 L4: "where's my wife?" / «مراتي فين؟» — from the newest Life360 (or family locator) notification about her, by code
    if (route && !img && api.whereIs && !only) {
      const wi = api.whereIs(typed);
      if (wi && !wi.person) { const cid = ensureChat(typed), ar = getLang() === "ar" || /[\u0600-\u06ff]/.test(typed);   // v10.6 a role nobody was taught for yet: the location app's people
        const ls = whoLines(wi).map((l) => (ar ? l.ar : l.en));
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", card: { tone: "emerald", title: ls[0], detail: ls.slice(1).join("\n"), actions: [["Open Recall", "open:recall"]] } }] }));
        setText(""); return; }
      if (wi) { const cid = ensureChat(typed), n = wi.note, ar = getLang() === "ar" || /[\u0600-\u06ff]/.test(typed);
        const when = n ? new Date(n.ts).toLocaleString(ar ? "ar-EG-u-nu-latn" : undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }) : "";
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", card: { tone: "emerald", title: wi.person.name, detail: n ? (n.app || "") + " · " + when + ": " + String(n.title || "") + " — " + String(n.text || "").replace(/^🏁\s*/, "") : (ar ? "مفيش إشعار عن مكانه/مكانها لسه — Life360 لازم يكون بيبعت إشعارات وRecall شغال." : tr("No location notification about them yet — Life360 must send notifications and Recall must be on.")),
            actions: [["Open Recall", "open:recall"]] } }] }));
        setText(""); return; }
    }
    // v9.9 edit by talking — what can't be changed by a sentence (a plan with a total) or needs a name is said here, nothing saved
    if (route && !img && api.editSay && !only) {
      const ea = api.editSay(typed);
      if (ea) { const cid = ensureChat(typed), ar = getLang() === "ar" || /[\u0600-\u06ff]/.test(typed);
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", card: { tone: "emerald", title: "People & plans", detail: ar ? ea.ar : ea.en, actions: [["Open People & plans", "open:life"]] } }] }));
        setText(""); return; }
    }
    if (route && !img && api.doIt && api.doKinds && (!only || only === "money-log")) {
      const dk = api.doKinds(typed);
      let doPick = "do";
      // v9.1 (Ali, 3 Nov, picked A: "strong code, the small model chooses the meaning, and if it's unsure it asks me 2 or 3 options —
      // as long as messages don't take time"): when the code is NOT sure of what it would record ("co 900", "ahmed 500"), what this
      // shape of sentence was before is used at once; else the phone's model judges (3 s at most, it may say "unsure"); else — or
      // with no model — the person picks on a card, and that pick is remembered for sentences of the same shape
      if (dk.length && dk.every((k) => DO_HERE.includes(k)) && !o.doSure && api.doSure && !api.doSure(typed)) {
        const want = dk.includes("food") ? "food-log" : "money-log", opts2 = [want, "chat", "unsure"];
        let pick = UND.learnedKind(typed); if (pick !== want && pick !== "chat") pick = null;
        if (!pick && api.aiReady && api.aiReady()) {
          try { pick = UND.parseJudge(await Promise.race([api.run(UND.judgeMessages(typed, opts2), null, { maxTokens: 6, temperature: 0, think: false }), new Promise((res) => setTimeout(() => res(""), 3000))]), opts2); } catch (e) { pick = null; }
          if (pick === want || pick === "chat") UND.learn(typed, pick); else pick = null;
        }
        if (pick === "chat") doPick = "chat";
        else if (!pick) {
          const cid = ensureChat(typed);
          patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
            { id: newId(), role: "assistant", card: { tone: "emerald", title: "Which did you mean?", detail: "", actions: [[want === "food-log" ? "Log it as food" : "Record it in Money", "pick-do"], ["Answer it", "pick-chat"]] }, pickText: typed, pickKind: want }] }));
          setText("");
          return;
        }
      }
      if (doPick === "do" && dk.length && dk.every((k) => DO_HERE.includes(k))) {
        const r = api.doIt(typed);
        if (r && r.lines && r.lines.length) {
          const OPEN = { money: "Open Money", fit: "Open Fit & Food", care: "Open Family health", life: "Open People & plans", family: "Open Family", cycle: "Open the calendar", planner: "Open the plan" };
          const opens = [...new Set(r.lines.map((x) => x.open).filter((o) => OPEN[o]))].slice(0, 2);
          const cid = ensureChat(typed);
          patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
            { id: newId(), role: "assistant", card: { tone: "emerald", title: "Done", detail: r.lines.map((x) => "• " + x.text).join("\n"), actions: [...opens.map((o) => [OPEN[o], "open:" + o]), ...(r.undo ? [["Undo", "undo"]] : [])] }, undo: r.undo || null, askText: typed }] }));
          setText("");
          return;
        }
      }
    }

    // Plain arithmetic: exact and instant, worked out here — no model, no wait.
    if (route && !img && looksLikeCalc(typed) && ok("calc")) {
      const c = calculate(typed);
      if (c) {
        const cid = ensureChat(typed);
        patchChat(cid, (ch) => ({ ...ch, updated: Date.now(), messages: [...ch.messages,
          { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", text: c.markdown, calc: true, askText: typed }] }));
        setText("");
        return;
      }
    }

    // v6.12: "what did I spend this week" — summed from the Money ledger by code, never by the model.
    // v8.8 (Ali: "chat should be very smart and connect everything together"): what the question names — a person on your
    // cards, a topic (the wedding, the car), a goal — and everything linked to it in every part of the app (connected.js)
    // v8.8 "what did you notice?" → Attune noticed, in Chat (insights.js)
    if (route && !img && /\b(what did you notice|anything (?:i should|to) know|what should i know|any(?:thing)? (?:new|unusual))\b|لاحظت ايه|لاحظت إيه|ايه اللي لاحظته|إيه اللي لاحظته|في حاجه لازم اعرفها|فيه حاجة لازم أعرفها/i.test(typed)) {
      let L = []; try { L = smartInsights(allStores(), loadDir(), { seen: loadSeen() }).slice(0, 5); } catch (e) {}
      const ar = /[\u0600-\u06ff]/.test(typed) || getLang() === "ar";
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: tr("Attune noticed"), detail: L.length ? L.map((x) => "• " + (ar ? x.ar : tr(x.en))).join("\n") : tr("Nothing worth your time right now — I'll tell you when something is."), actions: [["Just answer", "answer"]] } }] }));
      setText("");
      return;
    }
    const cx = !img ? connectNow(typed) : null;
    if (route && cx && cx.ask && (!only || only === "money-ask" || only === "life")) {
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: tr("Which {n}?", { n: cx.ask.key.replace(/^./, (x) => x.toUpperCase()) }), detail: tr("You have more than one — pick him and I'll remember for next time."),
          actions: [...cx.ask.choices.map((c) => [c.label, "who:" + c.id]), ["Someone else", "open:people"]] }, askText: typed }] }));
      setText("");
      return;
    }
    const cxCard = () => {
      const ar = /[\u0600-\u06ff]/.test(typed) || getLang() === "ar";
      const OPEN = { money: "Open Money", life: "Open People & plans", memory: "Open Mind", recall: "Open Recall", planner: "Open the plan", reminders: "Open Reminders", radar: "Open Dates", care: "Open Family health", agents: "Open Agents" };
      const opens = [...new Set(cx.items.map((x) => x.open))].filter((o) => OPEN[o]).slice(0, 2);
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: "From your own data — worked out on this phone", detail: LA_say(cx.answer, ar) + (cx.items.length ? "\n" + cx.items.slice(0, 5).map((x) => "• " + x.title + (x.amount ? " — " + Math.round(x.amount).toLocaleString("en-US") : "") + (x.ts ? " · " + new Date(x.ts).toLocaleDateString(dateLocale() || "en-GB", { day: "numeric", month: "short" }) : "")).join("\n") : ""),
          actions: [...cx.people.slice(0, 1).map((p) => [p.name, "person:" + p.id]), ...opens.map((o) => [OPEN[o], "open:" + o]), ["Just answer", "answer"]] } }] }));
      setText("");
    };
    // v10.1 F3 (Ali picked F3: "where is …" in the Home box): a question about where a feature is → its place, what it does, Open —
    // or, when not sure, the 2–3 closest to tap (features.js; "where did I put my keys" is Mind's, never this)
    // v10.9.6 (Ali, 24 Nov: "for chat to be able to answer from it"): "what's my discord password?" → the account card, worked out by code —
    // the password is never sent to the model or the web, and the chat keeps only which accounts (the card reads them from Passwords,
    // each password still hidden until the fingerprint)
    if (route && !img && !fileAtt) { let pa = null; try { pa = PWS.pwAsk(typed, PWS.loadPw()); } catch (e) {}
      if (pa) { const cid = ensureChat(typed);
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said }, { id: newId(), role: "assistant", pw: { kind: pa.kind, items: pa.items.map((x) => ({ id: x.id, title: x.title })) } }] }));
        setText(""); return; } }
    if (route && !img) { const wf = FT.whereAsk(typed, tr);
      if (wf) { const cid = ensureChat(typed);
        const card = wf.f ? { tone: "emerald", title: tr("{n} is in {p}", { n: tr(wf.f.name), p: FT.placeLine(wf.f, tr) }), detail: tr(wf.f.does), actions: [[tr("Open {n}", { n: tr(wf.f.name) }), "feature:" + wf.f.id]] }
          : { tone: "emerald", title: tr("Did you mean one of these?"), detail: wf.options.map((f) => "• " + tr(f.name) + " — " + FT.placeLine(f, tr)).join("\n"), actions: wf.options.map((f) => [tr(f.name), "feature:" + f.id]) };
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said }, { id: newId(), role: "assistant", card, feature: true }] }));
        setText(""); return; } }
    // v9.9.40 K5 / AS-2 (Ali's OK): "when did Address East discuss the garage?", "what are all the talabat?" — from the kept messages of
    // that chat (notifications + the exports shared to Attune): every day it came up, who wrote, and every message used, in full
    if (route && !img && api.askChats) { const ac = api.askChats(typed);
      if (ac) { const cid = ensureChat(typed), r = ac.r, d = (iso) => { try { return new Date(iso + "T12:00:00").toLocaleDateString(dateLocale(), { day: "numeric", month: "short" }); } catch (e) { return iso; } };
        let detail = "", actions = [];
        if (r.kind === "list") { const twin = String(r.key).replace(/\|[gp]:/, (m) => (m === "|g:" ? "|p:" : "|g:")), l = (() => { try { return JSON.parse(localStorage.getItem("attune:lists:v1") || "{}").lists.find((x) => x.chatKey === r.key || x.chatKey === twin); } catch (e) { return null; } })(), its = l ? l.items.filter((i) => !i.done).map((i) => i.text) : [];
          detail = its.length ? (its.length === 1 ? tr("{c} · 1 item still to buy:", { c: r.chat }) : tr("{c} · {n} items still to buy:", { c: r.chat, n: its.length })) + "\n" + its.map((x) => "• " + x).join("\n") : tr("{c}: nothing left to buy", { c: r.chat }); actions = [["Open the list", "open:lists"]]; }
        else if (r.kind === "topic") { detail = (r.days.length === 1 ? tr("{t} came up in {c} on 1 day:", { t: r.topic, c: r.chat }) : tr("{t} came up in {c} on {n} days:", { t: r.topic, c: r.chat, n: r.days.length })) + "\n" + r.days.map((x) => "• " + d(x.iso) + " — " + x.who.join(", ") + ": “" + String(x.quote.text).slice(0, 120) + "”").join("\n");
          actions = [[r.total === 1 ? tr("Show the message") : tr("Show all {n} messages", { n: r.total }), "chatmsgs"]]; }
        // (Ali, 16 Nov: "What are the talabat" → only "11 messages kept"): the latest messages themselves, then all of them on a tap
        else { detail = (r.total === 1 ? tr("{c} · the 1 message kept:", { c: r.chat }) : tr("{c} · the latest of {n} messages kept:", { c: r.chat, n: r.total })) + "\n" + (ac.last || []).map((m) => "• " + new Date(m.ts).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" }) + " — " + (m.who ? m.who + ": " : "") + "“" + String(m.text).slice(0, 120) + "”").join("\n");
          if (r.total > (ac.last || []).length) actions = [[tr("Show all {n} messages", { n: r.total }), "chatmsgs"]]; }
        const amid = newId();
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: amid, role: "assistant", chatMsgs: ac.msgs, card: { tone: "emerald", title: tr("From your chats — {c}", { c: r.chat }), detail, actions } }] }));
        // AS-2: "Decided:" on top, from the phone's AI reading these same messages (when it is on)
        if (r.kind === "topic" && api.decideLine) api.decideLine(ac.msgs, r.chat, r.topic).then((line) => { if (line) patchMsg(cid, amid, { card: { tone: "emerald", title: tr("From your chats — {c}", { c: r.chat }), detail: tr("Decided:") + " " + line + "\n\n" + detail, actions } }); }).catch(() => {});
        setText(""); return; } }
    if (route && cx && cx.answer && (cx.people.length || cx.goals.length) && (!only || only === "money-ask")) { cxCard(); return; }
    // (v10.9.13 D3A: a money question that names a thing or a person is the shared reader's — lifeask.chatAsk, below — so it answers
    // about THAT thing, or says plainly there is nothing with the two buttons; this whole-month table was answering it with a category)
    const namedMoney = route && !img && (() => { try { const a = chatAsk(typed, lifeStores()); return !!(a && (a.nothing || a.kind === "paid-for")); } catch (e) { return false; } })();
    if (route && !img && !namedMoney && (myMoneyIntent(typed) || only === "money-ask") && ok("money-ask")) {
      const m = answerMyMoney(typed, loadLedger(), { ar: /[\u0600-\u06FF]/.test(typed) });
      const cid = ensureChat(typed);
      patchChat(cid, (ch) => ({ ...ch, updated: Date.now(), messages: [...ch.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", text: m.text, calc: true, askText: typed }] }));
      setText("");
      return;
    }

    // v6.27 Read it to me: a photo with «read it to me / what does it say / اقرأ / إيه المكتوب» → read aloud, explained, acted on
    if (route && img && /^(?:please\s+)?(?:read (?:it|this|that)(?: (?:to|for) me)?|what does (?:it|this) say|اقر[أا](?:ها|ه|لي|هالي)?|إقرأ|ممكن تقر[أا]|ايه المكتوب|إيه المكتوب|ماذا (?:يقول|مكتوب)|lis(?:ez)?[- ]moi|léeme|lies (?:es|das) vor)(?![\p{L}])/iu.test(typed.trim())) {
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said, image: img.url },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: "Read it to me", detail: "I read the paper aloud, say what it is and what to do — and add its date or medicine where it belongs.",
          actions: [["Read it to me", "read"], ["Just answer", "answer"]] }, readIn: { image: img.url }, askText: typed }] }));
      setText(""); setPhotos([]);
      return;
    }

    // v6.27 Homework Coach: a photo of homework («solve this», «help with my homework», «حل», «اشرح») or «teach me 2x + 3 = 11»
    const hw = /\b(homework|worksheet|solve (this|these|it)|help me (solve|with)|teach me|explain (this|how to solve)|step by step)\b|واجب|الواجب|حل (ده|دي|المسأله|المسألة|التمرين)|اشرحلي|اشرح لي|علمني|ساعدني في حل/i;
    if (false && route && ((img && hw.test(typed)) || (!img && /^(teach me|explain how to solve|help me solve|علمني|اشرحلي|ساعدني في حل)\b/i.test(typed.trim())))) /* v9.1: Homework Coach archived — Chat answers homework itself */ {
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said, ...(img ? { image: img.url } : {}) },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: "Homework — the Coach teaches it step by step", detail: "Pictures, a voice, and you try each answer. Maths is checked by code.",
          actions: [["Teach me", "coach"], ["Just answer", "answer"]] }, coachIn: img ? { image: img.url } : { text: typed.replace(/^(teach me|explain how to solve|help me solve|علمني|اشرحلي|ساعدني في حل)\s*/i, "") }, askText: typed }] }));
      setText(""); setPhotos([]);
      return;
    }

    // v6.27 What you're owed: «my flight from Frankfurt to New York was 5 hours late» → what the airline owes, by code
    const ow = route && !img ? flightFromText(typed, airportOf) : null;
    if (ow) {
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: "A delayed or cancelled flight — the airline may owe you money", detail: [ow.from, ow.to].filter(Boolean).join(" → ") + (ow.arrivalDelayH ? " · " + ow.arrivalDelayH + " h" : ""),
          actions: [["See what I'm owed", "owed"], ["Just answer", "answer"]] }, owedFlight: ow, askText: typed }] }));
      setText("");
      return;
    }

    // v6.27 "Do it for me": «book me the cheapest flight to Dubai on Thursday» — read by code into a plan; missing details
    // are asked; the app / site opens filled in (or inside Attune with Best offer / Fill my details); it never pays
    // v6.28 Ask your life: «who owes me money?», «is mum's HbA1c better?» — answered by code from your own data, with its source
    if (route && cx && cx.answer && (!only || only === "money-ask")) { cxCard(); return; }   // a topic ("the wedding so far") after Money's own reader
    let mine = route && !img && (!only || only === "money-ask" || only === "life") ? chatAsk(typed, lifeStores(), { prev: [...((chat && chat.messages) || [])].reverse().find((m) => m.role === "user" && m.text && m.text !== said)?.text || "" }) : null;   // (v10.9.9: a follow-up takes its thing from the question before)
    // v8.7 (Ali: "tell me about my barber" took 15 s and came from a knowledge pack): your own people and things, from what
    // you told Attune — at once, by code (personal.js)
    if (!mine && route && !img && !only) { try { const pm = mindAnswer(typed, lifeStores()); if (pm) mine = { ...pm, rows: [] }; } catch (e) {} }
    if (mine) {
      const ar = /[\u0600-\u06ff]/.test(typed) || getLang() === "ar";
      const TOOL = { recall: "Open Recall", money: "Open Money", life: "Open People & plans", care: "Open Family health", fit: "Open Fit & Food", radar: "Open Deadline Radar", reminders: "Open Reminders", memory: "Open Mind" };
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald", refs: mine.refs || null, title: "From your own data — worked out on this phone", detail: LA_say(mine, ar).replace(/\*\*/g, "") + ((mine.rows || []).length ? "\n" + mine.rows.slice(0, 8).map(([a, b]) => "• " + a + " — " + b).join("\n") : ""),
          actions: [...(mine.actions || []), ...(mine.open && TOOL[mine.open] ? [[TOOL[mine.open], "open:" + mine.open]] : []), ["Just answer", "answer"]] } }] }));   // (v10.9.13 D3A: "nothing about X" → Add a payment · Search Mind)
      setText("");
      return;
    }

    const ag = route && !img && ok("agent") ? agentCard(typed, { now: Date.now(), order: dateOrder(), inApp: !!(NATIVE && NATIVE.agentOpen) }) : null;
    if (ag) {
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: ag.card, agentPlan: ag.plan, askText: typed }] }));
      setText("");
      return;
    }

    // v6.27: «my Netflix trial ends on 20 November» — a deadline: watched by the Deadline Radar (a reminder before it)
    const dl = route && !img && ok("deadline") ? chatDeadlineIntent(typed, { now: Date.now(), home: homeCurrency(), order: dateOrder() }) : null;
    if (dl) {
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: "A deadline — the Radar reminds you before it", detail: (dl.title ? dl.title + " · " : "") + dl.date,
          actions: [["Watch it", "radar"], ["Just answer", "answer"]] }, radarText: typed }] }));
      setText("");
      return;
    }

    // REPAIR P3 (the sentence bank: "lunch with Ahmed 450, he owes me half" showed a 450-debt card): a shared spending is done by the
    // same doer as Home's box — the whole amount in Money, the share owed in People & plans (with Undo)
    if (route && !img && ok("life") && api.doIt && splitOf(typed)) {
      const r = api.doIt(typed);
      if (r && r.lines && r.lines.length) { const cid = ensureChat(typed);
        patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said },
          { id: newId(), role: "assistant", card: { tone: "emerald", title: "Done", detail: r.lines.map((x) => x.text).join("\n"), actions: [] } }] }));
        setText(""); return; }
    }
    // v6.27: «Ahmed owes me 12,000, 1,000 a month for a year» — a commitment: saved in People & plans (checkboxes, Money)
    const lifeC = route && !img && ok("life") ? chatLifeIntent(typed) : null;
    if (lifeC) {
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: "A commitment — save it in People & plans", detail: (() => {
          // v9.4 (Ali: "the chat is too stupid" — it saved 20,000 for 19,500 and only showed his own sentence): the card says what will
          // be saved — who, how much, how many payments, the total, the last one — and an amount said that isn't in it
          try { const sc = scheduleOf(lifeC).map((x) => x.amount), miss = missingAmounts(typed, { ...lifeC, alt: undefined, sched: sc });
            return lifeHeading(lifeC) + "\n" + lifeDescribe(lifeC) + (lifeC.start ? " · " + tr("from {d}", { d: lifeC.start }) : sc.length && lifeC.count > 0 ? " · " + tr("first payment {d}", { d: scheduleOf(lifeC)[0].date }) : "")
              + (miss.length ? "\n⚠ " + tr("You said {n} — it isn't in this plan. Check the numbers before you save, or write it again.", { n: miss.map((v) => v.toLocaleString("en-US")).join(", ") }) : ""); } catch (e) { return typed; } })(),
          actions: [["Save it", "life"], ["Just answer", "answer"]] }, lifeText: typed }] }));
      setText("");
      return;
    }

    // v6.41 (D5): "metro from Maadi to Attaba" / «مترو من المعادي للعتبة» — Cairo Metro by code, offline, at once
    const metroQ = route && !img ? metroAsk(typed) : null;
    if (metroQ) {
      const ar = /[\u0600-\u06ff]/.test(typed), rr = metroRoute(metroQ.from, metroQ.to);
      const cid = ensureChat(typed);
      const body = metroText(rr, ar) + "\n\n" + (ar ? "_مواعيد وأسعار المترو بتتغير — آخر تحديث للأسعار " + METRO_FARES.asOf + "._" : "_Metro times and fares change — fares as of " + METRO_FARES.asOf + "._");
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: newId(), role: "user", text: said }, { id: newId(), role: "assistant", text: body, source: "code" }] }));
      setText("");
      return;
    }

    // v6.27: "فين أقرب صيدلية؟" — a map question: Maps searches it (code; offline with a downloaded country), one tap away
    const mapQ = route && !img ? chatMapIntent(typed) : null;
    if (mapQ) {
      const cid = ensureChat(typed);
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: newId(), role: "assistant", card: { tone: "emerald", title: "A place — Maps finds it", detail: mapQ,
          actions: [["Show on the map", "map"], ["Just answer", "answer"]] }, mapQuery: mapQ }] }));
      setText("");
      return;
    }

    // v9.1: "Draw a crane at sunset" no longer opens Studio (archived) — it goes to the model like any other request

    // Something to set on the phone: a reminder, alarm, timer, calendar event,
    // WhatsApp message or call. Read into a card; nothing happens until confirmed.
    if (route && !img && (only === "action" || (ok("action") && api.looksLikeAction && api.looksLikeAction(typed)))) {
      const cid = ensureChat(typed);
      const mid = newId();
      patchChat(cid, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages,
        { id: newId(), role: "user", text: said },
        { id: mid, role: "assistant", actionCard: true, status: "reading", askText: typed }] }));
      setText("");
      const r = await api.readAction(typed);
      patchMsg(cid, mid, { status: "ready", action: r.action, via: r.via });
      return;
    }

    // 2. The model, with the whole conversation.
    // persona 2 (Ali: P2-C): no AI yet → the question waits and is answered by itself once the AI is ready (no second Send)
    // (v10.9.9 A3: the question was taken out of the box to show it at once — with no model it goes back into the box, as before)
    if (!api.canUseAI()) { if (typed && !img && !fileAtt) waitingRef.current = { raw: typed, o: { ...o } }; setPendingQ(null); if (said && !o.queuedDuring) setText(said); return; }
    const cid = ensureChat(typed || "Photo");
    const history = o.history || (chat ? chat.messages : []);
    // A follow-up about a photo sent a moment ago ("what year is it?") gets
    // that photo again — otherwise the model answers without seeing it.
    let carried = null;
    if (!img && typed) {
      const recent = history.slice(-4).filter((m) => m.role === "user");
      const withPic = recent.reverse().find((m) => m.image);
      if (withPic && /^data:/.test(withPic.image)) carried = { url: withPic.image, media: (withPic.image.match(/^data:([^;]+)/) || [])[1] || "image/jpeg", data: withPic.image.split(",")[1] };
    }
    // several photos → one numbered picture for the model (each engine takes one picture per message)
    if (photoList.length > 1) { try { const url = await MD.collage(photoList.map((p) => p.url)); img = { data: url.split(",")[1], media: "image/jpeg", url, n: photoList.length }; } catch (e) {} }
    const userMsg = o.reuseUser || { id: newId(), role: "user", text: said || (fileAtt ? tr(fileList.length > 1 ? "What's in these files? Summarise what matters in each." : "What's in this file? Summarise what matters.") : ""), image: img ? img.url : null, ...(photoList.length > 1 ? { images: photoList.map((p) => p.url) } : {}), file: fileAtt ? fileList.map((f) => f.name).join(", ") : null };
    const aiId = newId();
    const run = ++runRef.current;
    const t0 = Date.now();
    // v5.23: a strong model thinks first on hard questions by itself (reasoning, maths, code)
    let pw0 = api.power ? api.power() : null;
    const task = taskOf(typed, { photo: !!img, file: !!fileAtt });   // v6.12: Auto — what kind of question (router.js)
    const autoThink = () => (pw0 && typed && ((pw0.thinkHard && (looksLikeReasoning(typed) || looksLikeMathProblem(typed))) || ((pw0.level || 3) >= 3 && wantsThink(typed, task))) ? "force" : api.deepThink());
    const deepNow = deep; if (deepNow) setDeep(false);
    let useThink = think || deepNow ? "force" : autoThink();
    let deepBack = null;   // the model to go back to after a Deep answer
    setChats((list) => {
      const exists = list.some((c) => c.id === cid);
      const sp = spaceRef.current.ids || {};
      const base = exists ? list : [{ id: cid, title: titleFrom(typed || "Photo"), created: Date.now(), updated: Date.now(), messages: [], assistantId: sp.assistantId || undefined, projectId: sp.projectId || undefined }, ...list];
      return base.map((c) => (c.id === cid ? { ...c, updated: Date.now(),
        messages: [...history, userMsg, { id: aiId, role: "assistant", text: "", thinking: "", streaming: true, phase: api.webOn ? "Searching the web…" : "Reading…" }] } : c));
    });
    setText(""); setPhotos([]); setFiles([]); setBusy(true); stickRef.current = true;

    let raf = 0, pend = null;
    const flush = () => { raf = 0; if (!pend || runRef.current !== run) return; const p = pend; pend = null;
      patchMsg(cid, aiId, { text: p.text, thinking: p.thinking, phase: p.text ? "" : p.thinking ? "Thinking…" : "Reading…" }); };
    // v5.16: the screen is updated about 10× a second while words stream in,
    // not on every frame — the same text on screen, a fraction of the work
    // (a phone that stays cool and a page that doesn't stutter).
    let lastFlush = 0;
    const onToken = (tx, th) => { pend = { text: tx, thinking: th };
      if (!raf) { const wait = Math.max(0, 90 - (Date.now() - lastFlush)); raf = setTimeout(() => { lastFlush = Date.now(); flush(); }, wait); } };
    const onStatus = (s) => { if (runRef.current === run) patchMsg(cid, aiId, { phase: s }); };

    try {
      let content = typed || (fileAtt ? userMsg.text : "What is in this photo? Read it and tell me what matters.");
      // v6.10: the person's own Skills — "/quote 50 t crane…" or a question that fits a skill's description
      const uSk = typed && api.userSkills ? api.userSkills(typed) : null;
      if (uSk && uSk.stripped != null) content = uSk.stripped || content;
      let sources = null, via = null, research = null, webCtx = null, webEmpty = false, tplUsed = "", speedCap = null, speedBrief = ""; const extra0 = {};
      const pic = img || carried;
      // v8.7 (Ali: "Liverpool 1-1 Chelsea" was in his notifications and the chat answered "Passage 1 mentions …"): a live score is
      // read first from the notifications the phone kept (Recall), by code — no web, no model; "latest" still searches (livefacts.js)
      if (typed && !img && !fileAtt && isScoreQuestion(typed) && !/\b(latest|update|check the web)\b|آخر نتيجة|اخر نتيجة|دور على النت/i.test(typed) && NATIVE && NATIVE.recallNotes) {
        let ln = null; try { ln = liveFromNotes(JSON.parse(recallRaw(NATIVE) || "[]"), typed); } catch (e) { ln = null; }
        if (ln) {
          const txt = /[\u0600-\u06FF]/.test(typed) ? ln.ar : tr(ln.en);
          patchMsg(cid, aiId, { text: txt, streaming: false, phase: "", secs: 0, fromNotification: ln.src });
          api.remember({ kind: "chat", title: typed.slice(0, 70), text: typed, output: txt, tags: ["chat"] });
          return;
        }
      }
      // v6.12: Auto — the best installed model for this kind of question (a quick one keeps the loaded model)
      // v6.32 Deep answer: the strongest model this phone can run at all (also a slow, from-storage one), thinking first;
      // the model that was loaded comes back after the answer
      if (deepNow && api.modelsForRoute && api.switchModel) {
        try {
          const r = api.modelsForRoute(), dm = deepModel(r.installed, { ...r, photo: !!pic });
          extra0.deep = dm.label || (api.power && api.power().label) || "";
          onStatus(deepLine(extra0.deep, dm.slow, /[\u0600-\u06FF]/.test(typed)));
          if (dm.switch && dm.id && await api.switchModel(dm.id)) { deepBack = r.active; extra0.switched = dm.label; pw0 = api.power ? api.power() : pw0; }
          if (runRef.current !== run) return;
        } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
      } else if (deepNow) extra0.deep = (api.power && api.power().label) || "";
      else if (api.autoModel && api.autoModel() && api.switchModel) {
        try {
          const r = api.modelsForRoute(), pk = pickModel(task, r.installed, r);
          if (pk.switch && pk.id) {
            const tier = (r.installed.find((m) => m.id === pk.id) || {}).tier || {};
            onStatus(switchLine(tier.label || pk.id, pk.why, /[\u0600-\u06FF]/.test(typed)));
            if (await api.switchModel(pk.id)) { extra0.switched = tier.label || pk.id; pw0 = api.power ? api.power() : pw0; if (!think) useThink = autoThink(); }
            if (runRef.current !== run) return;
          }
        } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
      }
      let autoWeb = !api.webOn && !o.web && api.webAuto && typed && !img && !fileAtt && (wantsWeb(typed, task) || only === "research");
      // v6.20 (Ali: "huge databases … so the app doesn't do a lot of internet searching"): the packs first (≈ 0.2 s) — when
      // they clearly cover a question that doesn't need today's facts, it is answered offline and the web is skipped
      if (autoWeb && !needsToday(typed) && api.knowledge && api.knowledge.on() && api.knowledge.packs && api.knowledge.packs()) {
        try { const kh = keepCovering(await api.knowledge.find(typed), typed); if (packsCover(kh, typed)) { autoWeb = false; extra0.packsFirst = true; } } catch (e) {}
        if (runRef.current !== run) return;
      }
      if ((api.webOn || o.web || autoWeb) && typed) {
        // With a photo, LOOK first: search for what is in the picture, not
        // for the words "what is this car".
        let query = typed, asked = typed;
        // A short follow-up ("What model", "how much?", "and in 2024?") means
        // nothing on its own — the search engine got the literal words "What
        // model" and returned dictionary pages. It is first rewritten into a
        // full search from the conversation (and the photo it is about). (v5.14)
        const prev = pairsOf(history).slice(-4);
        if (!img && prev.length && looksLikeFollowUp(typed)) {
          onStatus("Understanding the question…");
          try {
            const ctx = prev.map((m) => (m.role === "user" ? "User: " : "Assistant: ") + String(m.content || "").slice(0, 400)).join("\n");
            const rw = await api.run([{ role: "user", content: "Conversation so far:\n" + ctx + "\n\nNew message: " + typed +
              "\n\nRewrite the new message as ONE complete web search query that makes sense on its own: replace \"it/this/that/the model\" with the actual thing being discussed" +
              (carried ? " (look at the photo: name the brand, model and type you can see or recognise)" : "") +
              ". Keep the user's language. Reply with the query only, no quotes." }], carried, { think: false, maxTokens: 50, temperature: 0.1 });
            if (runRef.current !== run) return;
            const q2 = String(rw || "").split("\n")[0].replace(/^["'“]|["'”]$/g, "").replace(/^(query|search)\s*:\s*/i, "").trim().slice(0, 160);
            if (q2 && q2.length > typed.length) { query = q2; asked = q2 + " — (" + typed + ")"; }
          } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
        }
        if (img) {
          onStatus("Looking at the photo…");
          try {
            const seen = await api.run([{ role: "user", content: "Look at the photo. In one short line, name exactly what it shows — for a product give brand and model if you can read or recognise them (badges, logos, text). No other words." }], img, { think: false, maxTokens: 60, temperature: 0.2 });
            if (runRef.current !== run) return;
            const named = String(seen || "").replace(/\s+/g, " ").trim().slice(0, 140);
            if (named) query = named + " " + typed;
          } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
        }
        onStatus("Searching the web…");
        const question = asked + (query !== asked ? " " + query : "");
        const photoNote = img || carried ? "\n\n(A photo is attached: first say what it shows, then use the passages. If the passages don't cover it, answer from the photo and say so.)" : "";
        // v5.20 — DEEP RESEARCH: the pages are read ONE AT A TIME, each into
        // checked notes; what's missing is searched once more; the answer is
        // written from all the notes (research.js).
        const pwR = api.power ? api.power() : { pages: 8, round2: 3, queries: 1, readPages: 8, rounds: 1, researchSecs: 170 };
        // v5.23 — closer to Gemini: PLAN several searches (one per angle), read the best
        // pages across all of them, fill the gaps in extra rounds, cross-check the figures.
        // Stronger models plan more searches, read more pages and get more time (power.js).
        const deep = pagesFor(typed) === 8;   // what the user typed ("all-terrain" or a rewritten follow-up doesn't count)
        let readCap = deep ? (pwR.readPages || pwR.pages || 8) : Math.min(pwR.readPages || 5, 5);
        // a quick question ("what is this car") stays one fast search; detail-hungry ones are planned
        const nQ = api.webPages && deep ? Math.max(3, pwR.queries || 1) : 1;   // v5.30: parallel searches cost no model time — at least 3 for detailed questions
        // v5.30 — FAST by default (Gemini-like: searches at the same time, code picks the
        // passages, ONE model pass); page-by-page DEEP research when asked for, or on
        // Expert / Master models for detail-hungry questions (research.js)
        const deepMode = !!api.webPages && (wantsDeep(typed) || only === "research" || ((pwR.level || 3) >= 4 && deep && (!api.pro || api.pro())));
        let queries = [query];
        // v8.7 (Ali: "it was in the notification and even if not, it's easy to find on the internet"): a match's score is
        // searched the way the score sites write it ("Liverpool vs Chelsea score") before the question's own words
        if (nQ > 1) {
          if (deepMode) {
            onStatus(tr("Planning the research…"));
            try { queries = parsePlan(await api.run(planMessages(question, nQ), null, { think: false, maxTokens: 160, temperature: 0.3 }), query, nQ); }
            catch (e) { if (String(e && e.message) === "Stopped") throw e; }
            if (runRef.current !== run) return;
          } else queries = expandQueries(query, nQ);
        }
        const sq = scoreQueries(typed); if (sq.length) queries = [...new Set([...sq, query])];
        // v6.12: a detail question about a car, a crane, a phone, a place, a company → the searches that fill every section, and
        // the answer's shape (research.js answerTemplate) — what makes Gemini's answers complete
        const kindT = topicKind(question), shaped = api.webPages && wantsShape(typed, kindT);
        // v8.5 (Ali: "from reputable sites that hold the whole information — quality, not quantity"): the trusted spec / price /
        // review sites are asked first ("site:auto-data.net Lynk & Co 900"), then only one or two general searches (trusted.js)
        const trustedKind = shaped && TRUSTED[kindT] ? kindT : null;
        if (shaped) { const cmpQ = compareSearches(question, kindT);
          const cmpP = cmpQ.length ? compareParts(question) : null;
          const tq = !trustedKind ? [] : cmpP ? cmpP.flatMap((x) => trustedQueries(subjectOf(x), kindT, { n: 1 })) : trustedQueries(subjectOf(query), kindT);
          queries = [...new Set([queries[0], ...tq, ...queries.slice(1), ...(cmpQ.length ? cmpQ : topicSearches(query, kindT, kindT === "vehicle" ? 6 : 4))])].slice(0, cmpQ.length ? 8 : tq.length ? 8 : kindT === "vehicle" ? 7 : 5); readCap = Math.max(readCap, pwR.readPages || pwR.pages || 8, cmpQ.length || kindT === "vehicle" ? 10 : 0); }
        // v8.5: the top YouTube reviews, their transcripts read like pages — fetched while the web is searched
        const vidP = trustedKind && api.webVideos && !compareParts(question) ? api.webVideos(subjectOf(query) + " review", 2).catch(() => []) : Promise.resolve([]);
        // v6.16 (Ali): a car → the official test figures from the Cars pack and today's exchange rates, fetched while the web is searched
        const carP = kindT === "vehicle" ? Promise.all([
          api.carSpecs ? api.carSpecs(question).catch(() => []) : Promise.resolve([]),
          api.fxRates ? api.fxRates().catch(() => null) : Promise.resolve(null),
        ]).then(([specs, fx]) => makerNote(question) + officialSpecsNote(specs) + (fx ? fxNote(fx, question) : "")).catch(() => makerNote(question)) : Promise.resolve("");
        // v6.20 (Ali: "Reading 10 pages… 5 min 19 s — when will it end"): sized to this phone's measured speed — read in ≈35 s,
        // written in ≈70 s (twice that when the person asked for detail); "More detail" gets the long version
        const tb = timeBudget(api.speed && api.speed(), deep || wantsDeep(typed) || /more detail|in detail|full (answer|version|report)|بتفصيل|تفاصيل|بالتفصيل/i.test(typed) ? { readSecs: 70, writeSecs: 180 } : undefined);
        if (tb) speedCap = tb.answerTokens;
        if (tb && tb.answerTokens < 1200) speedBrief = `\n\n(This phone writes slowly: answer in at most about ${Math.round(tb.answerTokens * 0.6)} words — the key facts and figures first, no long sections. The person can tap "More detail" for the full version.)`;
        const carTokens0 = (n) => kindT === "vehicle" && shaped ? Math.max(n, Math.min(6144, Math.floor(((api.contextTokens && api.contextTokens()) || 8192) * 0.4))) : n;
        const carTokens = (n) => (tb ? Math.min(carTokens0(n), tb.answerTokens) : carTokens0(n));
        // v6.21: the pages are NOT cut on a slow phone — reading them costs no model time; only the passages the model reads are
        const per = Math.min(8, Math.ceil(readCap / queries.length) + 2);
        onStatus(queries.length > 1 ? tr("Searching {n} ways at once…", { n: queries.length }) : tr("Searching the web…"));
        const found = await Promise.all(queries.map((q, i) =>
          (api.webPages ? api.webPages(q, queries.length > 1 ? per : Math.min(pwR.pages, pagesFor(question))) : (i === 0 ? api.webLookup(q, question) : Promise.resolve({ hits: [] })))
            .catch((e) => { if (String(e && e.message) === "Stopped") throw e; return { hits: [] }; })));
        if (runRef.current !== run) return;
        // v6.34 (Ali: "Lynk & Co 900" → "no web page was found"): many searches at once can all come back empty when the search
        // engine refuses a burst — then one plain search, a moment later, before deciding the web has nothing
        if (api.webPages && found.every((r) => !(r && r.hits && r.hits.length))) {
          await new Promise((ok) => setTimeout(ok, 1200));
          if (runRef.current !== run) return;
          onStatus(tr("Searching the web…"));
          found[0] = await api.webPages(query, Math.min(8, readCap + 2)).catch((e) => { if (String(e && e.message) === "Stopped") throw e; return { hits: [] }; });
          if (runRef.current !== run) return;
        }
        const look = found[0] || { hits: [] };
        const lists = found.map((r) => (r && r.hits) || []);
        let toRead = api.webPages ? mergeHits(lists, readCap, question) : look.hits || [];
        // v6.12: every page found was about something else (a search engine answering the question's common
        // words with dictionary pages): search again with the bare subject and its facets before reading anything
        if (api.webPages && (toRead.offTopic || !toRead.length)) {
          onStatus(tr("Those results were off-topic — searching another way…"));
          const alt = [...new Set([topicOf(query), ...expandQueries(query, 3)].filter((x) => x && !queries.includes(x)))].slice(0, 3);
          const again = await Promise.all(alt.map((q) => api.webPages(q, Math.min(8, readCap + 2)).catch((e) => { if (String(e && e.message) === "Stopped") throw e; return { hits: [] }; })));
          if (runRef.current !== run) return;
          const t2 = mergeHits(again.map((r) => (r && r.hits) || []), readCap, question);
          if (t2.length && !t2.offTopic) { toRead = t2; queries.push(...alt); lists.push(...again.map((r) => (r && r.hits) || [])); }
          else if (toRead.offTopic) toRead = [];   // nothing about the subject: better no pages than pages about something else
        }
        // v8.5: the YouTube reviews join the reading list (waited for at most 4 s more)
        if (toRead.length && trustedKind) {
          const vids = videoPages(await Promise.race([vidP, new Promise((ok) => setTimeout(() => ok([]), 4000))]));
          if (runRef.current !== run) return;
          if (vids.length) { toRead = [...toRead, ...vids.slice(0, 2)]; queries.push("YouTube: " + subjectOf(query) + " review"); }
        }
        // v8.5: code builds the versions' spec table and the Egyptian prices from the trusted pages — the model then only talks
        const codeHas = trustedKind ? { specs: specCards(toRead).cards.length, price: egyptPrices(toRead).rows.length } : null;
        if (toRead.length && api.webPages && !deepMode) {
          // FAST: code ranks the passages of every page into the window, cross-checks the
          // figures across sites, and ONE model pass writes the answer
          onStatus(tr("Reading {n} pages…", { n: toRead.length }));
          const ctxF = (api.contextTokens && api.contextTokens()) || 8192;
          const ansF = carTokens((api.power && api.power().longTokens) || 2048);
          // v5.32: the passages fill at most a 12k window even on 16k phones — a small model copies
          // figures far more reliably from a shorter prompt (and it reads faster)
          const budgetF0 = quickBudget(typed, fitChars(Math.min(ctxF, 12288), ansF, 2600 + (shaped ? (compareParts(question) ? 600 : 350) : 0), toRead.map((h) => String(h.text || "").slice(0, 3000)).join(" ")), deep || shaped);   // the answer's shape takes ≈350 tokens of the window   // v6.8: a quick question reads less
          const budgetF = tb ? Math.min(budgetF0, Math.round(tb.promptTokens * 3.2)) : budgetF0;   // ≈ 3.2 characters a token
          const ranked = api.rankAll(question, toRead, { budget: budgetF, perSource: Math.max(1500, Math.floor(budgetF / Math.max(1, Math.min(toRead.length, 6)) * 1.4)) });
          const figs = confirmedFigures(ranked);
          sources = ranked; via = look.via;
          research = { pages: toRead.length, withFacts: ranked.length, searches: queries.length, confirmed: figs.list.length, fast: true,
            log: { queries: queries.slice(0, 10), read: toRead.slice(0, 12).map((h) => ({ title: String(h.title || "").slice(0, 90), url: h.url })) } };
          // v5.34: when code can build the facts sheet (exact figures, tables), the model writes
          // the answer and what it means — the figures come from the sheet, not re-typed by the model
          const sheet0 = factSheet(question, ranked, /[؀-ۿ]/.test(typed));
          const ask0 = sheet0.md ? SHEET_NOTE : deep ? FAST_REPORT_ADD : "";
          tplUsed = shaped && !speedBrief ? (codeHas && codeHas.specs && !compareParts(question) ? CARDS_NOTE : answerTemplate(question, kindT)) : "";   // a slow phone: the short version first, "More detail" for the rest
          const carNote = await carP;
          content = api.groundedPrompt(asked, ranked) + figs.block + carNote + ask0 + tplUsed + photoNote;
          webCtx = { query, asked, question, toRead, budget: budgetF, tail: figs.block + carNote + ask0 + photoNote, codeHas };
        } else if (toRead.length && api.webPages) {
          const notesSrc = [], tR = Date.now(), budget = (pwR.researchSecs || 170) * 1000; let read = 0;
          const seenUrls = new Set(lists.flat().map((h) => h.url));
          const readPages = async (hits, cap) => {
            const list = hits.slice(0, cap);
            for (let i = 0; i < list.length; i++) {
              if (Date.now() - tR > budget) break;
              const h = list[i];
              onStatus(tr("Reading page {i} of {n} — {t}", { i: i + 1, n: list.length, t: String(h.title || h.url).slice(0, 48) }));
              const pass = api.rankOne(question, h);
              if (!pass || pass.length < 60) continue;
              // v8.7 (Ali: "search with agents, and the AI does the work at the end"): the code reads each page and keeps the passages
              // that answer the question, word for word — the AI writes ONCE, at the end, from them. Before, the phone's AI wrote notes
              // for every page (up to 700 words each ≈ 2 minutes a page at phone speed, and notes can be wrong); reading is ~10×
              // faster than writing. Expert review keeps the page-by-page notes.
              if (!pwR.expert) { read++; notesSrc.push({ title: h.title, url: h.url, text: pass.slice(0, 2400), source: h.source, exact: true }); continue; }
              let notes = "";
              try { notes = await api.run(notesMessages(question, { ...h, text: pass }), null, { think: false, maxTokens: 1000, temperature: 0.1, copy: true }); }
              catch (e) { if (String(e && e.message) === "Stopped") throw e; continue; }
              if (runRef.current !== run) return false;
              read++;
              const ck = checkNotes(notes, h.text);
              if (ck.kept) notesSrc.push({ title: h.title, url: h.url, text: ck.text, source: h.source });
            }
            return true;
          };
          if ((await readPages(toRead, readCap)) === false) return;
          // gap-filling rounds: "what is still missing?" → search just for that → read it
          const rounds = pwR.rounds == null ? 1 : pwR.rounds;
          for (let r = 0; r < rounds && notesSrc.length && Date.now() - tR < budget - 20000; r++) {
            try {
              onStatus(tr("Checking what is still missing…"));
              const q2 = cleanQuery(await api.run(missingMessages(question, notesSrc.map((n) => n.text).join("\n")), null, { think: false, maxTokens: 40, temperature: 0.1 }));
              if (runRef.current !== run) return;
              if (!q2 || queries.includes(q2)) break;
              queries.push(q2);
              onStatus(tr("Searching again for: {q}", { q: q2 }));
              const more = await api.webPages(q2, Math.max(4, pwR.round2 || 3));
              if (runRef.current !== run) return;
              const fresh = mergeHits([((more && more.hits) || []).filter((h) => !seenUrls.has(h.url))], pwR.round2 || 3, question);
              fresh.forEach((h) => seenUrls.add(h.url));
              if ((await readPages(fresh, pwR.round2 || 3)) === false) return;
            } catch (e) { if (String(e && e.message) === "Stopped") throw e; break; }
          }
          if (notesSrc.length) {
            // v5.28: all the notes must fit the model's window together with the answer
            const ansR = carTokens((api.power && api.power().longTokens) || 2048);
            const cc0 = crossCheck(notesSrc);
            const cc = { ...cc0, notes: fitNotes(cc0.notes, fitChars((api.contextTokens && api.contextTokens()) || 8192, ansR, 2400, cc0.notes.map((n) => n.text).join("\n"))) };
            sources = cc.notes; via = look.via; research = { pages: read, withFacts: notesSrc.length, searches: queries.length, confirmed: cc.confirmed,
              log: { queries: queries.slice(0, 8), read: notesSrc.slice(0, 12).map((h) => ({ title: String(h.title || "").slice(0, 90), url: h.url })) } };
            onStatus(tr("Writing the full answer from {n} pages…", { n: notesSrc.length }));
            content = api.groundedPrompt(asked, cc.notes) + (await carP) + (queries.length > 1 || cc.confirmed ? REPORT_ADD : FINAL_ADD) + (shaped ? answerTemplate(question, kindT) : "") + photoNote;
          } else {
            const ranked = api.rankAll(question, toRead);
            sources = ranked; via = look.via;
            content = api.groundedPrompt(asked, ranked) + photoNote;
          }
        } else if (!api.webPages && look.hits && look.hits.length) {
          sources = look.hits; via = look.via;
          onStatus("Reading " + look.hits.length + " sources…");
          content = api.groundedPrompt(asked, look.hits) + photoNote;
        } else if (api.webPages) {
          // v6.12: the web gave nothing about the subject — answer from what the model knows, and say so plainly
          webEmpty = true;
          content = content + "\n\n(A web search was made, but it found no page about this. Answer from your own knowledge, say in one short line at the start that the web search found nothing about it, and mark anything that may have changed recently as possibly out of date. Never say that a product, model, car, phone or person does not exist just because you don't know it — it may be newer than what you know: say you have no reliable information about it yet. Never give the figures of a different model in its place.)" + photoNote;
        }
      } else if (typed && !fileAtt && (api.isPersonal(typed) || api.memStrong)) {
        // v9.9.2 S1: your own Shelf / Mind notes first — for "my…" questions as before, and for any question a note clearly fits;
        // the answer then says where it came from ("From your Shelf: Crane notes")
        let found = api.isPersonal(typed) ? api.memSearch(typed) : api.memStrong(typed);
        // v9.9.8 M2 the relay: the small meaning model adds your records that mean the same with other words (strict)
        if (found.length < 3 && api.memMeaning && api.isPersonal(typed)) { try { onStatus(tr("Looking in your notes…")); found = mergeFound(found, await api.memMeaning(typed), 3); } catch (e) {} }
        if (found.length) { content = api.withRecords(typed, found); extra0.fromMine = found.slice(0, 3).map((f) => ({ id: f.rec.id, title: String(f.rec.title || "").slice(0, 70), where: f.rec.meta && f.rec.meta.book ? "Shelf" : "Mind" })); }
      }
      // v9.8 (Ali: "Attune must recall all notifications — and understand them"): what the phone's notifications say about the
      // question (understood: a delivery, money out, a missed call…) goes with it, so "when does my package come?" is answered
      if (typed && !sources && !fileAtt && api.knownFor) { try { const k = api.knownFor(typed); if (k.length) content = content + "\n\n(What Attune already knows from this phone — use it only if it answers the question, and say it came from the phone's notifications:\n- " + k.join("\n- ") + ")"; } catch (e) {} }
      let answer, extra = {};
      if (research) extra.research = research;
      if (webEmpty) extra.webEmpty = true;
      Object.assign(extra, extra0);
      if (sources && webCtx && webCtx.toRead) {   // v6.12: up to 4 pictures from the pages read (one per site)
        const seenImg = new Set(), seenSite = new Set();
        const imgs = [];
        for (const h of webCtx.toRead) { const im = String(h.image || ""); let site = ""; try { site = new URL(h.url).hostname; } catch (e) {} if (!/^data:image\//.test(im) || seenImg.has(im) || seenSite.has(site)) continue; seenImg.add(im); seenSite.add(site); imgs.push({ image: im, url: h.url }); if (imgs.length >= 4) break; }
        if (imgs.length >= 2 && !/\b(code|function|script|formula|calculate)\b/i.test(typed)) extra.webImages = imgs;
      }
      const q = typed || userMsg.text;
      // v6.12: documents (one or several) are read into pages here; the text goes the usual way below (whole, or read in parts)
      const docList = fileAtt ? (fileAtt.many || [fileAtt]) : [];
      if (docList.length && (docList.length > 1 || (MD.isDoc(fileAtt.name) && fileAtt.text == null))) {
        const sheets = docList.filter((f) => MD.isSheet(f.name) && !/\.(csv|tsv)$/i.test(f.name));
        if (sheets.length && docList.length === 1) { /* a lone spreadsheet: the program path below */ }
        else {
          onStatus(tr("Reading {n} file(s)…", { n: docList.length }));
          const docs = [], skipped = [];
          for (const f of docList) {
            if (MD.isSheet(f.name) && !/\.(csv|tsv)$/i.test(f.name)) { skipped.push(f.name); continue; }
            try { docs.push({ name: f.name, pages: await MD.readPages(f, { pdfText: api.pdfText, C: CV }) }); }
            catch (e) { skipped.push(f.name); }
            if (runRef.current !== run) return;
          }
          if (skipped.length) extra.fileNote = tr("Not read here: {f} (attach a spreadsheet on its own to calculate on it)", { f: skipped.join(", ") });
          const ctxChars = Math.floor(fitChars((api.contextTokens && api.contextTokens()) || 8192, 900, 600, "") * 0.8);
          const cx = MD.docsContext(docs, q, Math.max(3000, ctxChars));
          fileAtt = { name: docs.map((d) => d.name).join(", ") || fileAtt.name, text: cx.text, size: cx.text.length };
          if (!docs.length) answer = tr("I couldn't read these files on the phone.");
        }
      }
      // A spreadsheet/CSV: answered by a program the phone runs on the file.
      // A text document: its text goes to the model with the question.
      if (fileAtt && api.analyzeFile && !/\.(txt|md|json)$/i.test(fileAtt.name)) {
        try {
          const r = await api.analyzeFile(q, fileAtt, { onStep: (s) => onStatus(s), onToken: (tx) => onToken(tx, "") });
          if (runRef.current !== run) return;
          if (r && r.ok) { answer = r.text; extra.computed = { code: r.code, output: r.output, file: fileAtt.name }; }
          else if (r && r.why) {
            extra.fileNote = r.why;
            // v5.13: never hand the question to the model without the file —
            // it then said "I do not have access to any records". What the
            // phone could see of the file goes with it instead, clearly marked.
            if (r.profile) content = `The user attached "${fileAtt.name}". Computing on it failed (${r.why}). This is what the file looks like (only the first rows):\n<<<\n${String(r.profile).slice(0, 3500)}\n>>>\nAnswer from this if you can; if the question needs every row (a total, an average), say plainly that the full calculation failed and what the user can try (for example saving the file as .xlsx).\n\n${q}`;
            else answer = tr("I couldn't open {f} on the phone: {why}\n\nTry saving it as .xlsx or .csv and attach it again.", { f: fileAtt.name, why: String(r.why).replace(/^Could not open the file:\s*/, "") });
          }
        } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
      }
      // v5.27 — NOTHING GOES UNANSWERED: a message or file too big for the model's window is
      // read in parts into notes (for the user's request), then answered from the notes.
      // It takes longer on a small model, but it always gets an answer. (longread.js)
      const ctxN = (api.contextTokens && api.contextTokens()) || 8192;
      const ansTok = (api.power && api.power().longTokens) || 2048;
      let longMsg = false;
      const readInParts = async (body, request, fileName) => {
        const size = Math.max(1500, Math.floor(fitChars(ctxN, 900, 600, body) * 0.85));
        let parts = splitParts(body, size), notes = [];
        for (let round = 0; round < 4; round++) {
          notes = [];
          for (let i = 0; i < parts.length; i++) {
            onStatus(tr("Long message — reading it in parts ({i} of {n})…", { i: i + 1, n: parts.length }));
            const nt = await api.run(partNotesMessages(request, parts[i], i + 1, parts.length), null, { think: false, maxTokens: 900, temperature: 0.1, copy: true });
            if (runRef.current !== run) return null;
            const t = String(nt || "").trim();
            if (t && !/^none\.?$/i.test(t)) notes.push("— Part " + (i + 1) + " —\n" + t);
          }
          const joined = notes.join("\n\n");
          if (!tooLong(joined, ctxN, ansTok)) return fromNotes(request, joined || "(nothing relevant was found)", parts.length, fileName);
          parts = splitParts(joined, size);            // the notes are still too big: read THEM in parts
        }
        return fromNotes(request, notes.join("\n\n").slice(0, fitChars(ctxN, ansTok, 1400, notes.join(""))), parts.length, fileName);
      };
      if (answer == null && fileAtt && fileAtt.text != null && !extra.computed) {
        if (tooLong(fileAtt.text, ctxN, ansTok)) {
          const c = await readInParts(fileAtt.text, q, fileAtt.name);
          if (c == null) return;
          content = c; longMsg = true; extra.readInParts = true;
        } else content = sandwich(q, fileAtt.name, fileAtt.text);   // v5.26: question before AND after
      } else if (answer == null && !fileAtt && typed && !sources && tooLong(typed, ctxN, ansTok)) {
        const c = await readInParts(typed, requestOf(typed));
        if (c == null) return;
        content = c; longMsg = true; extra.readInParts = true;
      }
      if (img && img.n > 1) content += MD.photosNote(img.n);   // v6.12: several photos in one picture, numbered
      // Corrections the user taught before, on questions like this one.
      const shots = !fileAtt && api.learnFor ? api.learnFor(q) : null;
      if (shots && shots.n) { content = shots.block + "\n\nREQUEST:\n" + content; extra.learnedUsed = shots.n; }
      // Word problems and coding requests are checked by running code on the
      // phone before the answer is shown (verify.js / code.js). If the check
      // cannot run, the question simply goes to the model as usual below.
      // "and with 5 cranes?" after a sum: worked out WITH the earlier question,
      // not as a question on its own. (v5.16)
      const prevQ = [...history].reverse().find((m) => m.role === "user" && m.text);
      const mathQ = prevQ && /[0-9٠-٩]/.test(typed) && looksLikeFollowUp(typed) && !AG.ownProblem(typed) && (looksLikeMathProblem(prevQ.text) || looksLikeCalc(prevQ.text))
        ? prevQ.text + "\nFollow-up — the question above CHANGED like this; answer the changed question with the NEW number(s), not the old ones: " + typed : typed;   // (v10.9: the real model answered "and with 10% VAT?" with 14 % again)
      // v6.9: "okay you do the frontend only" after a website request continues THAT website
      const siteFollow = route && !longMsg && !img && !sources && api.codeTask ? websiteFollowUp(typed, history) : null;
      // v6.16 (Ali): a code task or a maths / physics problem gets its reference from the packs (the official docs, the textbook
      // formulas and worked examples) — the model then uses it to write the code or work the problem out
      const refFor = async (q) => {
        if (!api.knowledge || !api.knowledge.on()) return "";
        try {
          const hits = await api.knowledge.find(q, { solve: true });
          if (runRef.current !== run || !hits || !hits.length) return "";
          let room = 2200;
          const parts = hits.slice(0, 3).map((h) => { const t = String(h.chunk.text || "").slice(0, Math.max(0, room)); room -= t.length; return "• " + (h.chunk.title || "") + ":\n" + t; }).filter((x) => x.length > 8);
          if (!parts.length) return "";
          extra.knowledgeUsed = parts.length;
          return "\n\n(Reference from the reference packs on this phone — use these exact APIs, formulas and methods where they fit; the work itself is yours:\n" + parts.join("\n") + ")";
        } catch (e) { return ""; }
      };
      const buildCode = async (task, web) => {
        // While it writes: the model's own ```python fence (and anything
        // before it) is dropped, so the preview is ONE code box — not an
        // empty box with the code spilling out below it as plain text.
        const livePreview = (tx) => {
          let s = String(tx || "").replace(/\r/g, "");
          const f = s.search(/```[^\n]*\n/);
          if (f >= 0) s = s.slice(s.indexOf("\n", f) + 1);
          s = s.split(/\n\s*```/)[0];
          return "```\n" + s.split("\n").slice(-30).join("\n") + "\n```";
        };
        const ref = web ? "" : await refFor(task);
        if (runRef.current !== run) return false;
        const r = await api.codeTask(task, { ref, onStep: (s) => onStatus(s), onToken: (tx) => onToken(livePreview(tx), ""), lang: web ? "html" : undefined });
        if (runRef.current !== run) return false;
        if (r && r.code) {
          answer = (r.ok ? "" : tr("I couldn't make every test pass yet — here is the closest version; tap “Test & fix in Code” to keep going.") + "\n\n") + "```" + r.lang + "\n" + r.code + "\n```";
          extra.codeCheck = { ok: r.ok, tests: r.tests, rounds: r.rounds, lang: r.lang };
        }
        return true;
      };
      if (route && !longMsg && !img && !sources && api.verifyMath && looksLikeMathProblem(mathQ) && !looksLikeDeduction(typed)) {
        try {
          const mref = await refFor(mathQ);
          if (runRef.current !== run) return;
          const r = await api.verifyMath(mathQ + mref + langHint(typed), { onStep: (s) => onStatus(s), onToken: (tx) => onToken(tx, ""), onAnswer: (a) => onToken("**" + String(a) + "**\n\n", "") });
          if (runRef.current !== run) return;
          if (r && r.ok) { answer = r.text; extra.verified = { code: r.code, output: r.output, answer: r.answer }; }
        } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
      } else if (route && !longMsg && !img && !sources && api.reasonVote && !think && !spaceRef.current.assistant && looksLikeReasoning(typed) && !looksLikeCodeTask(typed)) {
        // Riddles, logic, physical reasoning: several tries, a vote, a strict check.
        try {
          const r = await api.reasonVote(typed + langHint(typed), pairsOf(history), { onStep: (s) => onStatus(s), onToken: (tx) => onToken(tx, "") });
          if (runRef.current !== run) return;
          if (r && r.text) { answer = r.text; extra.reasoned = { votes: r.votes, total: r.total, checked: r.checked }; }
        } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
      } else if (route && !longMsg && !img && !sources && api.codeTask && (looksLikeCodeTask(typed) || siteFollow || (spaceRef.current.assistant && spaceRef.current.assistant.id === "a-web" && !/^\s*(what|how|why|is|are|does|can|explain|إيه|ايه|ليه|إزاي|ازاي|هل)\b/i.test(typed)))) {
        try {
          const web = looksLikeWebsiteTask(typed) || !!siteFollow || (spaceRef.current.assistant && spaceRef.current.assistant.id === "a-web");
          if (!(await buildCode(siteFollow ? siteFollow.task : typed, web))) return;
        } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
      }
      // A photo of a table (a crane load chart, a price list, a timetable):
      // the model first copies the exact row and column it needs, then
      // answers from what it copied — reading the whole chart "at a glance"
      // is where small models invent numbers (v5.13).
      if (pic && typed && looksLikeTableLookup(typed)) {
        content += "\n\n(How to answer from the photo: 1) Name the table and its units exactly as printed. 2) Find the ROW for the value asked (e.g. radius 20 m) and COPY that whole row, cell by cell, with the column headers above each cell. 3) Answer from the copied row only — say which column (e.g. boom length) gives the maximum. 4) If the digits are too small to read with certainty, say so instead of guessing.)";
        extra.fromPhotoTable = true;
      }
      // v5.15: a recipe for this kind of question (compare → verdict + table,
      // how-to → numbered steps, email → the finished text …). Only for answers
      // the model writes directly — maths, code, web and photo questions have
      // their own checked routes and shapes.
      if (answer == null && typed && !sources && !pic && !fileAtt && api.skillFor && !(uSk && uSk.via === "command")) {
        const sk = api.skillFor(typed);
        if (sk) { content += sk.block; extra.skill = sk.id; }
      }
      if (answer == null && uSk && uSk.block) {
        let blk = uSk.block;
        if (api.runSkillScripts && uSk.matches && uSk.matches.some((x) => x.script && x.script.code)) {
          const res = await api.runSkillScripts(uSk.matches, uSk.stripped != null ? uSk.stripped : typed);
          if (Object.keys(res).length) blk = api.userSkillBlock ? api.userSkillBlock(uSk.matches, uSk.stripped != null ? uSk.stripped : typed, res) : blk;
        }
        content += blk; extra.userSkills = uSk.names;
      }
      // v5.26 tricks: every part of a multi-question message gets answered; reasoning and
      // maths questions are shown twice (re-reading → fewer slips). (boost.js)
      // v5.29 — the tips library: the few expert tips that fit THIS question (2 for small
      // models, 3 Smart, 5 Expert/Master), added after it — never all 246 at once (tips.js)
      if (answer == null && typed && !sources && !longMsg) {
        const lv = (api.power && api.power().level) || 3;
        content += tipsBlock(typed, lv <= 2 ? 2 : lv === 3 ? 3 : 5);
      }
      if (answer == null && typed && !sources && !fileAtt) {
        content += everyPart(partsOf(typed));
        if (!useThink && (looksLikeReasoning(typed) || looksLikeMathProblem(typed))) content = reread(content, typed);
      }
      if (o.queuedDuring && AG.addOn(typed)) content = "(I sent this while you were still writing your last answer. If it adds to or changes that answer, write the complete UPDATED answer with the change included — don't just acknowledge it. If it is a new question, simply answer it.)\n\n" + content;
      // v6.46 "Remember this" (Ali: a book → "what happens in this chapter"): a chapter question about something the person saved
      // gets THAT chapter's own text (found by code, library.js) — read whole, or part by part when it is long — never a guess
      let chapterDone = false;
      if (answer == null && typed && !sources && !fileAtt && !pic && api.knowledge && api.knowledge.mine && LIB.askedChapter(typed)) {
        try {
          const it = LIB.pickItem(await api.knowledge.mine(), typed);
          const ch = it ? LIB.chapterText(await api.knowledge.textOf(it.id), LIB.askedChapter(typed)) : null;
          if (runRef.current !== run) return;
          if (ch && ch.text.length > 40) {
            const plan = LIB.chapterPlan(it.title.replace(/\.[a-z0-9]{2,4}$/i, ""), ch, typed);
            if (plan.direct) content = plan.prompt;
            else {
              const notes = [];
              for (let i = 0; i < plan.parts.length; i++) {
                onStatus(tr("Reading {c} — part {i} of {n}…", { c: ch.head, i: i + 1, n: plan.parts.length }));
                notes.push(String(await api.run([{ role: "user", content: plan.partPrompt(plan.parts[i], i) }], null, { maxTokens: 320, temperature: 0.2, think: false, copy: true }) || "").trim());
                if (runRef.current !== run) return;
              }
              content = plan.prompt(notes);
            }
            chapterDone = true; extra.fromLibrary = { title: it.title, chapter: ch.head };
          }
        } catch (e) {}
      }
      // v6.20 Knowledge: a lookup question gets the person's own facts that fit it (word index, < 100 ms), with tags to cite
      let knHits = null;
      if (answer == null && !chapterDone && typed && !sources && !fileAtt && !pic && !longMsg && api.knowledge && api.knowledge.on() && !scoreQueries(typed).length) {   // (v8.7: a match's score is never in the packs)
        // v6.16: code tasks and maths problems look things up too (the coding and subject packs are their reference)
        const solveT = looksLikeCodeTask(typed) || looksLikeMathProblem(typed);
        try { knHits = await api.knowledge.find(typed, solveT ? { solve: true } : undefined); } catch (e) { knHits = null; }
        if (runRef.current !== run) return;
        // v6.16: most general-knowledge packs are in English — an Arabic question that found nothing is looked up once more
        // with a short English search line from the model (≈ 24 tokens); the answer itself stays in Arabic
        if ((!knHits || !knHits.length) && !solveT && wantsFacts(typed) && /[\u0600-\u06FF]/.test(typed) && api.knowledge.packs && api.knowledge.packs() && typed.length < 300) {
          try {
            const en = await api.run([{ role: "system", content: "Turn the question into a short English search query: the key words only (names, things, places), no sentence. Reply with the query only." },
              { role: "user", content: typed }], null, { maxTokens: 24, temperature: 0, think: false });
            if (runRef.current !== run) return;
            const q2 = String(en || "").split("\n")[0].replace(/["“”]/g, "").trim();
            if (q2 && !/[\u0600-\u06FF]/.test(q2)) knHits = await api.knowledge.find(q2);
          } catch (e) {}
          if (runRef.current !== run) return;
        }
        knHits = keepCovering(knHits, typed);   // "Lynk and co 900": passages about other models are not about it
        // v10.9 (Ali's P8 test: «مين اللي غنى أنا لك على طول؟» → «لا تحتوي معرفتك على هذا»): passages go only when they answer it
        knHits = AG.packsFit(knHits, typed, { solve: solveT });
        if (knHits && knHits.length) { content = factsBlock(knHits, typed) + content; extra.knowledgeUsed = knHits.length; }
      }
      // v8.8: everything in the app linked to what the question names (people, topics, goals) — the model answers from it
      if (answer == null && cx && cx.block && !sources && !fileAtt && !longMsg) { content = cx.block + content; extra.connected = cx.items.length; }
      // v8.7 (Ali picked 4B "one Library"): the books he switched on in the Library are looked into too, cited [Book, p. N]
      if (answer == null && typed && !sources && !fileAtt && !pic && !longMsg && api.libraryFind) {
        try { const lf = await api.libraryFind(typed); if (runRef.current !== run) return; if (lf && lf.length) { content = libraryBlock(lf) + content; extra.libraryUsed = lf.map((p) => p.title + " p. " + p.page); } } catch (e) {}
      }
      // v10.9 (Ali's P8 test): eating / drinking while fasting gets the settled ruling (the model said coffee is fine); the future
      // ("who will win the next World Cup?") is said to be unknowable
      const fastK = typed && !sources ? AG.fastingAsk(typed) : null, futK = !!(typed && AG.future(typed));
      const bareQ = typed ? typed + (fastK ? AG.FAST_FACT : "") + (futK ? AG.FUTURE_NOTE : "") + langHint(typed) : "";
      if (answer == null && fastK) content += AG.FAST_FACT;
      if (answer == null && futK) content += AG.FUTURE_NOTE;
      if (answer == null && typed) content += AG.unitNote(typed) + AG.hijriNote(typed) + AG.percentNote(typed);
      // v10.9 (the real phone model: "eh a7san mobile b 15 alf" — it took "a7san" for a phone's name): Franco is given in Arabic letters too
      if (answer == null && typed && UND.looksFranco(typed)) { const fa = UND.francoToArabic(typed); if (fa !== typed) content += "\n\n(This is Egyptian Arabic written in Latin letters (Franco). In Arabic letters: «" + fa + "». Answer in Egyptian Arabic.)"; }
      content += langHint(typed);
      const plain = answer == null;   // written by the model directly (not checked by code / votes)
      if (answer == null) try {
        // Copying from sources, a file or project knowledge: no anti-repeat
        // penalties (they mangled copied numbers). (v5.17)
        const copy = !!sources || !!fileAtt || !!(knHits && knHits.length) || !!(spaceRef.current.project && (spaceRef.current.project.knowledge || []).length);
        // a research report gets the level's long-answer budget (v5.23)
        const longRep0 = (research || tplUsed) && !useThink && api.power ? { maxTokens: tplUsed && /expert driver/.test(tplUsed) ? Math.max(api.power().longTokens, Math.min(6144, Math.floor(((api.contextTokens && api.contextTokens()) || 8192) * 0.4))) : api.power().longTokens } : {};
        // v6.20: every web answer (found pages or not) is sized to the phone's speed
        const longRep = speedCap && (sources || webEmpty) ? { maxTokens: Math.min(longRep0.maxTokens || speedCap, speedCap) } : longRep0;
        if (speedBrief && (sources || webEmpty)) content += speedBrief;
        // v5.33: a web answer copies figures — near-greedy sampling (0.1) keeps a small model from
        // picking a wrong digit or a stray token ("1.2.93", "kWkW", "a a a")
        const webT = sources && !useThink ? { temperature: 0.1 } : {};
        answer = await api.run(buildMessages(history, content, longMsg ? 1500 : undefined, !!pic), pic, { onToken, onStatus, think: useThink, copy, ...longRep, ...webT });
      } catch (e) {
        const em = String((e && e.message) || e);
        // v5.32: "Stopped" when the person did NOT press Stop (a thinking run the engine cut
        // off — Ali's no-letter-e pitch, twice) is not the end: answered again, lighter.
        if (runRef.current !== run) throw e;
        const copy = !!sources || !!fileAtt;
        if (/longer than this model can read|context/i.test(em)) {
          // Too long with the earlier turns: answer from this message alone; still too long →
          // read the message itself in parts. (v5.27: never a "too long" error.)
          onStatus("Long chat — answering from this message alone…");
          try { answer = await api.run(buildMessages([], content, 0, !!pic), pic, { onToken, onStatus, think: false, copy }); }
          catch (e2) {
            if (String(e2 && e2.message) === "Stopped" || runRef.current !== run) throw e2;
            const c = await readInParts(content, requestOf(typed || content));
            if (c == null) return;
            content = c; longMsg = true; extra.readInParts = true;
            answer = await api.run(buildMessages([], content, 0), null, { onToken, onStatus, think: false, copy: true });
          }
        } else {
          // Any other hiccup (the engine restarted, a thinking run that went nowhere…): one
          // more try, lighter — no earlier turns, no thinking — before an error is shown.
          onStatus(tr("Something went wrong — trying again…"));
          answer = await api.run(buildMessages([], content, 0, !!pic), pic, { onToken, onStatus, think: false, copy });
        }
      }
      if (runRef.current !== run) return;
      // A function / tool_code instead of an answer, for a question that didn't ask for code:
      // asked once more for plain words. (v5.28)
      if (plain && answer && !looksLikeCodeTask(typed || "") && codeInsteadOfAnswer(answer, typed)) {
        onStatus(tr("Writing it out in words…"));
        try {
          const again = await api.run(buildMessages(history, content + "\n\n(Answer in plain words with your reasoning step by step. Do NOT write code, functions or tool calls.)", undefined, !!pic), pic, { onToken, onStatus, think: false, copy: !!sources || !!fileAtt });
          if (runRef.current !== run) return;
          if (again && !codeInsteadOfAnswer(again)) answer = again;
        } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
      }
      // v6.9: "I cannot create a functional website… as an AI language model" for a build request:
      // asked again as the code task it is (the model can write the page)
      if (plain && answer && route && !longMsg && !img && !sources && api.codeTask && refusesToBuild(answer)) {
        try {
          const web = !!siteFollow || looksLikeWebsiteTask(typed) || /web ?site|web ?page|landing|موقع/i.test(answer.slice(0, 400));
          const before = answer; answer = null; extra.refusedThenBuilt = true;
          if (!(await buildCode(siteFollow ? siteFollow.task : typed, web))) return;
          if (answer == null) { answer = before; delete extra.refusedThenBuilt; }
        } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
      }
      // v6.8 — an answer in the wrong language (asked "in Arabic" and written in English, or an Arabic
      // question answered in English) is asked once more, in that language
      if (plain && answer && !sources) {
        const want = wrongLanguage(typed || q, answer);
        if (want) {
          // v6.38 (Ali: "it writes the whole answer then removes it and rewrites it"): say why before it is written again
          onStatus(want === "ar" ? tr("The answer came in English — writing it again in Arabic…") : tr("The answer came in the wrong language — writing it again in English…"));
          try {
            const again = await api.run(buildMessages(history, content + (want === "ar" ? "\n\n(اكتب الرد كله بالعربي — Write the whole answer in Arabic.)" : tr("\n\n(Write the whole answer in English.)")), undefined, !!pic), pic, { onToken, onStatus, think: false, copy: !!fileAtt });
            if (runRef.current !== run) return;
            if (again && !wrongLanguage(typed || q, again)) answer = again;
          } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
        }
      }
      // The model said nothing at all: asked once more, plainly.
      if (plain && !String(answer || "").trim()) {
        onStatus(tr("Something went wrong — trying again…"));
        answer = await api.run(buildMessages(longMsg ? [] : history, content, longMsg ? 0 : undefined, !!pic), pic, { onToken, onStatus, think: false, copy: !!sources || !!fileAtt });
        if (runRef.current !== run) return;
      }
      // v5.27 — AUTO-CONTINUE: an answer cut by the length limit carries on by itself (the
      // model sees the END of what it wrote) until it is finished — no "Continue" tap needed.
      if (plain && answer && String(answer).trim()) {
        let stc = api.lastStats(), nC = 0;
        const maxC = api.power && api.power().level >= 4 ? 6 : 4;
        const sysC = buildMessages([], "x", 0)[0].content, arC = /[؀-ۿ]/.test(String(answer).slice(0, 300));
        const askC = longMsg ? requestOf(typed || q) : (typeof content === "string" ? content : q);
        while (stc && stc.cut && nC < maxC) {
          nC++;
          const before = answer;
          patchMsg(cid, aiId, { phase: tr("Long answer — still writing ({n})…", { n: nC }) });
          // the tail it sees is sized by the answer's REAL characters-per-token (code, numbers
          // and odd text use far more tokens per character than prose) — about 700 tokens
          const cpt = stc.tokens ? Math.max(0.5, String(before).length / stc.tokens) : 3.6;
          let more = "";
          try { more = await api.run(continueMessages(sysC, askC, before, arC, Math.min(2600, Math.floor(cpt * 700))), null, { onStatus, copy: true, onToken: (tx) => onToken(glue(before, tx), "") }); }
          catch (e) { if (String(e && e.message) === "Stopped") throw e; break; }   // a failed continuation keeps what is written
          if (runRef.current !== run) return;
          if (!String(more || "").trim()) break;
          answer = glue(before, more); stc = api.lastStats();
        }
        if (nC) extra.continued = nC;
      }
      // v5.32 — writing rules ("no letter e", "exactly eight words", "four sentences", "no
      // numbers") are checked by the phone, and the model is told exactly what broke — up to
      // 3 times; the try that breaks the fewest rules is kept. (constraints.js)
      const rules = plain && typed && answer ? rulesOf(typed) : null;
      if (rules) {
        if (rules.onlyTable) answer = enforce(answer, rules);   // a table-only answer: cut anything around the table first
        let best = answer, broken = violations(answer, rules), round = 0;
        while (broken.length && round < 3) {
          round++;
          patchMsg(cid, aiId, { phase: tr("Checking the rules — fixing {n} problem(s)…", { n: broken.length }) });
          let again = "";
          try { again = await api.run(buildMessages([], fixMessage(typed, best, broken), 0), null, { onStatus, think: false, temperature: 0.4 }); }
          catch (e) { if (String(e && e.message) === "Stopped" && runRef.current !== run) throw e; break; }
          if (runRef.current !== run) return;
          const v2 = violations(again, rules);
          if (String(again || "").trim() && v2.length <= broken.length) { best = again; broken = v2; }
        }
        // still wrong after 3 tries and it is an exact-word rule: make it right by code
        if (broken.length) { const fixed = enforce(best, rules); if (violations(fixed, rules).length < broken.length) { best = fixed; broken = violations(fixed, rules); } }
        answer = best;
        extra.rules = { checked: true, broken: broken.slice(0, 4) };
      }
      // v5.24 — Expert / Master: the draft is re-read by the model as a senior reviewer,
      // who recomputes numbers, fixes mistakes, fills gaps and writes the improved answer.
      // Unusable review (no FINAL ANSWER, much shorter) or Stop → the draft stays. (power.js)
      const pwA = api.power ? api.power() : null;
      // v9.9.4 M3 (Ali picked: "a second read before you see it"): also on every power level when you ask ("check it", «اتأكد») or the
      // question is a hard one with numbers (a contract, tax, a penalty, interest, zakat) — the same small model re-reads it, no extra model
      const wantCheck = !!typed && (/\b(check it|double[- ]check|verify (it|this)|make sure|are you sure)\b|اتأكد|اتاكد|راجعها|راجعه|راجع الحساب|متأكد|متاكد/i.test(typed)
        || (/\b(contract|clause|penalty|tax|vat|interest|zakat|loan|installment|salary|invoice|percent|%)\b|عقد|بند|غرامة|ضريبة|ضريبه|فايدة|فائدة|زكاة|زكاه|قسط|مرتب|فاتورة|نسبة/i.test(typed) && /\d/.test(typed)
          // (a sum to work out is checked more strictly already — by running code — so it doesn't get a second, slower pass)
          && !/\b(total|sum|calculate|compute|how much|add up|altogether)\b|احسب|كام|المجموع|الاجمالي|الإجمالي/i.test(typed) && (typed.match(/\d[\d,.]*/g) || []).length <= 1));
      if (plain && ((pwA && pwA.review && (!api.pro || api.pro())) || wantCheck) && !useThink && !sources && !pic && !fileAtt && !longMsg && !extra.continued && answer && (wantCheck || worthReview(typed, answer))) {
        const draft = answer;
        try {
          if (raf) { clearTimeout(raf); raf = null; }
          patchMsg(cid, aiId, { text: draft, phase: tr("Reviewing the answer like a senior expert…") });
          const rv = await api.run(reviewMessages(typed, draft), null, { think: false, temperature: 0.3, maxTokens: (pwA && pwA.longTokens) || 1500, copy: true, onStatus,
            onToken: (tx) => { const i = String(tx).search(/FINAL ANSWER\s*:?/i); if (i >= 0) { const t = String(tx).slice(i).replace(/^FINAL ANSWER\s*:?\**\s*/i, ""); if (t.length > draft.length * 0.5) onToken(t, ""); } } });
          if (runRef.current !== run) return;
          const got = pickReviewed(rv, draft);
          if (got) { answer = got.text; extra.reviewed = { problems: got.problems.slice(0, 8) }; }
          else answer = draft;
        } catch (e) {
          if (String(e && e.message) === "Stopped") { if (raf) clearTimeout(raf); patchMsg(cid, aiId, { text: draft, streaming: false, phase: "" }); return; }
          answer = draft;
        }
      }
      // v5.32 — like Gemini: what the question asked for but the answer still lacks (a price,
      // the trims, the specs) is searched for ONCE more, and the answer written again with
      // the new pages — instead of "the sources do not provide the price". (answerfix.js)
      if (sources && webCtx && api.webPages && answer && String(answer).trim()) {
        // v8.5: what code puts in its own tables (the versions' specs, the Egyptian prices) is not a gap
        const ch = webCtx.codeHas || {};
        const gaps = gapsOf(typed, answer).filter((g) => !(ch.price && /price|سعر/.test(g)) && !(ch.specs && /spec|trim|مواصفات|فئات/.test(g)));
        if (gaps.length) {
          extra.gapSearch = gaps;
          patchMsg(cid, aiId, { phase: tr("Searching again for: {what}…", { what: gaps.join(", ") }) });
          try {
            // the subject alone ("Winner Sky V10"), then the missing part — not "…specs price price"
            const topic = (topicOf(webCtx.query) || webCtx.query).replace(/\b(detailed|details?|full|all|specs?|specifications?|prices?|costs?|trims?|versions?|variants?|reviews?|and|with|in|of)\b|مواصفات|سعر|أسعار|اسعار|فئات|و(?=\s)/gi, " ").replace(/\s+/g, " ").trim() || webCtx.query;
            const more = await Promise.all(gaps.map((g) => api.webPages(topic + " " + g, 4).catch((e) => { if (String(e && e.message) === "Stopped") throw e; return { hits: [] }; })));
            if (runRef.current !== run) return;
            const known = new Set(webCtx.toRead.map((h) => h.url));
            const fresh = mergeHits(more.map((r) => ((r && r.hits) || []).filter((h) => !known.has(h.url))), 4, webCtx.question, 2, true);
            if (fresh.length) {
              const all = [...webCtx.toRead, ...fresh];
              const ranked2 = api.rankAll(webCtx.question, all, { budget: webCtx.budget, perSource: Math.max(1200, Math.floor(webCtx.budget / Math.min(all.length, 7) * 1.4)) });
              const content2 = api.groundedPrompt(webCtx.asked, ranked2) + confirmedFigures(ranked2).block + webCtx.tail;
              const again = await api.run(buildMessages([], content2, 0), null, { onToken, onStatus, think: false, copy: true, temperature: 0.1, ...(api.power ? { maxTokens: api.power().longTokens } : {}) });
              if (runRef.current !== run) return;
              if (again && String(again).trim().length > String(answer).length * 0.6 && gapsOf(typed, again).length < gaps.length + 1) {
                answer = again; sources = ranked2; content = content2;
                if (research) { research.pages += fresh.length; research.searches += gaps.length; research.withFacts = ranked2.length;
                  if (research.log) research.log = { ...research.log, queries: [...research.log.queries, ...gaps.map((g) => topic + " " + g)], read: [...research.log.read, ...fresh.map((h) => ({ title: String(h.title || "").slice(0, 90), url: h.url }))].slice(0, 16) }; }
              }
            }
          } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
        }
      }
      // v5.32 — every figure checked against the source its line cites, and fixed by code
      // ("0-inch" → "10-inch", "sixseater" → "six-seater"); broken bold, repeated bullets,
      // uneven tables and "the passages do not provide…" lines tidied away. (answerfix.js)
      if (sources && answer) {
        // v5.41: "Lynk & Co 90" when the question and the sources say 900 — the name is put back first
        const fm = fixModelNames(answer, (webCtx && webCtx.question) || typed, sources);
        if (fm.fixed.length) { answer = fm.text; extra.namesFixed = fm.fixed.length; }
        // v8.4: "an SUV from South Korea" for a Chinese brand — the maker's country is a fact the app knows (makers.js)
        const mc = fixMakerCountry(answer, (webCtx && webCtx.question) || typed);
        if (mc.fixed) { answer = mc.text; extra.makerFixed = mc.fixed; }
        const rf = repairFigures(answer, sources);
        if (rf.fixed.length) extra.figuresFixed = rf.fixed.length;
        answer = tidyAnswer(rf.text);
        // v8.7 (Ali's Liverpool–Chelsea): a score is read from the pages by code (the one most pages agree on) and leads the answer;
        // an answer that only describes the sources ("Passage 1 mentions …") is replaced by the pages' own lines (livefacts.js)
        const qL = (webCtx && webCtx.question) || typed, arL = /[\u0600-\u06FF]/.test(typed || "");
        const live = isScoreQuestion(typed) ? fromPassages([...((webCtx && webCtx.toRead) || []), ...sources], qL) : null;
        const meta = isMetaAnswer(answer);
        if (live) answer = (arL ? live.ar : tr(live.en)) + (meta ? "" : "\n\n" + answer);
        else if (meta) { const kl = keyLines(sources, qL); if (kl) { answer = kl; extra.metaFixed = true; } }
      }
      // v8.4 (Ali's Lynk & Co 900: "I found no web page" + a table of "—" and citations [2] to nothing): an answer written
      // without pages gets the same clean-up — the wrong maker country fixed, citations with no source removed, empty columns gone
      if (webEmpty && !sources && answer && String(answer).trim()) {
        const q0 = typed || userMsg.text;
        const mc0 = fixMakerCountry(answer, q0);
        answer = fillBlanks(tidyAnswer(mc0.text.replace(/\s?\[\d{1,2}\]/g, "")), [], { ar: /[؀-ۿ]/.test(q0 || "") }).md;
      }
      // A web answer with a number no source contains ("June 200005"): asked
      // once more, told exactly which numbers were not in the sources.
      if (sources && api.groundedAudit && answer) {
        const au = api.groundedAudit(answer, sources, typed);
        if (au.fabricated.length) {
          patchMsg(cid, aiId, { phase: tr("Checking the numbers against the sources…") });
          try {
            const tail = "\n\nYOUR FIRST ANSWER WAS:\n" + String(answer).slice(0, 1800) + "\n\nThese numbers in it are NOT in the passages: " + au.fabricated.slice(0, 6).join(", ") +
              ". Write the answer again using only numbers, versions and dates exactly as the passages write them.";
            // v6.12: this pass re-sends the passages AND the first answer — it must fit the window too (it overflowed 4K windows)
            let body0 = tplUsed ? content.replace(tplUsed, "") : content;
            const room = fitChars((api.contextTokens && api.contextTokens()) || 8192, (api.power && api.power().longTokens) || 2048, 1700, body0) - tail.length;
            if (body0.length > room && room > 1500) body0 = body0.slice(0, Math.floor(room * 0.35)) + "\n…\n" + body0.slice(body0.length - Math.floor(room * 0.6));
            const fixMsg = body0 + tail;
            const again = await api.run(buildMessages([], fixMsg, 0), null, { onToken, onStatus, think: false, temperature: 0.2, copy: true });
            if (runRef.current !== run) return;
            const au2 = api.groundedAudit(again, sources, typed);
            if (again && au2.fabricated.length < au.fabricated.length) answer = tidyAnswer(repairFigures(fixModelNames(again, (webCtx && webCtx.question) || typed, sources).text, sources).text);   // v6.8: the rewrite gets the name repair too ("A380-380")
            if (au2.fabricated.length) extra.unsourced = au2.fabricated.slice(0, 4);
          } catch (e) { if (String(e && e.message) === "Stopped") throw e; extra.unsourced = au.fabricated.slice(0, 4); }
        }
      }
      // v5.34 — the facts sheet: every spec / price / table from the sources, copied by code with
      // its citations (✓ = on 2+ sites), under the answer. (factsheet.js)
      if (sources && answer && String(answer).trim()) {
        // v6.21 (Ali: "as strong as Gemini — find a loophole", phone-only): CODE is nearly free on the phone, the model is not.
        // The model read a short slice; the sheet reads EVERY page found, in full (up to 16,000 characters each) — every figure,
        // version and price table, cited. Pages the model didn't read are added to the source list so their numbers stay right.
        const full = new Map(((webCtx && webCtx.toRead) || []).map((h) => [h.url, h]));
        const seen = new Set(sources.map((x) => x.url));
        const extraPages = [...full.values()].filter((h) => h.url && !seen.has(h.url));
        const forSheet = [...sources.map((x) => (full.has(x.url) ? { ...x, text: full.get(x.url).text } : x)), ...extraPages];
        const arS = /[؀-ۿ]/.test(typed || "");
        // v8.5: from the trusted spec / price sites, code's own tables — one column per version, the Egyptian prices (trusted.js);
        // with them, the mixed "key figures" list is not needed (it mixed the versions' figures)
        const cards = webCtx && webCtx.codeHas ? specCards(forSheet, { ar: arS }) : { md: "", cards: [] };
        const eg = webCtx && webCtx.codeHas ? egyptPrices(forSheet, { ar: arS }) : { md: "", rows: [] };
        const fs0 = factSheet((webCtx && webCtx.question) || typed, forSheet, arS, compareParts((webCtx && webCtx.question) || typed));
        const fs = cards.cards.length ? { ...fs0, md: [cards.md, eg.md].filter(Boolean).join("\n\n"), rows: [], tables: cards.cards } : eg.md ? { ...fs0, md: [eg.md, fs0.md].filter(Boolean).join("\n\n") } : fs0;
        const nBefore = sources.length;
        if (fs.md) {
          answer = String(answer).trim() + "\n\n" + fs.md; extra.factSheet = fs.rows.length + fs.tables.length + eg.rows.length;
          if (extraPages.length) sources = [...sources, ...extraPages.map((h) => ({ ...h, text: String(h.text || "").slice(0, 600) }))];
        }
        // v6.38 (Ali: "the research still leaves blanks"): every "—" cell is filled from the pages read, by code; a column or
        // row no source fills is dropped; what is still unknown says "not published" (tableblanks.js)
        const fb = fillBlanks(answer, forSheet.slice(0, sources.length > nBefore ? forSheet.length : nBefore), { ar: /[؀-ۿ]/.test(typed || "") });
        if (fb.filled || fb.dropped || fb.left) { answer = fb.md; extra.blanksFilled = fb.filled; }
      }
      // A sum in the answer that doesn't add up ("25,000 × 4 = 10,000"): the
      // question is worked out again as a program the phone runs, and that
      // answer replaces the slip. (v5.13)
      let st = api.lastStats();
      // v5.17: checked whenever the ANSWER has sums — "And with 5 cranes" has
      // one digit, so the old "question needs 2 digits" rule let 500,000 +
      // 70,000 = 453,000 through.
      if (!extra.verified && !extra.computed && !extra.codeCheck && !img && !sources && typed && api.verifyMath && /=/.test(answer || "")) {
        const slips = arithmeticSlips(answer);
        if (slips.length) {
          extra.slips = slips;
          if (raf) { clearTimeout(raf); raf = 0; } pend = null;
          patchMsg(cid, aiId, { text: "", thinking: "", phase: tr("Found a slip in the sums — re-checking by running code…") });
          try {
            const mref = await refFor(mathQ);
          if (runRef.current !== run) return;
          const r = await api.verifyMath(mathQ + mref + langHint(typed), { onStep: (s) => onStatus(s), onToken: (tx) => onToken(tx, ""), onAnswer: (a) => onToken("**" + String(a) + "**\n\n", "") });
            if (runRef.current !== run) return;
            if (r && r.ok && r.text) { answer = r.text; extra.verified = { code: r.code, output: r.output, answer: r.answer }; extra.fixedSlip = true; st = api.lastStats(); }
          } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
          // Re-checking could not run (no Python yet, or it failed): the wrong
          // results are corrected in the text itself rather than shown as they are.
          if (!extra.fixedSlip) {
            const f = fixSlips(answer, slips);
            if (f.fixed) { answer = f.text; extra.fixedSlip = true; }
          }
        }
      }
      // v6.20 Knowledge: the [K1] tags become chips — only for passages the answer really uses (knowledge.js checkFacts)
      if (knHits && knHits.length && answer) { const kc = checkFacts(answer, knHits); answer = kc.text; extra.kchips = kc.chips;
        // v10.9 (Ali's P8 test: a WhatsApp message ended with «إجابات من مجتمع المستخدمين…»): a pack's warning only with its facts
        if (!kc.chips.length) for (const h of knHits) for (const n of [h.chunk.note, h.chunk.note_ar]) if (n) answer = answer.split(n).join("").trim(); }
      // v10.9 (Ali's P8 test): "your knowledge doesn't cover this" is never the answer — the question is asked again on its own;
      // an answer about the PREVIOUS question (its numbers, none of this one's) is asked again without the earlier turns
      if (answer && typed && !fileAtt && !img) {
        const nk = AG.noKnowledgeLine(answer), pq = [...history].reverse().find((m) => m.role === "user" && m.text);
        const wrongQ = !sources && pq && AG.wrongQuestion(typed, answer, pq.text);
        if (nk.empty || wrongQ) {
          onStatus(tr("Answering again…"));
          try {
            const again = await api.run(buildMessages(wrongQ ? [] : history, bareQ), null, { onToken, onStatus, think: false });
            if (runRef.current !== run) return;
            const nk2 = AG.noKnowledgeLine(again);
            if (again && !nk2.empty) { answer = nk2.text; delete extra.verified; extra.kchips = []; extra.askedAgain = true; }
            else if (!nk.empty) answer = nk.text;
          } catch (e) { if (String(e && e.message) === "Stopped") throw e; }
        } else answer = nk.text;
      }
      if (answer && fastK && AG.fastingWrong(fastK, answer)) { answer = AG.fastingAnswer(/[\u0600-\u06ff]/.test(typed)); extra.kchips = []; extra.ruleFixed = true; }
      if (fileAtt) extra.fromFile = fileAtt.name || true;   // v6.32: the "From:" line under the answer
      if (spaceRef.current.project && (spaceRef.current.project.knowledge || []).length) extra.projectKnowledge = true;
      if (raf) clearTimeout(raf);
      // v8.7 (persona 8, M-A stop-gap): the person wrote Egyptian → the formal words of a short answer become Egyptian ones
      if (answer && typed && writesEgyptian(typed)) answer = egyptianize(answer);
      // v9.0 (the real-model photo trial: «45000» read as "000 4500"): a photo answer's numbers are checked against the phone's own
      // text reader — a number that isn't in the photo gets one line with the photo's numbers (nothing changed silently)
      if (img && answer && api.readText && /\d{2}/.test(answer)) {
        try { const o = await api.readText(img.data); const ck = checkPhotoNumbers(answer, o && o.text);
          if (!ck.ok && ck.photo.length) answer += "\n\n> " + tr("Numbers in the photo, read by the phone: {n} — check them.", { n: ck.photo.slice(0, 10).join(" · ") }); } catch (e) {}
      }
      patchMsg(cid, aiId, { text: answer, streaming: false, phase: "", sources, via, secs: Math.round((Date.now() - t0) / 1000), stats: st, ...extra });
      api.spend();
      api.remember({ kind: "chat", title: (typed || "Photo").slice(0, 70), text: typed || "(photo)", output: answer, tags: ["chat"] });
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (runRef.current !== run && msg !== "Stopped") return;
      patchChat(cid, (c) => ({ ...c, messages: c.messages.map((m) => {
        if (m.id !== aiId) return m;
        if (msg === "Stopped") return { ...m, streaming: false, phase: "", text: m.text ? m.text + " …(stopped)" : "", error: m.text ? null : "Stopped." };
        return { ...m, streaming: false, phase: "", error: msg };
      }) }));
    } finally {
      if (runRef.current === run) setBusy(false);
      // a Deep answer's big model goes back to the one that was loaded — unless a new question already runs on it
      if (deepBack && runRef.current === run && api.switchModel) api.switchModel(deepBack).catch(() => {});
    }
  };

  // An answer cut by the length limit carries on in the SAME bubble.
  askRef.current = ask;
  const continueAnswer = async (aiIdx) => {
    const m = messages[aiIdx]; if (!m || busy || !api.canUseAI()) return;
    const cid = chat.id, run = ++runRef.current;
    const before = String(m.text || "").replace(/ …\(stopped\)$/, "");
    const asked = (messages[aiIdx - 1] && messages[aiIdx - 1].role === "user" && messages[aiIdx - 1].text) || "";
    patchMsg(cid, m.id, { streaming: true, phase: "", stats: { ...(m.stats || {}), cut: false } });
    setBusy(true); stickRef.current = true;
    try {
      let last = 0;
      // v5.27: the model sees the END of its answer (it used to see only the start)
      const more = await api.run(continueMessages(buildMessages([], "x", 0)[0].content, asked, before, /[؀-ۿ]/.test(before.slice(0, 300))), null, { copy: true, onToken: (tx) => { const t = Date.now(); if (runRef.current === run && t - last > 90) { last = t; patchMsg(cid, m.id, { text: glue(before, tx) }); } } });
      if (runRef.current !== run) return;
      const st = api.lastStats();
      patchMsg(cid, m.id, { text: glue(before, more), streaming: false, phase: "", stats: st });
    } catch (e) {
      if (runRef.current === run) patchMsg(cid, m.id, { streaming: false, phase: "", text: before });
    } finally { if (runRef.current === run) setBusy(false); }
  };

  const regenerate = (aiIdx) => {
    const ms = messages;
    const u = ms[aiIdx - 1];
    if (!u || u.role !== "user") return;
    ask(u.text, { history: ms.slice(0, aiIdx - 1), reuseUser: u, image: null });
  };
  const editFrom = (userIdx) => {
    const u = messages[userIdx];
    stop();
    patchChat(chat.id, (c) => ({ ...c, messages: c.messages.slice(0, userIdx) }));
    setText(u.text || "");
    setTimeout(() => taRef.current && taRef.current.focus(), 50);
  };
  const cardAction = (m, act) => {
    if (act === "cycle") api.openTab("cycle");
    else if (act === "undo") { m.undo && m.undo(); patchMsg(chat.id, m.id, { card: { ...m.card, title: "Removed", detail: "", actions: [] } }); }
    else if (act === "money") api.sendToMoney(m.payText);
    else if (act === "where-yes") { if (m.whereSet && api.whereYes) api.whereYes(m.whereSet); patchMsg(chat.id, m.id, { card: { ...m.card, title: tr("Got it"), detail: m.whereSet ? m.whereSet.thing + " — " + m.whereSet.place : "", actions: [] } }); }
    else if (act === "where-no") patchMsg(chat.id, m.id, { card: { ...m.card, title: tr("OK — nothing changed."), detail: "", actions: [] } });
    else if (act.startsWith("setup:")) { try { window.dispatchEvent(new CustomEvent("attune-setup-act", { detail: act.slice(6) })); } catch (e) {} }   // v9.9.35 the guide's buttons
    else if (act.startsWith("rec:")) { if (api.openRecord) api.openRecord(act.slice(4)); }
    else if (act.startsWith("feature:")) { const f = FT.FEATURES.find((x) => x.id === act.slice(8)); FT.openFeature(f); }   // v10.1 F3
    else if (act.startsWith("person:")) { try { localStorage.setItem("attune:people:open", act.slice(7)); } catch (e) {} window.dispatchEvent(new CustomEvent("attune-open", { detail: { mode: "people" } })); }
    else if (act.startsWith("who:")) {   // v8.8 "Which Ahmed?" → this one: remembered, and the question answered for him
      const q = m.askText || ""; pickPerson(q, act.slice(4));
      const at = messages.findIndex((x) => x.id === m.id), hist = messages.slice(0, Math.max(0, at - 1));
      patchChat(chat.id, (c) => ({ ...c, messages: hist }));
      setTimeout(() => ask(q, { history: hist }), 0);
    }
    else if (act === "life") window.dispatchEvent(new CustomEvent("attune-life", { detail: { text: m.lifeText || "" } }));
    else if (/^agent(-in)?:\d+$/.test(act)) { const i = +act.split(":")[1], p = m.agentPlan; if (p && p.links[i]) window.dispatchEvent(new CustomEvent("attune-agent", { detail: { link: p.links[i], plan: p, inApp: act.startsWith("agent-in") } })); }
    else if (act === "owed") openOwed({ flight: m.owedFlight || {} });
    else if (act === "read") openRead(m.readIn || {});
    else if (act === "coach") window.dispatchEvent(new CustomEvent("attune-coach", { detail: m.coachIn || null }));
    else if (act === "radar") window.dispatchEvent(new CustomEvent("attune-radar", { detail: { text: m.radarText || "" } }));
    else if (act === "map") window.dispatchEvent(new CustomEvent("attune-map", { detail: { q: m.mapQuery || "" } }));
    else if (runNothingAct(act)) {}   // v10.9.13 D3A
    else if (act.startsWith("open:")) window.dispatchEvent(new CustomEvent("attune-open", { detail: { mode: act.slice(5) } }));   // v6.28 Ask your life
    else if (act === "chatmsgs") {   // v9.9.40 K5 + Ali's wish "display the full message of everything": every message the answer used, in full
      const all = (m.chatMsgs || []).map((x) => { let w = ""; try { w = new Date(x.ts).toLocaleString(dateLocale(), { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); } catch (e) {} return w + " · " + (x.who || "") + "\n" + x.text; }).join("\n\n");
      patchChat(chat.id, (c) => ({ ...c, messages: [...c.messages, { id: newId(), role: "assistant", card: { tone: "emerald", title: (m.chatMsgs || []).length === 1 ? tr("The message") : tr("All {n} messages", { n: (m.chatMsgs || []).length }), detail: all || "—", actions: [] } }] }));
    }
    else if (act === "pick-do" || act === "pick-chat") {   // v9.1 "Which did you mean?" — remembered for this shape of sentence
      const q = m.pickText || "", at = messages.findIndex((x) => x.id === m.id), hist = messages.slice(0, Math.max(0, at - 1));
      UND.learn(q, act === "pick-do" ? (m.pickKind || "money-log") : "chat");
      patchChat(chat.id, (c) => ({ ...c, messages: hist }));
      setTimeout(() => ask(q, act === "pick-do" ? { history: hist, doSure: true } : { history: hist, noRoute: true }), 0);
    }
    else if (act === "answer") {
      const at = messages.findIndex((x) => x.id === m.id);
      const u = messages[at - 1];
      const hist = messages.slice(0, at - 1);
      patchChat(chat.id, (c) => ({ ...c, messages: hist }));
      const pic = u && u.image ? { data: String(u.image).split(",")[1], media: (String(u.image).match(/^data:([^;]+);/) || [])[1] || "image/jpeg", url: u.image } : undefined;
      setTimeout(() => ask(u.text, { history: hist, noRoute: true, ...(pic ? { image: pic } : {}) }), 0);
    }
  };
  const speak = (m) => {
    if (speakingId === m.id) { try { NATIVE && NATIVE.stopSpeaking ? NATIVE.stopSpeaking() : window.speechSynthesis.cancel(); /* v6.24: the desktop reads aloud with the browser voices */ } catch (e) {} setSpeakingId(null); return; }
    const plain = String(m.text).replace(/[*_`#>|]/g, "").replace(/\n{2,}/g, "\n");
    const lang = voiceTag(detectLang(plain.slice(0, 300)), "en-US");
    try {
      if (NATIVE && NATIVE.speak) NATIVE.speak(plain, lang);
      else { const u = new SpeechSynthesisUtterance(plain); u.lang = lang; u.onend = () => setSpeakingId(null); window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); }
      setSpeakingId(m.id);
    } catch (e) { api.flash(tr("Read-aloud isn't available on this phone")); }
  };
  const share = (m) => {
    try { if (NATIVE && NATIVE.share) NATIVE.share(m.text); else if (navigator.share) navigator.share({ text: m.text }); else { navigator.clipboard.writeText(m.text); api.flash(tr("Copied")); } } catch (e) {}
  };
  const voice = async () => {
    if (listening) { try { NATIVE.stopListening(); } catch (e) {} return; }
    if (!NATIVE || !NATIVE.listen) return api.flash(tr("Voice input works in the Android app"));
    const before = text ? text.replace(/\s+$/, "") + " " : "";
    setListening(true);
    try {
      const heard = detectLang(text) || detectLang([...messages].reverse().map((m) => m.text).find((t) => detectLang(t) && detectLang(t) !== "en") || "") || (api.prefersArabic() ? "ar" : deviceLang(navigator));
      const r = await api.listen(voiceTag(heard, ""), (p) => setText(before + p));
      if (r) setText(before + r);
    } catch (e) { api.flash(String((e && e.message) || e).slice(0, 100)); }
    finally { setListening(false); }
  };
  // A spreadsheet or document: kept as bytes for the Python sandbox (and as
  // text too for a plain document).
  const pickFiles = (list) => { const a = [...(list || [])]; const room = MD.MAX_FILES - files.length; if (a.length > room) api.flash(tr("Up to {n} files in one message", { n: MD.MAX_FILES })); a.slice(0, Math.max(0, room)).forEach(pickFile); };
  const pickFile = (file) => {
    if (!file) return;
    // v6.12: documents stay in the chat (several can be attached); each chip has "Read" to open it in Ask a PDF
    if (file.size > 15 * 1024 * 1024) return api.flash(tr("That file is too large (15 MB at most)"));
    const r = new FileReader();
    r.onload = () => {
      const bytes = new Uint8Array(r.result);
      let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      const att = { name: file.name, size: file.size, b64: btoa(bin) };
      if (/\.(txt|md|json|csv|tsv)$/i.test(file.name)) { try { att.text = new TextDecoder("utf-8").decode(bytes); } catch (e) {} }
      att.file = file;
      setFiles((fs) => (fs.length >= MD.MAX_FILES || fs.some((x) => x.name === att.name && x.size === att.size) ? fs : [...fs, att]));
    };
    r.readAsArrayBuffer(file);
  };
  // A photo is shrunk to at most 1280 px before it is used: the model sees
  // the same detail (it reads photos at about this size anyway), it reaches
  // the model faster, and a chat full of photos doesn't fill the phone's storage.
  const addPhoto = (p) => setPhotos((ps) => (ps.length >= MD.MAX_PHOTOS ? ps : [...ps, p]));
  const pickImages = (list) => { const a = [...(list || [])]; const room = MD.MAX_PHOTOS - photos.length; if (a.length > room) api.flash(tr("Up to {n} photos in one message", { n: MD.MAX_PHOTOS })); a.slice(0, Math.max(0, room)).forEach(pickImage); };
  const pickImage = (file) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return api.flash(tr("That photo is too large"));
    const r = new FileReader();
    r.onload = () => {
      const src = String(r.result);
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1280 / Math.max(im.width, im.height));
        const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        const url = c.toDataURL("image/jpeg", 0.88);
        addPhoto({ data: url.split(",")[1], media: "image/jpeg", url });
      };
      im.onerror = () => addPhoto({ data: src.split(",")[1], media: file.type || "image/jpeg", url: src });
      im.src = src;
    };
    r.readAsDataURL(file);
  };

  const shownChats = chats.filter((c) => !q.trim() || (c.title + " " + c.messages.map((m) => m.text).join(" ")).toLowerCase().includes(q.toLowerCase()));
  const lastAi = [...messages].reverse().find((m) => m.role === "assistant" && !m.card && !m.actionCard);

  return (
    <div className="calm pb-44 text-[var(--c-ink)]" style={{ paddingBottom: "calc(" + padB + "px + env(safe-area-inset-bottom))" }}>
      {/* ---- history drawer ---- */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex" onClick={() => setDrawerOpen(false)}>
          <div className="calm w-[86%] max-w-sm h-full bg-[var(--c-surf)]! text-[var(--c-ink)] border-e border-[var(--c-ln)] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="p-3 border-b border-[var(--c-ln)] flex items-center gap-2">
              <button onClick={() => { setActiveId(null); setDrawerOpen(false); }} className="flex-1 min-h-[48px] flex items-center gap-2 px-4 rounded-[20px] bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] text-[15px] font-extrabold"><Plus size={16} /> {tr("New chat")}</button>
              <button onClick={() => setDrawerOpen(false)} className="att-icon-btn"><X size={18} /></button>
            </div>
            <div className="px-3 pt-3">
              <div className="flex items-center gap-2 min-h-[44px] bg-[var(--c-bg)] border border-[var(--c-ln)] rounded-[12px] px-3.5 focus-within:border-[var(--c-acc)]">
                <Search size={14} className="text-[var(--c-mut)]" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Search chats")} dir="auto"
                  className="flex-1 min-w-0 bg-transparent py-2.5 text-[15px] font-semibold text-[var(--c-ink)] placeholder:text-[var(--c-mut)] placeholder:font-normal focus:outline-none" />
              </div>
            </div>
            <div className="att-scroll flex-1 overflow-y-auto p-2">
              {shownChats.length === 0 ? <p className="text-xs text-[var(--c-mut)] p-3">{tr("No chats yet.")}</p> : shownChats.map((c) => (
                <div key={c.id} className={`group flex items-center gap-1 rounded-[12px] ${c.id === activeId ? "bg-[var(--c-soft)]" : "hover:bg-[var(--c-surf-2)]"}`}>
                  {renaming === c.id ? (
                    <input autoFocus defaultValue={c.title} dir="auto" onBlur={(e) => { const v = e.target.value.trim(); if (v) patchChat(c.id, (x) => ({ ...x, title: v })); setRenaming(null); }}
                      onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); }}
                      className="flex-1 min-w-0 min-h-[44px] bg-[var(--c-bg)] border border-[var(--c-acc)] rounded-[12px] px-3 text-[15px] font-semibold text-[var(--c-ink)] focus:outline-none" />
                  ) : (
                    <button onClick={() => { setActiveId(c.id); setDrawerOpen(false); }} className="flex-1 min-w-0 min-h-[48px] text-start px-3 py-2.5">
                      <span dir="auto" className="block text-[14px] font-bold text-[var(--c-ink)] truncate">{c.projectId || c.assistantId ? <span className="me-1" data-testid="chat-space-mark">{c.projectId ? "📁" : "✨"}</span> : null}{tr(c.title)}</span>
                      <span className="block text-[11.5px] text-[var(--c-mut)] tabular-nums">{new Date(c.updated).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })} · {c.messages.length} messages</span>
                    </button>
                  )}
                  {confirmDel === c.id ? (
                    // v5.28: deleting asks first — a stray tap never loses a chat
                    <div className="flex items-center gap-1 pe-1" data-testid="chat-del-confirm">
                      <span className="text-[11px] text-[var(--c-neg)] whitespace-nowrap">{tr("Delete this chat?")}</span>
                      <button onClick={() => { setChats((l) => l.filter((x) => x.id !== c.id)); if (activeId === c.id) setActiveId(null); setConfirmDel(null); }}
                        data-testid="chat-del-yes" className="min-h-[40px] px-3 rounded-[12px] bg-[var(--c-neg)] text-[var(--c-on-acc)] text-[12px] font-extrabold">{tr("Delete")}</button>
                      <button onClick={() => setConfirmDel(null)} data-testid="chat-del-no" className="min-h-[40px] px-3 rounded-[12px] border border-[var(--c-ln)] text-[var(--c-ink)] text-[12px] font-bold">{tr("Cancel")}</button>
                    </div>
                  ) : (
                    <>
                      <button onClick={() => setRenaming(c.id)} className="w-10 h-11 grid place-items-center rounded-[12px] text-[var(--c-mut)] hover:text-[var(--c-ink)]" title={tr("Rename")}><PenLine size={14} /></button>
                      <button onClick={() => setConfirmDel(c.id)} data-testid="chat-del" className="w-10 h-11 grid place-items-center rounded-[12px] text-[var(--c-mut)] hover:text-[var(--c-neg)]" title={tr("Delete")}><Trash2 size={14} /></button>
                    </>
                  )}
                </div>
              ))}
            </div>
            <p className="text-[11.5px] text-[var(--c-mut)] p-3 m-0 border-t border-[var(--c-ln)]">{tr("Chats are saved on this phone only.")}</p>
          </div>
          <div className="flex-1 bg-black/60" />
        </div>
      ) : null}

      {/* ---- empty state ---- */}
      {messages.length === 0 && (assistant || project) ? (
        <div className="pt-6 text-center" data-testid="space-empty">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-[20px] bg-[var(--c-soft)] text-3xl mb-3">{(assistant || project).emoji}</div>
          <p className="text-[20px] text-[var(--c-ink)] font-black tracking-tight m-0" dir="auto">{tr((assistant || project).name)}</p>
          {assistant && project ? <p className="text-[12px] text-[var(--c-mut)] mt-0.5">{tr("in")} {project.emoji} {project.name}</p> : null}
          <p className="text-xs text-[var(--c-mut)] mt-1 max-w-xs mx-auto leading-relaxed" dir="auto">
            {assistant ? tr(assistant.desc || "") : tr("Chats in this project share its instructions and {n} files.", { n: (project.knowledge || []).length })}</p>
          {(assistant && assistant.starters && assistant.starters.length) ? (
            <div className="grid gap-2 mt-5 text-start">
              {assistant.starters.map((st) => (
                <button key={st} onClick={() => { setText(tr(st)); setTimeout(() => taRef.current && taRef.current.focus(), 30); }}
                  className="rounded-[20px] min-h-[48px] border border-[var(--c-ln)] bg-[var(--c-surf)] px-4 py-3 text-[14px] font-semibold text-[var(--c-ink)] hover:border-[var(--c-acc)] active:border-[var(--c-acc)]" dir="auto">{tr(st)}</button>
              ))}
            </div>
          ) : null}
          <button onClick={() => { setPending(null); setText(""); }} className="mt-4 min-h-[44px] text-[13px] font-bold text-[var(--c-mut)] hover:text-[var(--c-ink)]">{tr("Leave — normal chat")}</button>
        </div>
      ) : messages.length === 0 && MINIMAL ? (
        <div className="pt-12 lg:pt-20 px-1 max-w-[760px] mx-auto" data-testid="chat-empty-min">
          <div className="rounded-[20px] bg-[var(--c-surf)] border border-[var(--c-ln)] px-4 pt-5 pb-2 lg:px-7 lg:pt-7 shadow-[0_2px_10px_rgba(0,0,0,0.06)]">
          <p className="text-[24px] lg:text-[28px] text-[var(--c-ink)] font-black tracking-tight m-0">{tr("What can I help with?")}</p>
          <div className="mt-3 flex flex-col">
            {STARTERS.filter((x) => x[1] !== "Car question" && x[1] !== "Translate" && x[1] !== "Explain simply").map(([, label, seed]) => (
              <button key={label} onClick={() => { setText(tr(seed)); setTimeout(() => taRef.current && taRef.current.focus(), 30); }}
                className="min-h-[52px] flex items-center justify-between gap-2 text-start text-[15px] font-semibold text-[var(--c-mut)] hover:text-[var(--c-acc)] border-b border-[var(--c-ln)] last:border-0">{tr(label)}<ChevronRight size={16} className="shrink-0 rtl:rotate-180" /></button>))}
          </div>
          </div>
          {api.trialDays && api.trialDays() > 0 ? <button onClick={() => api.openPlan && api.openPlan()} className="mt-3 min-h-[44px] text-[13px] font-bold text-[var(--c-warn)]" data-testid="home-trial">★ {tr("Pro trial · {n} days left", { n: api.trialDays() })}</button> : null}
        </div>
      ) : messages.length === 0 ? (
        <div className="pt-6 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-[20px] bg-[var(--c-soft)] text-[var(--c-acc)] mb-3"><Sparkles size={22} /></div>
          <p className="text-[20px] text-[var(--c-ink)] font-black tracking-tight">{tr("What can I help with?")}</p>
          <p className="text-xs text-[var(--c-mut)] mt-1 max-w-xs mx-auto leading-relaxed">{tr("Type, speak or add a photo. Runs on your phone — works with no signal.")}</p>
          {/* v5.29 UX: where am I — the model (and its level) and the Pro trial, one tap to Plan */}
          {api.modelBrand && api.modelBrand() ? (
            <div className="mt-3 flex items-center justify-center gap-1.5 flex-wrap text-[11px]" data-testid="home-status">
              <span className="px-2.5 py-1 rounded-full border border-[var(--c-ln)] bg-[var(--c-surf)] font-bold text-[var(--c-ink)]">{api.modelBrand()}{api.power ? " · " + tr(LEVEL_NAMES[api.power().level] || "") : ""}</span>
              {api.trialDays && api.trialDays() > 0 ? <button onClick={() => api.openPlan && api.openPlan()} className="px-2.5 py-1 rounded-full border border-[var(--c-warn)]/30 bg-[var(--c-warn)]/15 font-extrabold text-[var(--c-warn)]" data-testid="home-trial">★ {tr("Pro trial · {n} days left", { n: api.trialDays() })}</button> : null}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-2 mt-5 text-start">
            {STARTERS.map(([ic, label, seed]) => (
              <button key={label} onClick={() => { setText(tr(seed)); setTimeout(() => taRef.current && taRef.current.focus(), 30); }}
                className="rounded-[20px] min-h-[88px] border border-[var(--c-ln)] bg-[var(--c-surf)] p-4 hover:border-[var(--c-acc)] active:border-[var(--c-acc)]">
                <span className="inline-grid place-items-center w-9 h-9 rounded-[12px] bg-[var(--c-soft)] text-lg">{tr(ic)}</span>
                <span className="block text-[14px] font-bold text-[var(--c-ink)] mt-2">{tr(label)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* ---- the conversation ---- */}
      {messages.length && (assistant || project) ? (
        <div className="flex justify-center pt-1" data-testid="space-chip">
          <span className="text-[12px] font-bold px-3 py-1 rounded-full border border-[var(--c-ln)] bg-[var(--c-surf)] text-[var(--c-ink)]" dir="auto">
            {assistant ? assistant.emoji + " " + tr(assistant.name) : ""}{assistant && project ? " · " : ""}{project ? project.emoji + " " + project.name : ""}</span>
        </div>
      ) : null}
      <div className="space-y-4 pt-2">
        {messages.map((m, idx) => m.role === "user" ? (
          <div key={m.id} className="att-msg flex flex-col items-end">
            {m.images && m.images.length > 1 ? <div className="flex flex-wrap justify-end gap-1.5 mb-1.5 max-w-[80%]">{m.images.map((u, i) => <img key={i} src={u} alt="" className="h-24 rounded-[20px] border border-[var(--c-ln)] object-cover" />)}</div>
              : m.image ? <img src={m.image} alt="" className="max-w-[70%] max-h-56 rounded-[20px] mb-1.5 border border-[var(--c-ln)] object-cover" /> : null}
            {!m.image && m.hadImage ? <span className="mb-1.5 text-[11.5px] text-[var(--c-mut)] px-2.5 py-1 rounded-full border border-[var(--c-ln)]">🖼 {tr("photo (removed to save space)")}</span> : null}
            {m.file ? <span className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--c-surf)] border border-[var(--c-ln)] text-[12.5px] font-semibold text-[var(--c-ink)]"><FileText size={13} className="text-[var(--c-acc)]" />{m.file}</span> : null}
            {m.text ? <div dir="auto" className="max-w-[85%] bg-[var(--c-soft)] text-[var(--c-ink)] rounded-[20px] rounded-ee-[12px] px-4 py-3 text-[15px] whitespace-pre-wrap leading-relaxed">{m.text}</div> : null}
            {!busy ? <button onClick={() => editFrom(idx)} className="mt-0.5 min-h-[32px] text-[11.5px] font-bold text-[var(--c-mut)] hover:text-[var(--c-ink)] flex items-center gap-1 px-1.5"><PenLine size={11} /> {tr("Edit")}</button> : null}
          </div>
        ) : m.actionCard ? (
          <ActionCard key={m.id + ":" + (m.status || "")} msg={m}
            onDo={async (a) => {
              const res = await api.doAction(a);
              if (res.ok) patchMsg(chat.id, m.id, { status: "done", action: a, doneText: res.text });
              else api.flash(res.error || tr("Could not do that"));
            }}
            onCancel={() => patchMsg(chat.id, m.id, { status: "cancelled" })}
            onAnswer={() => {
              const at = messages.findIndex((x) => x.id === m.id);
              const hist = messages.slice(0, Math.max(0, at - 1));
              patchChat(chat.id, (c) => ({ ...c, messages: hist }));
              setTimeout(() => ask(m.askText, { history: hist, noRoute: true }), 0);
            }} />
        ) : m.teachChat ? (
          <div key={m.id} className="rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)] p-4" data-testid="chat-teach"><TeachChat flash={api.flash} /></div>
        ) : m.pw ? (
          <div key={m.id} className="rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)] p-4" data-testid="chat-pw"><PwAnswer ans={m.pw} native={NATIVE} navTo={(x) => { try { window.dispatchEvent(new CustomEvent("attune-open", { detail: { mode: x } })); } catch (e) {} }} /></div>
        ) : m.card ? (
          <div key={m.id} data-testid={"card-" + (m.card.tone || "")} className={`rounded-[20px] border p-4 ${m.card.tone === "rose" ? "border-[var(--c-neg)]/40 bg-[var(--c-neg)]/10" : m.card.tone === "violet" ? "border-[var(--c-acc)]/40 bg-[var(--c-soft)]" : "border-[var(--c-pos)]/40 bg-[var(--c-pos)]/10"}`}>
            <p dir="auto" className="text-[15px] font-extrabold text-[var(--c-ink)] flex items-center gap-2 m-0"><CheckCircle2 size={16} className={m.card.tone === "rose" ? "text-[var(--c-neg)]" : m.card.tone === "violet" ? "text-[var(--c-acc)]" : "text-[var(--c-pos)]"} /> {tr(m.card.title)}</p>
            {m.card.detail ? <p dir="auto" className="text-sm text-[var(--c-ink)] mt-1 whitespace-pre-wrap leading-relaxed">{tr(m.card.detail)}</p> : null}
            {m.card.refs && m.card.refs.length ? <SourceChips refs={m.card.refs} /> : null}
            {(m.card.actions || []).length ? (
              <div className="flex gap-2 mt-3 flex-wrap">
                {m.card.actions.map(([label, act], i) => (
                  <button key={act} onClick={() => cardAction(m, act)}
                    className={`min-h-[44px] text-[13.5px] font-bold px-4 rounded-[12px] ${i === 0 ? "bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] font-extrabold" : "border border-[var(--c-ln)] bg-[var(--c-surf)] text-[var(--c-ink)] hover:border-[var(--c-acc)]"}`}>{tr(label)}</button>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          // v7.4 (Gemini's Area 3): an answer sits in a quiet card — its checks as pills on top, the text, then the actions
          <div key={m.id} className={"group att-msg" + (m.text && !m.streaming ? " rounded-[20px] bg-[var(--c-surf)] border border-[var(--c-ln)] px-4 pt-3.5 pb-2 shadow-[0_2px_10px_rgba(0,0,0,0.05)]" : "")} data-testid="chat-answer">
            {m.thinking ? (
              <div className="mb-2">
                <button onClick={() => setOpenThought((o) => ({ ...o, [m.id]: !o[m.id] }))} className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--c-mut)] min-h-[30px] px-2.5 rounded-full border border-[var(--c-ln)] bg-[var(--c-surf-2)]">
                  <Brain size={13} className={m.streaming && !m.text ? "text-[var(--c-acc)] animate-pulse" : ""} />
                  {m.streaming && !m.text ? tr("Thinking…") : "Thought" + (m.secs ? " for " + m.secs + " s" : "")}
                  <ChevronDown size={13} className={openThought[m.id] ? "rotate-180" : ""} />
                </button>
                {(openThought[m.id] || (m.streaming && !m.text)) ? (
                  <p dir="auto" className="mt-1.5 ps-3 border-s-2 border-[var(--c-ln)] text-[12px] text-[var(--c-mut)] whitespace-pre-wrap leading-relaxed" data-testid="thinking-text">
                    {openThought[m.id] ? m.thinking : lastLines(m.thinking, 6)}</p>
                ) : null}
              </div>
            ) : null}
            {m.streaming && !m.text && !m.thinking ? (
              <div className="flex items-center gap-2 text-sm text-[var(--c-acc)] py-1" data-testid="phase"><Loader2 size={15} className="animate-spin shrink-0" /> <span className="min-w-0">{m.phase || tr("Reading…")}</span> <Elapsed /></div>
            ) : null}
            {m.fromMine && m.fromMine.length && !m.streaming ? <div data-testid="from-mine-wrap"><p className="text-[11.5px] text-[var(--c-mut)] m-0 mt-1" data-testid="from-mine" dir="auto">{m.fromMine.map((x) => tr("From your {w}: {t}", { w: tr(x.where), t: x.title })).join(" · ")}</p>
              {m.fromMine.some((x) => x.id) ? <SourceChips refs={m.fromMine.filter((x) => x.id).map((x) => ({ src: "memory", id: String(x.id), what: x.title, via: true }))} /> : null}</div> : null}
            {m.webImages && m.webImages.length && !m.streaming ? (   /* v6.12: pictures from the pages read, like Gemini — tap opens the page */
              <div className="flex gap-1.5 overflow-x-auto mb-2 -mx-1 px-1" data-testid="web-images">
                {m.webImages.map((w, i) => <a key={i} href={w.url} target="_blank" rel="noopener noreferrer" className="shrink-0"><img src={w.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.parentElement.style.display = "none"; }} className="h-24 w-32 object-cover rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)]" /></a>)}
              </div>) : null}
            {m.text ? <Md text={m.text + (m.streaming ? " ▍" : "")} sources={m.sources} /> : null}
            {m.calc ? (
              <div className="flex items-center gap-2 mt-1.5 text-[11px] text-[var(--c-mut)]" data-testid="calc-note">
                <span>⚡ {tr("Worked out on the phone — exact, instant, no model")}</span>
                <button onClick={() => { const at = messages.findIndex((x) => x.id === m.id); const hist = messages.slice(0, Math.max(0, at - 1));
                  patchChat(chat.id, (c) => ({ ...c, messages: hist })); setTimeout(() => ask(m.askText, { history: hist, noRoute: true }), 0); }}
                  className="ms-auto underline underline-offset-2">{tr("Ask the model")}</button>
              </div>
            ) : null}
            {m.verified ? (
              <div className="mt-1.5 text-[11px]" data-testid="verified">
                <button onClick={() => setOpenThought((o) => ({ ...o, ["v" + m.id]: !o["v" + m.id] }))} className="text-[var(--c-pos)] inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-full border border-[var(--c-pos)]/40 bg-[var(--c-pos)]/10 font-extrabold">
                  <CheckCircle2 size={12} />{tr("Checked by running code on this phone")} <ChevronDown size={11} className={openThought["v" + m.id] ? "rotate-180" : ""} /></button>
                {openThought["v" + m.id] ? <Md text={"```python\n" + m.verified.code + "\n```\n\n" + tr("It printed:") + "\n```\n" + String(m.verified.output || "").trim() + "\n```"} /> : null}
              </div>
            ) : null}
            {m.fromPhotoTable && !m.streaming ? <p className="mt-1 text-[11px] text-[var(--c-warn)]" data-testid="photo-table-note">⚠ {tr("Numbers read from a photo — check them against the original before you rely on them")}</p> : null}
            {m.unsourced ?<p className="mt-1 text-[11px] text-[var(--c-warn)]" data-testid="unsourced">⚠ {tr("Not found in the sources")}: {m.unsourced.join(", ")}</p> : null}
            {m.deep && !m.streaming ? <p className="mt-1 text-[11px] text-[var(--c-acc)]" data-testid="deep-tag">{tr("Deep answer")}{m.deep ? " · " + m.deep : ""}</p> : null}
            {m.fixedSlip ? <p className="mt-1 text-[11px] text-[var(--c-acc)]" data-testid="slip-fixed">{tr("The first answer had a wrong sum — re-done by running code")}</p> : null}
            {m.slips && !m.fixedSlip ? <p className="mt-1 text-[11px] text-[var(--c-warn)]" data-testid="slip-note">⚠ {tr("Check this sum")}: {m.slips[0].expr} → {Number(m.slips[0].right.toFixed(4)).toLocaleString("en-US")}</p> : null}
            {m.rules ? (
              <p className={"mt-1.5 text-[11px] flex items-center gap-1 " + (m.rules.broken.length ? "text-[var(--c-warn)]" : "text-[var(--c-pos)]")} data-testid="rules-checked"><CheckCircle2 size={12} />
                {m.rules.broken.length ? tr("Rules checked — still off: {what}", { what: m.rules.broken[0] }) : tr("Rules checked by the phone: all followed")}</p>
            ) : null}
            {m.reasoned ? (
              <p className="mt-1.5 text-[11px] text-[var(--c-pos)] flex items-center gap-1" data-testid="reasoned"><CheckCircle2 size={12} />
                {m.reasoned.checked === "corrected" ? tr("Checked — the reviewer fixed a mistake") : m.reasoned.checked === "judged" ? tr("{n} tries disagreed — weighed and checked", { n: m.reasoned.total })
                  : tr("{v} of {n} tries agreed · checked", { v: m.reasoned.votes, n: m.reasoned.total })}</p>
            ) : null}
            {m.reviewed ? (
              <div className="mt-1.5 text-[11px]" data-testid="reviewed">
                <button onClick={() => setOpenThought((o) => ({ ...o, ["r" + m.id]: !o["r" + m.id] }))} className="text-[var(--c-pos)] flex items-center gap-1">
                  <CheckCircle2 size={12} />{m.reviewed.problems.length ? tr("Reviewed by an expert pass · {n} improvements", { n: m.reviewed.problems.length }) : tr("Reviewed by an expert pass")}
                  {m.reviewed.problems.length ? <ChevronDown size={11} className={openThought["r" + m.id] ? "rotate-180" : ""} /> : null}</button>
                {openThought["r" + m.id] && m.reviewed.problems.length ? <ul className="mt-1 ms-4 list-disc text-[var(--c-mut)]">{m.reviewed.problems.map((x, i) => <li key={i}>{x}</li>)}</ul> : null}
              </div>
            ) : null}
            {m.computed ? (
              <div className="mt-1.5 text-[11px]" data-testid="computed">
                <button onClick={() => setOpenThought((o) => ({ ...o, ["c" + m.id]: !o["c" + m.id] }))} className="text-[var(--c-pos)] flex items-center gap-1">
                  <CheckCircle2 size={12} />{tr("Computed from {f} on this phone", { f: m.computed.file })} <ChevronDown size={11} className={openThought["c" + m.id] ? "rotate-180" : ""} /></button>
                {openThought["c" + m.id] ? <Md text={"```python\n" + m.computed.code + "\n```\n\n" + tr("It printed:") + "\n```\n" + String(m.computed.output || "").trim() + "\n```"} /> : null}
              </div>
            ) : null}
            {m.fileNote ? <p className="mt-1 text-[11px] text-[var(--c-warn)]">{tr(m.fileNote)}</p> : null}
            {m.learnedUsed ? <p className="mt-1 text-[11px] text-[var(--c-acc)]" data-testid="learned-used">{tr("Used {n} of your corrections", { n: m.learnedUsed })}</p> : null}
            {(() => {
              // v5.14: a web page, program or long document in the answer opens
              // as an artifact — full screen, saved with versions, shared as a file.
              const art = !m.streaming && m.text ? detectArtifact(m.text) : null;
              if (!art) return null;
              const kindLabel = art.kind === "html" ? tr("Web page") : art.kind === "doc" ? tr("Document") : tr("Program");
              return (
                <button data-testid="artifact-card" onClick={() => window.dispatchEvent(new CustomEvent("attune-artifact", { detail: { ...art, chatId: chat && chat.id, projectId: (chat && chat.projectId) || "" } }))}
                  className="mt-2 w-full min-h-[64px] flex items-center gap-3 rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)] p-3.5 text-start hover:border-[var(--c-acc)] active:border-[var(--c-acc)]">
                  <span className="w-10 h-10 shrink-0 rounded-[12px] bg-[var(--c-soft)] flex items-center justify-center text-lg">{art.kind === "html" ? "🌐" : art.kind === "doc" ? "📄" : "⌨️"}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14.5px] font-extrabold text-[var(--c-ink)] truncate" dir="auto">{art.title}</span>
                    <span className="block text-[12px] text-[var(--c-mut)]">{kindLabel} · {tr("tap to open full screen")}</span>
                  </span>
                  <Maximize2 size={16} className="text-[var(--c-acc)] shrink-0" />
                </button>
              );
            })()}
            {m.codeCheck ? (
              <p className={`mt-1.5 text-[11px] flex items-center gap-1 ${m.codeCheck.ok ? "text-[var(--c-pos)]" : "text-[var(--c-warn)]"}`} data-testid="code-check">
                <CheckCircle2 size={12} />{m.codeCheck.ok ? (m.codeCheck.tests ? tr("Tested on this phone: {n} passed", { n: m.codeCheck.tests }) : tr("Ran on this phone")) : tr("Not passing yet")}
                {m.codeCheck.rounds ? " · " + tr("fixed {n}×", { n: m.codeCheck.rounds }) : ""}</p>
            ) : null}
            {m.error ? <p className="text-sm text-[var(--c-warn)] mt-1">{m.error}</p> : null}
            {toPack && toPack.id === m.id ? (
              <div className="mt-2 rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)] p-4 space-y-2.5" data-testid="teach-to-pack-sheet">
                <p className="text-[15px] font-extrabold text-[var(--c-ink)] m-0">{tr("Save this chat in a pack")}</p>
                <p className="text-[11.5px] text-[var(--c-mut)]">{tr("The model will read it when it answers — your questions and its answers, kept together.")}</p>
                {toPack.packs.map((p) => (
                  <button key={p.name} className="w-full text-start px-3.5 min-h-[44px] rounded-[12px] border border-[var(--c-ln)] bg-[var(--c-bg)] text-[13.5px] font-bold text-[var(--c-ink)] hover:border-[var(--c-acc)]" dir="auto" data-testid="teach-to-pack-pick"
                    onClick={async () => { const c = chats.find((x) => x.id === activeId); if (!c) return; const r = await api.knowledge.teachChat(c, p.name); setToPack(null); api.flash(tr("Saved in “{n}” ({p} passages)", { n: p.name, p: r.passages })); }}>{p.name}</button>))}
                <div className="flex gap-2">
                  <input value={toPack.name} onChange={(e) => setToPack({ ...toPack, name: e.target.value })} placeholder={tr("New pack…")} dir="auto" data-testid="teach-to-pack-new"
                    className="flex-1 min-w-0 min-h-[44px] rounded-[12px] bg-[var(--c-bg)] border border-[var(--c-ln)] px-3.5 text-[15px] font-semibold text-[var(--c-ink)] placeholder:text-[var(--c-mut)] focus:outline-none focus:border-[var(--c-acc)]" />
                  <button className="min-h-[44px] px-4 rounded-[12px] bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] text-[13.5px] font-extrabold disabled:opacity-40" disabled={!toPack.name.trim()} data-testid="teach-to-pack-save"
                    onClick={async () => { const c = chats.find((x) => x.id === activeId); if (!c) return; const n = toPack.name.trim(); const r = await api.knowledge.teachChat(c, n); setToPack(null); api.flash(tr("Saved in “{n}” ({p} passages)", { n, p: r.passages })); }}>{tr("Save")}</button>
                </div>
              </div>) : null}
            {teaching && teaching.id === m.id ? (
              <div className="mt-2 rounded-[20px] border border-[var(--c-acc)]/40 bg-[var(--c-soft)] p-4" data-testid="teach-form">
                <p className="text-[13px] font-semibold text-[var(--c-acc)] m-0">{tr("What should it have said? Attune double-checks your correction first, and learns it only if it holds up.")}</p>
                <textarea value={teaching.corrected} onChange={(e) => setTeaching({ ...teaching, corrected: e.target.value })} rows={3} dir="auto" data-testid="teach-right"
                  placeholder={tr("The right answer")} className="w-full mt-2.5 bg-[var(--c-bg)] border border-[var(--c-ln)] rounded-[12px] px-3.5 py-2.5 text-[15px] text-[var(--c-ink)] placeholder:text-[var(--c-mut)] focus:outline-none focus:border-[var(--c-acc)]" />
                <input value={teaching.note} onChange={(e) => setTeaching({ ...teaching, note: e.target.value })} dir="auto" data-testid="teach-why"
                  placeholder={tr("Why (optional) — e.g. “the marble falls out when the glass is turned over”")} className="w-full mt-2 min-h-[44px] bg-[var(--c-bg)] border border-[var(--c-ln)] rounded-[12px] px-3.5 text-[14px] text-[var(--c-ink)] placeholder:text-[var(--c-mut)] focus:outline-none focus:border-[var(--c-acc)]" />
                {teaching.result ? (() => { const r = teaching.result; const tone = r.verdict === "wrong" ? "amber" : r.verdict === "partly" ? "sky" : "slate";
                  const label = { wrong: "Checked — I don't think the correction is right", partly: "Checked — your correction is partly right", unsure: "Couldn't confirm your correction" }[r.verdict] || "Checked";
                  return (
                  <div className={`mt-2.5 rounded-[20px] border p-3 text-[13px] ${tone === "amber" ? "border-[var(--c-warn)]/40 bg-[var(--c-warn)]/10 text-[var(--c-warn)]" : tone === "sky" ? "border-[var(--c-acc)]/40 bg-[var(--c-soft)] text-[var(--c-acc)]" : "border-[var(--c-ln)] bg-[var(--c-surf-2)] text-[var(--c-ink)]"}`} data-testid="teach-verdict">
                    <p className="font-extrabold m-0">{tr(label)}{r.how === "computed" ? " · " + tr("computed on this phone") : ""}</p>
                    {r.reason ? <p className="mt-1" dir="auto">{r.reason}</p> : null}
                    {r.answer && r.verdict !== "unsure" ? <p className="mt-1" dir="auto"><span className="text-[var(--c-mut)]">{tr("Checked answer")}: </span><b>{r.answer}</b></p> : null}
                    <div className="flex flex-wrap gap-2 mt-2">
                      {r.verdict === "partly" && r.answer ? <button data-testid="teach-save-checked" className="min-h-[44px] px-4 rounded-[12px] bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] text-[13px] font-extrabold"
                        onClick={() => saveTeach(m, idx, r.answer, r.reason, r.verdict)}>{tr("Learn the checked answer")}</button> : null}
                      <button data-testid="teach-force" className="min-h-[44px] px-3.5 rounded-[12px] border border-[var(--c-ln)] bg-[var(--c-surf)] text-[var(--c-ink)] text-[13px] font-bold"
                        onClick={() => saveTeach(m, idx, teaching.corrected.trim(), teaching.note.trim(), "kept")}>{tr("I'm sure — learn mine anyway")}</button>
                      <button onClick={() => setTeaching({ ...teaching, result: null })} className="min-h-[44px] px-3.5 rounded-[12px] border border-[var(--c-ln)] bg-[var(--c-surf)] text-[var(--c-ink)] text-[13px] font-bold">{tr("Edit my correction")}</button>
                    </div>
                  </div>); })() : (
                <div className="flex flex-wrap gap-2 mt-2.5 items-center">
                  <button disabled={!teaching.corrected.trim() || teaching.checking} data-testid="teach-save" className="min-h-[44px] px-4 rounded-[12px] bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] text-[13px] font-extrabold disabled:opacity-40"
                    onClick={() => checkTeach(m, idx)}>{teaching.checking ? tr("Checking…") : tr("Check & teach")}</button>
                  <button onClick={() => setTeaching(null)} className="min-h-[44px] px-3.5 rounded-[12px] border border-[var(--c-ln)] bg-[var(--c-surf)] text-[var(--c-ink)] text-[13px] font-bold">{tr("Cancel")}</button>
                  {teaching.checking ? <span className="text-[11px] text-[var(--c-acc)]" data-testid="teach-step">{teaching.step || tr("Double-checking your correction…")}</span> : null}
                </div>)}
              </div>
            ) : null}
            {m.kchips && m.kchips.length ? (
              <div className="mt-2" data-testid="kn-chips">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[var(--c-mut)]">{tr("Sources")}:</span>
                  {m.kchips.map((c, i) => <button key={i} onClick={() => setOpenThought((o) => ({ ...o, ["kn" + m.id]: o["kn" + m.id] === i + 1 ? 0 : i + 1 }))} data-testid="kn-chip" dir="auto"
                    className="max-w-[14rem] truncate px-2.5 py-1 rounded-full bg-[var(--c-soft)] text-[var(--c-acc)] text-[12px] font-bold">{c.title || tr("Note")}{c.page ? " · " + tr("p. {p}", { p: c.page }) : ""}</button>)}
                </div>
                {m.kchips.some((c) => c.note) ? <p className="mt-1 text-[11.5px] text-[var(--c-warn)]" data-testid="kn-notice">{tr(m.kchips.find((c) => c.note).note)}</p> : null}
                {openThought["kn" + m.id] && m.kchips[openThought["kn" + m.id] - 1] ? <p className="mt-1 text-[12px] text-[var(--c-mut)] border-s-2 border-[var(--c-acc)]/40 ps-2 whitespace-pre-wrap" dir="auto" data-testid="kn-passage">{m.kchips[openThought["kn" + m.id] - 1].text}</p> : null}
              </div>
            ) : null}
            {m.sources && m.sources.length ? (
              <div className="mt-2 space-y-1">
                <p className="text-[11px] text-[var(--c-mut)]">{tr("Sources")}{m.via ? " · via " + m.via : ""}{m.research ? " · " + (m.research.fast ? tr("read {p} pages", { p: m.research.pages }) : tr("read {p} pages one by one, facts from {n}", { p: m.research.pages, n: m.research.withFacts })) : ""}{m.research && m.research.searches > 1 ? " · " + tr("{s} searches", { s: m.research.searches }) : ""}{m.research && m.research.confirmed ? " · " + tr("{c} facts confirmed by 2+ sites", { c: m.research.confirmed }) : ""}</p>
                {m.sources.map((h, i) => { let host = ""; try { host = new URL(h.url).hostname.replace(/^www\./, ""); } catch (e) {}
                  return <a key={i} href={h.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[12px] min-w-0" data-testid="source">
                    <span className="shrink-0 inline-flex items-center justify-center min-w-[1.25rem] h-[1.1rem] px-1 rounded-full bg-[var(--c-soft)] border border-[var(--c-acc)]/40 text-[10px] text-[var(--c-acc)]">{i + 1}</span>
                    {host ? <span className="shrink-0 text-[var(--c-ink)] font-bold">{host}</span> : null}
                    <span className="truncate text-[var(--c-acc)]">{tr(h.title)}</span></a>; })}
                {/* v5.31 — like Gemini's research panel: what it searched and what it read */}
                {m.research && m.research.log ? (
                  <div className="mt-1" data-testid="research-log">
                    <button onClick={() => setOpenThought((o) => ({ ...o, ["rs" + m.id]: !o["rs" + m.id] }))} className="text-[11px] text-[var(--c-mut)] flex items-center gap-1">
                      <Globe size={11} />{tr("How I researched")} <ChevronDown size={11} className={openThought["rs" + m.id] ? "rotate-180" : ""} /></button>
                    {openThought["rs" + m.id] ? (
                      <div className="mt-1 ms-4 text-[11px] text-[var(--c-mut)] space-y-1">
                        <p className="text-[var(--c-ink)]">{tr("Searched")}:</p>
                        <ul className="list-disc ms-4">{m.research.log.queries.map((q, i) => <li key={i} dir="auto">{q}</li>)}</ul>
                        <p className="text-[var(--c-ink)] pt-1">{tr("Read {n} pages", { n: m.research.log.read.length })}:</p>
                        <ul className="list-disc ms-4">{m.research.log.read.map((r, i) => <li key={i} className="truncate" dir="auto">{r.title}</li>)}</ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
            {!m.streaming && m.text ? (
              <div className="flex flex-wrap items-center gap-0 mt-1 -ms-2.5 text-[var(--c-mut)]">
                <button onClick={() => { try { navigator.clipboard.writeText(m.text); } catch (e) {} api.flash(tr("Copied")); }} className="w-11 h-11 grid place-items-center rounded-full hover:bg-[var(--c-surf-2)] hover:text-[var(--c-ink)]" title={tr("Copy")}><Copy size={15} /></button>
                <button onClick={() => regenerate(idx)} className="w-11 h-11 grid place-items-center rounded-full hover:bg-[var(--c-surf-2)] hover:text-[var(--c-ink)]" title={tr("Regenerate")} disabled={busy}><RefreshCw size={15} /></button>
                <button onClick={() => speak(m)} className={`w-11 h-11 grid place-items-center rounded-full hover:bg-[var(--c-surf-2)] hover:text-[var(--c-ink)] ${speakingId === m.id ? "text-[var(--c-acc)]" : ""}`} title={tr("Read aloud")}><Volume2 size={15} /></button>
                <button onClick={() => share(m)} className="w-11 h-11 grid place-items-center rounded-full hover:bg-[var(--c-surf-2)] hover:text-[var(--c-ink)]" title={tr("Share")}><Share2 size={15} /></button>
                <button onClick={() => { api.remember({ kind: "note", title: m.text.slice(0, 60), text: m.text, output: "", tags: ["saved"] }); api.flash(tr("Saved to Memory")); }} className="w-11 h-11 grid place-items-center rounded-full hover:bg-[var(--c-surf-2)] hover:text-[var(--c-ink)]" title={tr("Save to Memory")}><Save size={15} /></button>
                {api.knowledge && api.knowledge.teachChat ? <button data-testid="teach-to-pack" className="w-11 h-11 grid place-items-center rounded-full hover:bg-[var(--c-surf-2)] hover:text-[var(--c-ink)]" title={tr("Teach this to my model")} aria-label={tr("Teach this to my model")}
                  onClick={async () => setToPack(toPack && toPack.id === m.id ? null : { id: m.id, packs: await api.knowledge.myPacks(), name: "" })}><GraduationCap size={15} /></button> : null}
                {api.teach ? <button onClick={() => setTeaching(teaching && teaching.id === m.id ? null : { id: m.id, corrected: "", note: "" })} data-testid="teach"
                  className={`w-11 h-11 grid place-items-center rounded-full hover:bg-[var(--c-surf-2)] hover:text-[var(--c-ink)] ${m.taught ? "text-[var(--c-acc)]" : ""}`} title={tr("Wrong? Teach the right answer")}><ThumbsDown size={15} /></button> : null}
                <button onClick={() => setReporting(reporting && reporting.id === m.id ? null : { id: m.id })} data-testid="report-answer" className="w-11 h-11 grid place-items-center rounded-full hover:bg-[var(--c-surf-2)] hover:text-[var(--c-ink)]" title={tr("Report this answer")} aria-label={tr("Report this answer")}><AlertTriangle size={15} /></button>
                {sourceLine(m, tr) ? <span className="text-[10px] text-[var(--c-mut)] ms-1 truncate" data-testid="answer-source" dir="auto">{sourceLine(m, tr)}</span> : null}
                {m.stats && m.stats.tps && !(m.stats.tokens && m.stats.tokens < 16) ? <span className="text-[10px] text-[var(--c-mut)] ms-1">{m.stats.tps} {tr("tokens/s")}</span> : null}
                {m.stats && m.stats.cut ? <span className="text-[10px] text-[var(--c-warn)] ms-1" data-testid="cut-note">{tr("long answer — tap Continue")}</span> : null}
                {m.stats && m.stats.looped ?<span className="text-[10px] text-[var(--c-warn)] ms-1" data-testid="loop-note">{tr("stopped a repeat")}</span> : null}
                {m.stats && m.stats.tps != null && m.stats.tps < 3 && !(m.stats.tokens && m.stats.tokens < 40) && !m.image && api.openSpeed ? (
                  <button onClick={api.openSpeed} className="text-[10px] text-[var(--c-warn)] underline underline-offset-2 ms-1" data-testid="slow-hint">{tr("unusually slow — why?")}</button>) : null}
              </div>
            ) : null}
            {reporting && reporting.id === m.id ? (
              <div className="flex flex-wrap items-center gap-1.5 mt-1" data-testid="report-reasons">
                <span className="text-[12px] text-[var(--c-mut)]">{tr("What's wrong with it?")}</span>
                {[["offensive", "Offensive or hateful"], ["harmful", "Harmful or dangerous"], ["sexual", "Sexual content"], ["false", "False or misleading"], ["other", "Something else"]].map(([k, l]) =>
                  <button key={k} onClick={() => sendReport(m, k)} className="min-h-[36px] px-3 rounded-full border border-[var(--c-ln)] text-[12.5px]" data-testid={"report-" + k}>{tr(l)}</button>)}
              </div>
            ) : null}
          </div>
        ))}
        {/* v10.9.9 A3: the question is on the screen the moment Send is tapped — before Attune reads it (on a full phone that took 2 s) */}
        {pendingQ ? <div className="att-msg flex flex-col items-end" data-testid="chat-pending-q">
          <div dir="auto" className="max-w-[85%] bg-[var(--c-soft)] text-[var(--c-ink)] rounded-[20px] rounded-ee-[12px] px-4 py-3 text-[15px] whitespace-pre-wrap leading-relaxed">{pendingQ}</div></div> : null}

        {/* next step, one tap */}
        {queued.length ? (
          <div className="flex flex-col items-end gap-1.5" data-testid="queued">
            {queued.map((q) => (
              <div key={q.id} className="max-w-[85%] flex flex-col items-end">
                <div dir="auto" className="bg-[var(--c-surf)] border border-dashed border-[var(--c-ln)] text-[var(--c-ink)] rounded-[20px] rounded-ee-[12px] px-4 py-2.5 text-[15px] whitespace-pre-wrap">{q.text}</div>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-[var(--c-mut)]">
                  <span>{tr("Waiting — read when this answer is done")}</span>
                  <button onClick={() => { const all = queued.map((x) => x.text).join("\n\n"); setQueued([]); ask(all, { queuedDuring: true, now: true }); }} className="min-h-[36px] px-1 font-bold text-[var(--c-acc)]" data-testid="queued-now">{tr("Send now")}</button>
                  <button onClick={() => setQueued((l) => l.filter((x) => x.id !== q.id))} className="w-9 h-9 grid place-items-center rounded-full hover:bg-[var(--c-surf-2)]" title={tr("Remove")}><X size={12} /></button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {!busy && lastAi && lastAi === messages[messages.length - 1] && lastAi.text && !lastAi.error ? (
          <div className="att-chips flex gap-1.5 overflow-x-auto pb-1" style={chipFade()}>
            {(() => { const u = messages[messages.length - 2]; return u && u.image ? (
              <button onClick={() => api.photoToMoney(u.image)} className="shrink-0 min-h-[40px] text-[13px] font-bold px-4 py-2 rounded-full border border-[var(--c-pos)]/40 text-[var(--c-pos)] bg-[var(--c-pos)]/10">{tr("💳 Add to Money")}</button>
            ) : null; })()}
            {lastAi.stats && lastAi.stats.cut ? (
              <button onClick={() => continueAnswer(messages.length - 1)} data-testid="continue"
                className="shrink-0 min-h-[40px] text-[13px] font-bold px-4 py-2 rounded-full border border-[var(--c-acc)] text-[var(--c-acc)] bg-[var(--c-soft)] font-medium">{tr("Continue ▸")}</button>
            ) : null}
            {(() => { const u = messages[messages.length - 2];
              return !api.webOn && !(lastAi.sources && lastAi.sources.length) && u && u.role === "user" && needsWeb(u.text) ? (
                <button onClick={() => ask(u.text, { web: true })} data-testid="search-web-chip"
                  className="shrink-0 min-h-[40px] text-[13px] font-bold px-4 py-2 rounded-full border border-[var(--c-acc)]/40 text-[var(--c-acc)] bg-[var(--c-soft)]">{tr("🌐 Search the web for this")}</button>
              ) : null; })()}
            {(() => { const u = messages[messages.length - 2], w = u && u.role === "user" && api.openSlides ? wantsDoc(u.text) : null;
              return w ? (
                <button onClick={() => api.openSlides(u.text, w)} data-testid="slides-chip"
                  className="shrink-0 min-h-[40px] text-[13px] font-bold px-4 py-2 rounded-full border border-[var(--c-warn)]/40 text-[var(--c-warn)] bg-[var(--c-warn)]/10">{tr(w === "deck" ? "📊 Make it a PowerPoint" : "📄 Make it a Word / PDF report")}</button>
              ) : null; })()}
            {(() => { const u = messages[messages.length - 2];
              return u && u.role === "user" && api.openFit && looksLikeFoodLog(u.text) ? (
                <button onClick={() => api.openFit(u.text)} data-testid="fit-chip"
                  className="shrink-0 min-h-[40px] text-[13px] font-bold px-4 py-2 rounded-full border border-[var(--c-pos)]/40 text-[var(--c-pos)] bg-[var(--c-pos)]/10">{tr("🍽 Log it in Fit & Food")}</button>
              ) : null; })()}
            {followUps(lastAi, messages[messages.length - 2]).map(([label, prompt]) => (
              <button key={label} onClick={() => ask(prompt)} className="shrink-0 min-h-[40px] text-[13px] font-bold px-4 py-2 rounded-full border border-[var(--c-ln)] text-[var(--c-ink)] active:border-[var(--c-acc)]">{tr(label)}</button>
            ))}
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {/* ---- jump to the newest words ---- */}
      {!following && messages.length ? (
        <button onClick={() => { stickRef.current = true; setFollowing(true); lastAuto.current = Date.now() + 600; try { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }); } catch (e) { toBottom(); } }} data-testid="jump-bottom"
          className="fixed z-40 end-4 w-11 h-11 rounded-full bg-[var(--c-surf)] border border-[var(--c-ln)] text-[var(--c-ink)] shadow-[0_2px_10px_rgba(0,0,0,0.12)] flex items-center justify-center"
          style={{ bottom: typing ? "calc(118px + env(safe-area-inset-bottom))" : "calc(" + (padB + 4) + "px + env(safe-area-inset-bottom))" }} title={tr("Newest")}><ChevronDown size={18} /></button>
      ) : null}

      {/* ---- composer, pinned above the bottom bar (or at the very bottom
           while typing — the bottom bar steps aside for the keyboard) ---- */}
      <div ref={composerRef} className={`att-shift fixed start-0 end-0 ${typing ? "z-[60]" : "z-40"} px-3 pb-2 pt-2 bg-gradient-to-t from-[var(--c-bg)] via-[var(--c-bg)] to-transparent`} data-testid="composer"
        style={{ bottom: typing ? "env(safe-area-inset-bottom)" : "calc(var(--nav-h, 58px) + env(safe-area-inset-bottom))" }}>
        {/* v7.4 (Gemini's Area 3): the "/" list opens above the box only while "/" is typed — a command fills the box, an app opens */}
        {MINIMAL && /^\/\S*$/.test(text) ? <div className="max-w-2xl mx-auto mb-2 calm bg-transparent! max-h-[46vh] overflow-y-auto att-scroll rounded-[20px] shadow-[0_6px_24px_rgba(0,0,0,0.18)]" data-testid="chat-slash"><SlashMenu text={text}
          onPick={(c) => { if (c.group === "open") { setText(""); window.dispatchEvent(new CustomEvent("attune-open", { detail: { mode: c.app } })); } else { setText("/" + (getLang() === "ar" ? c.ar[0] : c.id) + " "); setTimeout(() => taRef.current && taRef.current.focus(), 30); } }} /></div> : null}
        <div className="max-w-2xl mx-auto bg-[var(--c-surf)] border border-[var(--c-ln)] rounded-[20px] p-2 shadow-[0_4px_18px_rgba(0,0,0,0.10)] focus-within:border-[var(--c-acc)] transition-colors duration-150">
          {files.length ? (
            <div className="flex flex-wrap gap-1.5 mb-2 ms-1">
              {files.map((f, i) => (
                <div key={i} className="inline-flex items-center gap-1.5 ps-3 pe-1 min-h-[36px] rounded-full bg-[var(--c-bg)] border border-[var(--c-ln)] text-[12.5px] font-semibold text-[var(--c-ink)]" data-testid="attached">
                  <FileText size={13} className="text-[var(--c-acc)]" /><span className="max-w-[160px] truncate">{f.name}</span>
                  {api.openPdfChat && f.file && /\.(pdf|docx|pptx|odt|epub|html?|rtf)$/i.test(f.name) ? <button onClick={() => { const ff = f.file; setFiles((x) => x.filter((_, j) => j !== i)); api.openPdfChat(ff); }} className="px-1 font-bold text-[var(--c-acc)]" data-testid="attached-read">{tr("Read")}</button> : null}
                  <button onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} className="w-8 h-8 grid place-items-center rounded-full text-[var(--c-mut)] hover:text-[var(--c-ink)]" aria-label={tr("Remove")}><X size={12} /></button>
                </div>))}
            </div>
          ) : null}
          {photos.length ? (
            <div className="flex flex-wrap gap-2 mb-2 ms-1" data-testid="attached-photos">
              {photos.map((p, i) => (
                <div key={i} className="relative inline-block">
                  <img src={p.url} alt="" className="h-16 rounded-[12px] border border-[var(--c-ln)]" />
                  {photos.length > 1 ? <span className="absolute bottom-0.5 start-0.5 bg-[var(--c-neg)] text-[var(--c-on-acc)] text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">{i + 1}</span> : null}
                  <button onClick={() => setPhotos((x) => x.filter((_, j) => j !== i))} className="absolute -top-2 -end-2 bg-[var(--c-surf)] border border-[var(--c-ln)] rounded-full p-1 text-[var(--c-ink)] shadow-sm"><X size={13} /></button>
                </div>))}
            </div>
          ) : null}
          <textarea ref={taRef} value={text} onChange={(e) => setText(e.target.value)} rows={1} dir="auto" data-testid="chat-input"
            onInput={(e) => { const v = e.currentTarget.value; if (v !== text) setText(v); }}
            // Pasted text: some Android keyboards paste without a normal input
            // event — read the box again right after, so it shows at once.
            onPaste={() => { setTimeout(() => { const el = taRef.current; if (el) setText(el.value); }, 0); setTimeout(() => { const el = taRef.current; if (el) setText(el.value); }, 120); }}
            onFocus={() => { warmNow(); setTyping(true); document.documentElement.classList.add("att-typing"); setTimeout(() => { try { taRef.current.scrollIntoView({ block: "nearest" }); } catch (e) {} }, 250); }}
            // (after a moment: a tap on Send closes the keyboard first, and the
            // text box must not move away from under the finger before the tap lands)
            onBlur={() => { setTimeout(() => { if (document.activeElement !== taRef.current) { setTyping(false); document.documentElement.classList.remove("att-typing"); } }, 300); }}
            onKeyDown={(e) => { if (enterSends(e)) { e.preventDefault(); ask(); } }}
            placeholder={listening ? tr("Listening…") : tr("Message Attune")}
            className="att-scroll w-full bg-transparent px-2.5 py-2 text-[16px] leading-relaxed text-[var(--c-ink)] placeholder:text-[var(--c-mut)] resize-none focus:outline-none max-h-[180px]" />
          <div className="flex items-center gap-1 relative">
            {/* the file pickers stay mounted; in the minimal layout the "+" menu opens them */}
            <label className={MINIMAL ? "hidden" : "w-11 h-11 grid place-items-center rounded-full text-[var(--c-mut)] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)]"} title={tr("Photo")}>
              <ImagePlus size={19} />
              <input type="file" accept="image/*" multiple className="hidden" id="att-pick-photo" data-testid="attach-photo" onChange={(e) => { pickImages(e.target.files); e.target.value = ""; }} />
            </label>
            <label className={MINIMAL ? "hidden" : "w-11 h-11 grid place-items-center rounded-full text-[var(--c-mut)] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)]"} title={tr("Spreadsheet or document")}>
              <Paperclip size={18} />
              <input type="file" accept=".csv,.tsv,.xlsx,.xlsm,.xls,.json,.txt,.md,.pdf,.docx,.pptx,.odt,.epub,.html,.htm,.rtf" multiple className="hidden" id="att-pick-file" data-testid="attach-file" onChange={(e) => { pickFiles(e.target.files); e.target.value = ""; }} />
            </label>
            {MINIMAL ? (
              <>
                {/* v6.31 minimal (design A, like ChatGPT/Gemini): one "+" holds photo, file, think and web; what is on shows as a chip */}
                <button onClick={() => setPlusOpen((v) => !v)} aria-expanded={plusOpen} aria-label={tr("Add")} data-testid="composer-plus"
                  className={"w-11 h-11 rounded-full flex items-center justify-center border transition-colors duration-150 " + (plusOpen ? "border-[var(--c-acc)] bg-[var(--c-soft)] text-[var(--c-acc)]" : "border-[var(--c-ln)] text-[var(--c-ink)] hover:border-[var(--c-acc)]")}><Plus size={18} /></button>
                {trMode ? <button onClick={() => setTrMode(false)} className="h-9 px-3 rounded-full text-[12.5px] font-extrabold flex items-center gap-1 bg-[var(--c-soft)] text-[var(--c-acc)]" data-testid="chip-translate"><Languages size={13} />{tr("Translate")}<X size={12} /></button> : null}
                {deep ? <button onClick={() => setDeep(false)} className="h-9 px-3 rounded-full text-[12.5px] font-extrabold flex items-center gap-1 bg-[var(--c-soft)] text-[var(--c-acc)]" data-testid="chip-deep"><Sparkles size={13} />{tr("Deep answer")}<X size={12} /></button> : null}
                {think ? <button onClick={() => setThink(false)} className="h-9 px-3 rounded-full text-[12.5px] font-extrabold flex items-center gap-1 bg-[var(--c-soft)] text-[var(--c-acc)]" data-testid="chip-think"><Brain size={13} />{tr("Think")}<X size={12} /></button> : null}
                {api.webOn || api.webAuto ? <button onClick={api.toggleWeb} data-testid="web-toggle" className={"h-9 px-3 rounded-full text-[12.5px] font-extrabold flex items-center gap-1 " + (api.webOn ? "bg-[var(--c-soft)] text-[var(--c-acc)]" : "bg-[var(--c-soft)] text-[var(--c-acc)]")}><Globe size={13} />{webLabel(api)}</button> : null}
                {plusOpen ? createPortal(
                  <div className="calm fixed start-3 bottom-[calc(var(--kb,0px)+7.5rem)] z-[70] pointer-events-auto w-64 rounded-[20px] border border-[var(--c-ln)] bg-[var(--c-surf)]! text-[var(--c-ink)] p-1.5 shadow-[0_6px_24px_rgba(0,0,0,0.18)]" data-testid="composer-menu" onClick={() => setPlusOpen(false)}>
                    <label htmlFor="att-pick-photo" className="flex items-center gap-3 h-11 px-3 rounded-[12px] text-[14px] font-semibold text-[var(--c-ink)] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)] cursor-pointer"><ImagePlus size={17} className="text-[var(--c-mut)]" />{tr("Photo")}</label>
                    <label htmlFor="att-pick-file" className="flex items-center gap-3 h-11 px-3 rounded-[12px] text-[14px] font-semibold text-[var(--c-ink)] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)] cursor-pointer"><Paperclip size={17} className="text-[var(--c-mut)]" />{tr("File")}</label>
                    <button onClick={() => setThink((v) => !v)} className="w-full flex items-center gap-3 h-11 px-3 rounded-[12px] text-[14px] font-semibold text-[var(--c-ink)] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)]" data-testid="menu-think"><Brain size={17} className="text-[var(--c-mut)]" /><span className="flex-1 text-start">{tr("Think first")}</span>{think ? <CheckCircle2 size={15} className="text-[var(--c-acc)]" /> : null}</button>
                    <button onClick={() => setDeep((v) => !v)} className="w-full flex items-center gap-3 h-11 px-3 rounded-[12px] text-[14px] font-semibold text-[var(--c-ink)] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)]" data-testid="menu-deep"><Sparkles size={17} className="text-[var(--c-mut)]" /><span className="flex-1 text-start">{tr("Deep answer")}<span className="block text-[11px] text-[var(--c-mut)]">{tr("Your strongest model, slow and careful")}</span></span>{deep ? <CheckCircle2 size={15} className="text-[var(--c-acc)]" /> : null}</button>
                    <button onClick={api.toggleWeb} className="w-full flex items-center gap-3 h-11 px-3 rounded-[12px] text-[14px] font-semibold text-[var(--c-ink)] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)]" data-testid="menu-web"><Globe size={17} className="text-[var(--c-mut)]" /><span className="flex-1 text-start">{tr("Search the web")}</span><span className="text-[11px] text-[var(--c-mut)]">{api.webOn ? tr("Always") : api.webAuto ? tr("Auto") : tr("Never")}</span></button>
                    <button onClick={() => setTrMode((v) => !v)} className="w-full flex items-center gap-3 h-11 px-3 rounded-[12px] text-[14px] font-semibold text-[var(--c-ink)] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)]" data-testid="menu-translate"><Languages size={17} className="text-[var(--c-mut)]" /><span className="flex-1 text-start">{tr("Translate my messages")}</span>{trMode ? <CheckCircle2 size={15} className="text-[var(--c-acc)]" /> : null}</button>
                  </div>, document.body) : null}
              </>
            ) : (
              <>
            <button onClick={() => setThink((v) => !v)} className={`h-9 px-3 rounded-full text-[12.5px] font-extrabold flex items-center gap-1 border ${think ? "border-transparent bg-[var(--c-soft)] text-[var(--c-acc)]" : "border-[var(--c-ln)] text-[var(--c-mut)]"}`} title={tr("Think first")}>
              <Brain size={14} /> {tr("Think")}</button>
            <button onClick={api.toggleWeb} data-testid="web-toggle" className={`h-9 px-3 rounded-full text-[12.5px] font-extrabold flex items-center gap-1 border ${api.webOn ? "border-transparent bg-[var(--c-soft)] text-[var(--c-acc)]" : api.webAuto ? "border-[var(--c-acc)]/40 text-[var(--c-acc)] bg-[var(--c-soft)]" : "border-[var(--c-ln)] text-[var(--c-mut)]"}`} title={tr("Search the web")}>
              <Globe size={14} /> {webLabel(api)}</button>
              </>
            )}
            <div className="flex-1" />
            {busy && text.trim() ? (
              <button onClick={() => ask()} className="w-11 h-11 rounded-full bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] flex items-center justify-center me-1" title={tr("Send")} data-testid="queue-send"><Send size={17} /></button>
            ) : null}
            {busy ? (
              <button onClick={stop} className="w-11 h-11 rounded-full bg-[var(--c-ink)] text-[var(--g-solid,var(--c-bg))] flex items-center justify-center" title={tr("Stop")}><Square size={15} /></button>
            ) : text.trim() || image || files.length ? (
              <button onClick={() => ask()} className="w-11 h-11 rounded-full bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] flex items-center justify-center" title={tr("Send")}><Send size={17} className="rtl:rotate-180" /></button>
            ) : (
              <>
              {NATIVE && NATIVE.listen && !listening ? <button onClick={() => setCall(true)} className="w-11 h-11 rounded-full flex items-center justify-center bg-[var(--c-soft)] text-[var(--c-acc)]" title={tr("Talk like a phone call")} data-testid="chat-call"><Phone size={17} /></button> : null}
              <button onClick={voice} className={`w-11 h-11 rounded-full flex items-center justify-center ${listening ? "bg-[var(--c-neg)] text-[var(--c-on-acc)] animate-pulse" : "bg-[var(--c-surf-2)] text-[var(--c-ink)]"}`} title={tr("Speak")}><Mic size={18} /></button>
              </>
            )}
          </div>
        </div>
        {/* v6.46 (Ali's screenshot: the call's mic was a half circle under the empty chat): drawn on the page itself, not inside the
            chat column, whose layout clipped the full-screen call */}
        {call ? createPortal(<CallScreen ask={ask} busy={busy} last={[...messages].reverse().find((m) => m.role === "assistant")} api={api} stop={stop}
          tag={voiceTag(detectLang([...messages].reverse().map((m) => m.text).find((t) => detectLang(t) && detectLang(t) !== "en") || "") || (api.prefersArabic() ? "ar" : deviceLang(navigator)), "")}
          close={() => { try { NATIVE.stopSpeaking && NATIVE.stopSpeaking(); NATIVE.stopListening && NATIVE.stopListening(); } catch (e) {} setCall(false); }} />, document.body) : null}
        {/* v6.16c (Ali): like every AI app, a small line that answers can be wrong */}
        <p className="text-center text-[10.5px] leading-tight text-[var(--c-mut)] mt-1 px-2" data-testid="ai-note">{tr("Attune is AI and can make mistakes. Check important info.")}</p>
      </div>
    </div>
  );
}
