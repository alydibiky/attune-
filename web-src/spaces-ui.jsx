/* ---- Spaces screens: Assistants, Projects, Artifacts, Themes (v5.14) ---------------------
   Logic and storage: spaces.js. Chat carries assistantId / projectId on each chat.      */
import { enterSends } from "./keys.js";
import { askConfirm } from "./confirm.jsx";
import { useSubBack, useSticky } from "./backstack.js";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { tr, dateLocale, getLang } from "./i18n.js";
import { Md, loadChats } from "./chat.jsx";
import { brainOf } from "./projectbrain.js";
import { projectDates, projectMoney, projectPeople, moneyWords } from "./projlinks.js";   // v10.1 P1 P2 P3
import { loadDir as loadPeople, labelOf as personLabel } from "./entities.js";
import { openPerson } from "./people-ui.jsx";
import { openOriginal } from "./personpage.js";
import { htmlDoc } from "./sandbox.js";
import { fixMessages, applyFix } from "./code.js";
import {
  loadAssistants, upsertAssistant, deleteAssistant, isBuiltinAssistant,
  loadProjects, upsertProject, deleteProject, EVERY, repeatDue, dueRepeats, markRepeatRun, daysToDue, artifactsFor,
  loadArtifacts, saveArtifact, deleteArtifact, latest, fileNameFor,
  ACCENTS, BACKGROUNDS, PALETTES, loadTheme, saveTheme, applyTheme, newSpaceId,
  rulesFor, setRules, exportAssistant, importAssistant,
  STARTERS, TASK_COLS, taskProgress, addTasks, moveTask, removeTask, OPEN_PROJECT_KEY,
} from "./spaces.js";
import { load as loadUserSkills } from "./userskills.js";
import { PANES, GRID3 } from "./desk.jsx";
import { SplitView, useWide } from "./split-ui.jsx";
import { card as kCard, inp, area, btnP, btnS, label as kLabel, chip } from "./ui-kit.jsx";
import { Plus, X, Trash2, PenLine, Copy, Share2, Download, Save, Loader2, Sparkles, MessageSquare, Maximize2, Wand2, FileText, Check, Brain, Upload, Pin, Eraser, ChevronRight } from "lucide-react";

const card = kCard;
const input = area;
const btnMain = btnP;
const btnGhost = btnS;
const iconBtn = "w-11 h-11 shrink-0 grid place-items-center rounded-[12px] text-[var(--c-mut)] hover:text-[var(--c-ink)] hover:bg-[var(--c-surf-2)]";
const well = "w-11 h-11 shrink-0 rounded-[12px] bg-[var(--c-soft)] flex items-center justify-center";

const wideNow = () => typeof window !== "undefined" && window.innerWidth >= 1024;
function share(native, flash, text) {
  if (native && native.share) { try { native.share(text); return; } catch (e) {} }
  try { navigator.clipboard.writeText(text); flash && flash(tr("Copied")); } catch (e) {}
}

/* ============================== Assistants ============================== */
export function AssistantsPage({ startChat, llm, modelReady, flash }) {
  const [list, setList] = useState(() => loadAssistants());
  const [edit, setEdit] = useState(null);           // assistant being edited/created
  const [drafting, setDrafting] = useState(false);
  const reload = () => setList(loadAssistants());
  useSubBack(!!edit, () => setEdit(null));   // v5.34: Back closes the edit form first
  const [sel, setSel] = useState(null);      // v7.4: the assistant open beside the list (computer)
  // v6.40 (C1): an assistant as one file (with what it learned), and opening one
  const [rulesV, setRulesV] = useState(0);
  const importRef = useRef(null);
  const exportOne = async (a) => {
    const name = String(tr(a.name)).replace(/[^\p{L}\p{N}]+/gu, "-") + ".attune-assistant.json", text = exportAssistant(a);
    try { if (window.__attuneNativeCall) { await window.__attuneNativeCall("saveFile", { name, mime: "application/json", text }); flash && flash(tr("Saved")); return; } } catch (e) { if (/cancel/i.test(String(e && e.message))) return; }
    try { const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); el.download = name; document.body.appendChild(el); el.click(); el.remove(); } catch (e) {}
  };
  const importOne = (f) => { if (!f) return; const r = new FileReader(); r.onload = () => { try { const a = importAssistant(r.result); reload(); flash && flash(tr("{n} added, with what it learned", { n: tr(a.name) })); } catch (e) { flash && flash(tr(e.message)); } }; r.readAsText(f); };

  const draft = async () => {
    if (!llm || !edit.name.trim()) return;
    setDrafting(true);
    try {
      const out = await llm([{ role: "system", content: "You write the standing instructions for a custom AI assistant. Write 4–8 short imperative sentences in English: its expertise, how it should answer (format, depth, language — mention English + Egyptian Arabic technical terms if it suits), what to always do, what never to do. Plain text only, no heading, no quotes." },
        { role: "user", content: `Assistant name: ${edit.name}\nWhat it is for: ${edit.desc || edit.name}` }], { maxTokens: 400, temperature: 0.4 });
      const text = String(out || "").trim();
      if (text) setEdit((e) => ({ ...e, instructions: text }));
    } catch (e) { flash && flash(String((e && e.message) || e)); }
    setDrafting(false);
  };
  const save = () => {
    const a = upsertAssistant({ ...edit, starters: String(edit.startersText || "").split("\n") });
    setEdit(null); reload(); flash && flash(tr("Saved")); return a;
  };

  if (edit) return (
    <div className="calm att-in space-y-4 lg:max-w-3xl" data-testid="assistant-edit">
      <button onClick={() => setEdit(null)} className="min-h-[44px] text-[13px] font-bold text-[var(--c-acc)]" data-testid="assistant-back">← {tr("All assistants")}</button>
      <div className={card + " p-4 space-y-3"}>
        <div className="flex gap-2">
          <input value={edit.emoji} onChange={(e) => setEdit({ ...edit, emoji: e.target.value })} className={input + " w-16 text-center text-lg"} aria-label={tr("Emoji")} />
          <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={tr("Name, e.g. Exam study buddy")} dir="auto" className={input} data-testid="assistant-name" />
        </div>
        <input value={edit.desc} onChange={(e) => setEdit({ ...edit, desc: e.target.value })} placeholder={tr("What is it for? (one line)")} dir="auto" className={input} />
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[12px] font-bold text-[var(--c-mut)]">{tr("Instructions — how it should think and answer")}</span>
            {llm ? <button onClick={draft} disabled={drafting || !modelReady || !edit.name.trim()} className="min-h-[44px] text-[13px] font-bold text-[var(--c-acc)] flex items-center gap-1.5 disabled:opacity-40" data-testid="assistant-draft">
              {drafting ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}{tr("Write them for me")}</button> : null}
          </div>
          <textarea value={edit.instructions} onChange={(e) => setEdit({ ...edit, instructions: e.target.value })} rows={7} dir="auto" data-testid="assistant-instructions"
            placeholder={tr("e.g. You are a patient maths tutor. Explain step by step, give every technical term in English and Egyptian Arabic…")} className={input} />
        </div>
        <div>
          <span className="text-[12px] font-bold text-[var(--c-mut)]">{tr("Starter questions (one per line, optional)")}</span>
          <textarea value={edit.startersText || ""} onChange={(e) => setEdit({ ...edit, startersText: e.target.value })} rows={3} dir="auto" className={input + " mt-1"} />
        </div>
        {edit.id ? (() => { const rl = rulesFor(edit.id); void rulesV; return (
          <div data-testid="assistant-rules"><p className={kLabel + " mt-0 mb-1.5"}>{tr("Learned from your corrections")} ({rl.length})</p>
            {!rl.length ? <p className="text-[11.5px] text-[var(--c-mut)] m-0">{tr("Tap 👎 on an answer in a chat with this assistant and write the right one — it becomes a rule here.")}</p> : null}
            {rl.map((r, i) => <div key={i} className="flex items-start gap-2 py-1 border-t border-[var(--c-ln)]" data-testid="assistant-rule"><span className="flex-1 text-[12.5px] text-[var(--c-ink)]" dir="auto">{r.text}</span>
              <button onClick={() => { setRules(edit.id, rl.filter((_, j) => j !== i)); setRulesV((v) => v + 1); }} className={iconBtn} aria-label={tr("Delete")}><Trash2 size={13} /></button></div>)}
          </div>); })() : null}
        <div className="flex gap-2">
          <button onClick={save} disabled={!edit.name.trim() || !edit.instructions.trim()} className={btnMain} data-testid="assistant-save">{tr("Save")}</button>
          <button onClick={() => setEdit(null)} className={btnGhost}>{tr("Cancel")}</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="calm att-in space-y-4" data-testid="assistants-page">
      <p className="text-[13px] text-[var(--c-mut)] leading-relaxed lg:max-w-[70ch]">{tr("Assistants are experts you set up once — their instructions are used in every chat you start with them.")}</p>
      <button onClick={() => setEdit({ emoji: "✨", name: "", desc: "", instructions: "", startersText: "" })} className={btnMain + " w-full lg:w-auto lg:px-5 flex items-center justify-center gap-2"} data-testid="assistant-new">
        <Plus size={16} /> {tr("New assistant")}</button>
      <button onClick={() => importRef.current && importRef.current.click()} className={btnGhost + " w-full lg:w-auto lg:px-5 lg:ms-2 flex items-center justify-center gap-2"} data-testid="assistant-import"><Upload size={15} /> {tr("Open an assistant file")}</button>
      <input ref={importRef} type="file" accept=".json,application/json" className="hidden" data-testid="assistant-import-file" onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; importOne(f); }} />
      {/* v7.4 (Gemini's Area 3): a card per assistant (its name never cut); on a computer a tap opens it beside the list —
          its instructions, starters and what it learned — and "Start a chat"; on a phone a tap starts the chat, as before */}
      <div className={sel ? "lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-5 lg:items-start" : ""}>
      <div className={"grid gap-3 " + (sel ? "lg:grid-cols-2" : "lg:grid-cols-3")}>
        {list.map((a) => (
          <div key={a.id} className={card + " p-3.5 flex flex-col gap-2 " + (sel && sel.id === a.id ? "border-[var(--c-acc)]!" : "")} data-testid="assistant-item">
            {/* the icon and the actions on top, the name and what it does under them — so the name is never squeezed */}
            <div className="flex items-start gap-2">
              <button onClick={() => (wideNow() ? setSel(a) : startChat({ assistantId: a.id }))} className={well + " text-2xl"} aria-hidden="true" tabIndex={-1}>{a.emoji}</button>
              <span className="flex-1" />
              {sel && sel.id === a.id ? <span className="hidden lg:inline-flex self-center text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[var(--c-soft)] text-[var(--c-acc)]">{tr("Open")}</span> : null}
              <button onClick={() => exportOne(a)} className={iconBtn} title={tr("Save as a file")} data-testid="assistant-export"><Share2 size={15} /></button>
              {isBuiltinAssistant(a.id) ? (
                <button onClick={() => setEdit({ ...a, id: undefined, name: tr(a.name) + " (" + tr("mine") + ")", startersText: (a.starters || []).join("\n") })} className={iconBtn} title={tr("Copy and edit")}><Copy size={15} /></button>
              ) : (<>
                <button onClick={() => setEdit({ ...a, startersText: (a.starters || []).join("\n") })} className={iconBtn} title={tr("Edit")}><PenLine size={15} /></button>
                <button onClick={() => { deleteAssistant(a.id); if (sel && sel.id === a.id) setSel(null); reload(); }} className={iconBtn} title={tr("Delete")}><Trash2 size={15} /></button>
              </>)}
            </div>
            <button onClick={() => (wideNow() ? setSel(a) : startChat({ assistantId: a.id }))} className="w-full text-start min-h-[44px]" data-testid="assistant-open">
              <span className="block text-[15px] text-[var(--c-ink)] font-extrabold leading-snug" dir="auto">{tr(a.name)}</span>
              <span className="block text-[12.5px] text-[var(--c-mut)] leading-snug mt-0.5" dir="auto">{tr(a.desc || "")}</span>
            </button>
          </div>
        ))}
      </div>
      {sel ? (() => { const a = list.find((x) => x.id === sel.id) || sel, rl = rulesFor(a.id); return (
        <div className={"hidden lg:block " + card + " p-5 space-y-3 border-[var(--c-acc)]!"} data-testid="assistant-detail">
          <div className="flex items-start gap-3">
            <span className={well + " text-2xl"}>{a.emoji}</span>
            <div className="flex-1 min-w-0"><p className="m-0 text-[18px] font-black text-[var(--c-ink)] leading-snug" dir="auto">{tr(a.name)}</p>
              <p className="m-0 text-[12.5px] text-[var(--c-mut)]" dir="auto">{tr(a.desc || "")}</p></div>
            <button onClick={() => startChat({ assistantId: a.id })} className={btnMain + " shrink-0"} data-testid="assistant-start">{tr("Start a chat")} →</button>
          </div>
          {a.instructions ? <div><p className={kLabel + " mt-1 mb-1.5"}>{tr("Standing instructions (used in every chat)")}</p>
            <p className="m-0 text-[13px] text-[var(--c-ink)] leading-relaxed whitespace-pre-wrap rounded-[12px] bg-[var(--c-surf-2)] p-3 max-h-56 overflow-y-auto att-scroll" dir="auto">{tr(a.instructions)}</p></div> : null}
          {(a.starters || []).length ? <div><p className={kLabel + " mb-1.5"}>{tr("Starters (one tap to ask)")}</p>
            <div className="grid grid-cols-2 gap-2">{a.starters.map((st) => <button key={st} onClick={() => { try { localStorage.setItem("attune:chat:prefill", tr(st)); } catch (e) {} startChat({ assistantId: a.id }); }}
              className="min-h-[48px] text-start rounded-[12px] border border-[var(--c-ln)] bg-[var(--c-surf)] px-3 py-2 text-[12.5px] font-bold text-[var(--c-ink)] hover:border-[var(--c-acc)]" dir="auto">{tr(st)}</button>)}</div></div> : null}
          {rl.length ? <div className="rounded-[12px] bg-[var(--c-surf-2)] p-3"><p className="m-0 mb-1 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[var(--c-acc)]">{tr("Learned from your corrections")}</p>
            {rl.map((r, i) => <p key={i} className="m-0 text-[12.5px] text-[var(--c-ink)]" dir="auto">• {r.text}</p>)}</div> : null}
        </div>); })() : null}
      </div>
    </div>
  );
}

/* ============================== Projects ============================== */
/* ============================== Projects — design D (Ali, 4 Nov 2026) ==============================
   One work = its name + due date, ONE big "Ask about this work" box, then 4 quiet rows: Files · Saved (what Attune made for it —
   was Artifacts) · Repeats (questions it asks again and again — was Skills) · Answers as (its assistant + what it always knows —
   was Assistants). Earlier chats are one light link under them. Nothing else on the page (Ali found tabs / a long page cluttered). */
const EVERY_LABEL = { "": "Only when I tap", day: "Every day", week: "Every week", month: "Every month" };
// "Saved" the row is a noun (the saved things) — in Arabic «المحفوظ», not the flash «اتحفظ», so it has its own line
const rowName = (k) => (k === "Saved" && getLang() !== "en" ? tr("Saved items") : tr(k));
const shortDate = (t) => new Date(t).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" });
function dueText(due) {
  const n = daysToDue(due); if (n == null) return "";
  const [y, m, d] = due.split("-").map(Number), when = shortDate(new Date(y, m - 1, d));
  return n < 0 ? tr("Was due {d}", { d: when }) : n === 0 ? tr("Due today") : tr("Due {d} · in {n} days", { d: when, n });
}

const COL_NAME = { todo: "To do", doing: "Doing", done: "Done" };
export function ProjectsPage({ startChat, openChat, openArtifact, openPage, flash }) {
  const [list, setList] = useState(() => loadProjects());
  const [openId, setOpenId] = useSticky("projects:open", () => { try { const v = localStorage.getItem(OPEN_PROJECT_KEY); if (v) { localStorage.removeItem(OPEN_PROJECT_KEY); return v; } } catch (e) {} return null; });
  const [sub, setSub] = useState(null);             // files | saved | repeats | answers | chats
  const [edit, setEdit] = useState(null);
  const [note, setNote] = useState(null);           // { name, text } being added
  const [q, setQ] = useState("");
  const [rep, setRep] = useState(null);             // { text, every } being added
  const [taskIn, setTaskIn] = useState("");
  const [budgetEdit, setBudgetEdit] = useState(null);   // v10.1 P2
  const [arts, setArts] = useState(() => loadArtifacts());
  useSubBack(!!openId, () => { setOpenId(null); setSub(null); });   // Back — the work → all projects
  useSubBack(!!sub, () => setSub(null));                            //        a row → the work
  useSubBack(!!edit, () => setEdit(null));
  useSubBack(!!note, () => setNote(null));
  useEffect(() => { const on = () => setArts(loadArtifacts()); window.addEventListener("attune-artifacts-changed", on); return () => window.removeEventListener("attune-artifacts-changed", on); }, []);
  const fileRef = useRef(null);
  const reload = () => setList(loadProjects());
  const cur = list.find((p) => p.id === openId) || null;
  // v10.2 D1 (Ali OK'd "OK-D1"): on a computer the projects are a list on the left and the open project on the right
  const wideD1 = useWide();
  const split = (view) => <SplitView testid="projects-split" listLabel={tr("Projects")} find findHint="Find a project"
    items={list.map((p) => ({ key: p.id, icon: p.emoji || "📁", title: p.name || tr("Untitled"), sub: projectLine(p) }))}
    sel={openId} onSel={(k) => { setOpenId(k); setSub(null); }}
    head={<button onClick={() => setEdit({ emoji: "📁", name: "", instructions: "", knowledge: [], due: "" })} className="w-full min-h-[40px] rounded-[12px] border border-dashed border-[var(--c-ln)] text-[13px] font-extrabold text-[var(--c-acc)] hover:border-[var(--c-acc)]" data-testid="projects-split-new">+ {tr("New project")}</button>}
    detail={view} />;
  const [chatsSaved, setChatsSaved] = useState(0);   // v9.2 round 3: Chat saves just after this page opened → read the chats again
  useEffect(() => { const f = () => setChatsSaved((n) => n + 1); window.addEventListener("attune-chats-saved", f); return () => window.removeEventListener("attune-chats-saved", f); }, []);
  const allChats = useMemo(() => loadChats(), [list, openId, chatsSaved]);
  // one line for a project, the same words on the phone card and in the computer's list (v10.4 fix: the split list had dropped
  // "n chats · k files · updated" and "n tasks left")
  const projectLine = (p) => { const cs = allChats.filter((c) => c.projectId === p.id), last = Math.max(p.updated || 0, ...cs.map((c) => c.updated || 0)), nd = dueRepeats(p).length, tp = taskProgress(p);
    return [p.due ? dueText(p.due) : tr("{n} chats · {k} files", { n: cs.length, k: (p.knowledge || []).length }) + (last > 0 ? " · " + tr("updated {d}", { d: shortDate(last) }) : ""),
      tp && tp.of ? tr("{n} tasks left", { n: tp.left }) : "", nd ? tr("{n} due", { n: nd }) : ""].filter(Boolean).join(" · "); };
  const chats = useMemo(() => (cur ? allChats.filter((c) => c.projectId === cur.id) : []), [allChats, cur && cur.id]);
  const assistants = useMemo(() => loadAssistants(), [openId, sub]);
  const save = (p, msg) => { const r = upsertProject(p); if (!r) { flash && flash(tr(msg || "Storage is full — remove some files first")); return null; } reload(); return r; };

  const saveEdit = () => { const p = save(edit); if (!p) return; setEdit(null); setOpenId(p.id); };
  const addKnowledge = (k) => { if (save({ ...cur, knowledge: [...(cur.knowledge || []), { id: newSpaceId("k"), ...k }] }, "Storage is full — that file is too big")) flash && flash(tr("Added to the project")); };
  const onFile = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    if (f.size > 1.5e6) { flash && flash(tr("That file is too big for a project (max 1.5 MB of text)")); return; }
    try { const text = await f.text(); if (!text.trim()) throw new Error("empty"); addKnowledge({ name: f.name, text }); }
    catch (x) { flash && flash(tr("Only text files work here (.txt, .md, .csv, .json)")); }
  };
  const askHere = (text) => { const t = String(text || "").trim(); if (!t || !cur) return; setQ(""); startChat({ projectId: cur.id, assistantId: cur.assistantId || null, starter: t, send: true }); };
  const runRepeat = (r) => { markRepeatRun(cur.id, r.id); reload(); askHere(r.text); };

  if (edit) return (
    <div className={"att-in " + card + " p-4 space-y-3 lg:max-w-3xl"} data-testid="project-edit">
      <div className="flex gap-2">
        <input value={edit.emoji} onChange={(e) => setEdit({ ...edit, emoji: e.target.value })} className={input + " w-16 text-center text-lg"} />
        <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={tr("Project name, e.g. Port Said tender")} dir="auto" className={input} data-testid="project-name" />
      </div>
      <label className="block"><span className="block text-[12px] text-[var(--c-mut)] mb-1">{tr("Due date (optional)")}</span>
        <input type="date" value={edit.due || ""} onChange={(e) => setEdit({ ...edit, due: e.target.value })} className={input} data-testid="project-due" /></label>
      {!edit.id ? <><span className="block text-[12px] text-[var(--c-mut)]">{tr("What it should always know about this work")}</span>
        <textarea value={edit.instructions} onChange={(e) => setEdit({ ...edit, instructions: e.target.value })} rows={4} dir="auto" className={input} data-testid="project-instructions"
          placeholder={tr("e.g. We are bidding for a 3-month catering contract. Prices in EGP, VAT 14%. Answer as our commercial manager.")} /></> : null}
      <div className="flex gap-2">
        <button onClick={saveEdit} disabled={!edit.name.trim()} className={btnMain} data-testid="project-save">{tr("Save")}</button>
        <button onClick={() => setEdit(null)} className={btnGhost}>{tr("Cancel")}</button>
      </div>
      {edit.id ? <button onClick={async () => { if (!(await askConfirm("Delete this project? Its chats stay in Chat."))) return; deleteProject(edit.id); setEdit(null); setOpenId(null); setSub(null); reload(); }}
        className="min-h-[44px] text-[13px] font-bold text-[var(--c-neg)] flex items-center gap-1.5 px-1" data-testid="project-delete"><Trash2 size={13} /> {tr("Delete project (its chats stay in Chat)")}</button> : null}
    </div>
  );

  if (cur && sub) {
    const head = { tasks: "Tasks", files: "Files", saved: "Saved", repeats: "Saved steps", answers: "Helper", chats: "Earlier chats" }[sub];
    const mine = artifactsFor(cur.id, arts);
    return (
      <div className="calm att-in space-y-3 lg:max-w-3xl" data-testid={"project-sub-" + sub}>
        {/* v9.2 round 3: on a phone the header's ‹ is the one back (like Claude / ChatGPT); a computer keeps this link */}
        <button onClick={() => setSub(null)} className="hidden lg:inline-flex min-h-[44px] items-center text-[13px] font-bold text-[var(--c-acc)]" dir="auto">← {cur.emoji} {cur.name}</button>
        <p className="text-[18px] font-extrabold text-[var(--c-ink)] m-0">{rowName(head)}</p>

        {/* v9.2 (Ali picked A + B): the work's tasks as a board — To do · Doing · Done; ‹ › move a card, × removes it */}
        {sub === "tasks" ? (<div className="space-y-3" data-testid="project-board">
          <form onSubmit={(e) => { e.preventDefault(); const t = taskIn.trim(); if (!t) return; if (save(addTasks(cur, t))) setTaskIn(""); }} className="flex gap-2">
            <input value={taskIn} onChange={(e) => setTaskIn(e.target.value)} dir="auto" placeholder={tr("Add a task — or several, separated by commas")} className={input} data-testid="project-task-input" />
            <button className={btnMain + " shrink-0"} aria-label={tr("Add")} data-testid="project-task-add"><Plus size={16} /></button></form>
          <div className="flex gap-2.5 overflow-x-auto snap-x -mx-1 px-1 pb-2 lg:grid lg:grid-cols-3 lg:overflow-visible">
            {TASK_COLS.map((col) => { const items = (cur.tasks || []).filter((t) => t.col === col); return (
              <div key={col} className="snap-start shrink-0 w-[78%] sm:w-[46%] lg:w-auto rounded-[16px] bg-[var(--c-soft)] p-2 space-y-2" data-testid={"project-col-" + col}>
                <p className="m-0 px-1 text-[12px] font-extrabold tracking-[0.06em] uppercase text-[var(--c-mut)]">{tr(COL_NAME[col])} · {items.length}</p>
                {items.map((t) => <div key={t.id} className={card + " p-2.5 space-y-1.5"} data-testid="project-task">
                  <p className={"m-0 text-[14px] font-bold leading-snug " + (col === "done" ? "line-through text-[var(--c-mut)]" : "text-[var(--c-ink)]")} dir="auto">{t.text}</p>
                  <div className="flex items-center gap-1">
                    {col !== "todo" ? <button onClick={() => save(moveTask(cur, t.id, -1))} className="min-h-[36px] px-2.5 rounded-[10px] border border-[var(--c-ln)] text-[12px] font-extrabold" aria-label={tr("Back")} data-testid="project-task-back">‹ {tr(COL_NAME[TASK_COLS[TASK_COLS.indexOf(col) - 1]])}</button> : null}
                    {col !== "done" ? <button onClick={() => save(moveTask(cur, t.id, 1))} className="min-h-[36px] px-2.5 rounded-[10px] bg-[var(--c-btn,var(--c-acc))] text-[var(--c-on-btn,var(--c-on-acc))] text-[12px] font-extrabold" data-testid="project-task-next">{tr(COL_NAME[TASK_COLS[TASK_COLS.indexOf(col) + 1]])} ›</button> : null}
                    <button onClick={() => save(removeTask(cur, t.id))} className="ms-auto w-9 h-9 grid place-items-center text-[var(--c-mut)]" aria-label={tr("Delete")} data-testid="project-task-delete"><X size={14} /></button></div>
                </div>)}
                {!items.length ? <p className="m-0 px-1 py-2 text-[12.5px] text-[var(--c-mut)]">—</p> : null}
              </div>); })}
          </div>
          <p className="m-0 text-[12px] text-[var(--c-mut)]">{tr("Tip: say “add buy tiles to {p}” in the box on Home.", { p: cur.name })}</p>
        </div>) : null}

        {sub === "files" ? (<div className={card + " p-4"}>
          <p className="text-[12.5px] text-[var(--c-mut)] mt-0 mb-2">{tr("Notes and text files the assistant reads before answering — only the parts that match the question.")}</p>
          {(cur.knowledge || []).map((k) => (
            <div key={k.id} className="flex items-center gap-2 py-1 border-t border-[var(--c-ln)]" data-testid="project-file">
              <FileText size={14} className="text-[var(--c-acc)] shrink-0" />
              <span className="flex-1 min-w-0 text-[13px] text-[var(--c-ink)] truncate" dir="auto">{k.name}</span>
              <span className="text-[11px] text-[var(--c-mut)] tabular-nums">{Math.round(k.text.length / 1000)}k</span>
              <button onClick={async () => { if (!(await askConfirm("Remove this from the project?"))) return; save({ ...cur, knowledge: cur.knowledge.filter((x) => x.id !== k.id) }); }} className={iconBtn} title={tr("Remove")}><Trash2 size={13} /></button>
            </div>))}
          {note ? (
            <div className="space-y-2 mt-2">
              <input value={note.name} onChange={(e) => setNote({ ...note, name: e.target.value })} placeholder={tr("Title")} dir="auto" className={input} />
              <textarea value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} rows={5} dir="auto" placeholder={tr("Paste the text…")} className={input} data-testid="project-note-text" />
              <div className="flex gap-2">
                <button onClick={() => { if (note.text.trim()) addKnowledge({ name: note.name.trim() || tr("Note"), text: note.text }); setNote(null); }} className={btnMain} data-testid="project-note-save">{tr("Add")}</button>
                <button onClick={() => setNote(null)} className={btnGhost}>{tr("Cancel")}</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 mt-3">
              <button onClick={() => setNote({ name: "", text: "" })} className={btnGhost + " flex items-center gap-1.5"} data-testid="project-add-note"><Plus size={14} /> {tr("Paste a note")}</button>
              <button onClick={() => fileRef.current && fileRef.current.click()} className={btnGhost + " flex items-center gap-1.5"}><FileText size={14} /> {tr("Add a text file")}</button>
              <input ref={fileRef} type="file" accept=".txt,.md,.csv,.tsv,.json,.html,.xml,text/*" className="hidden" onChange={onFile} />
            </div>)}
        </div>) : null}

        {sub === "saved" ? (<div className="space-y-2">
          <p className="text-[12.5px] text-[var(--c-mut)] m-0">{tr("Pages, documents and programs Attune made in this work. Ask for one, then tap Save on its card — it is kept here.")}</p>
          {mine.length === 0 ? <div className={card + " p-5 text-center text-[13px] text-[var(--c-mut)]"} data-testid="project-saved-empty">{tr("Nothing saved here yet.")}</div>
            : mine.map((a) => (
            <button key={a.id} onClick={() => openArtifact && openArtifact(a)} className={card + " w-full p-3.5 flex items-center gap-3 text-start hover:border-[var(--c-acc)]"} data-testid="project-saved-item">
              <span className={well + " text-xl"}>{a.kind === "html" ? "🌐" : a.kind === "doc" ? "📄" : "⌨️"}</span>
              <span className="flex-1 min-w-0"><span className="block text-[14.5px] font-extrabold text-[var(--c-ink)] truncate" dir="auto">{a.title}</span>
                <span className="block text-[12px] text-[var(--c-mut)] tabular-nums">{shortDate(a.updated)} · {tr("{n} versions", { n: a.versions.length })}</span></span>
              <ChevronRight size={16} className="shrink-0 text-[var(--c-mut)] rtl:rotate-180" />
            </button>))}
        </div>) : null}

        {sub === "repeats" ? (<div className="space-y-2">
          <p className="text-[12.5px] text-[var(--c-mut)] m-0">{tr("Questions this work asks again and again. Run one with a tap — the ones whose time has come are marked.")}</p>
          {(cur.repeats || []).length === 0 && !rep ? <div className={card + " p-5 text-center text-[13px] text-[var(--c-mut)]"}>{tr("No repeats yet.")}</div> : null}
          {(cur.repeats || []).map((r) => { const due = repeatDue(r); return (
            <div key={r.id} className={card + " p-3.5 flex items-center gap-2"} data-testid="project-repeat">
              <span className="flex-1 min-w-0"><span className="block text-[14px] font-bold text-[var(--c-ink)]" dir="auto">{r.text}</span>
                <span className="block text-[12px] text-[var(--c-mut)]">{tr(EVERY_LABEL[r.every] || EVERY_LABEL[""])}{r.last ? " · " + tr("last run {d}", { d: shortDate(r.last) }) : ""}
                  {due ? <b className="ms-1.5 text-[var(--c-warn)]" data-testid="project-repeat-due">· {tr("Due now")}</b> : null}</span></span>
              <button onClick={() => runRepeat(r)} className={btnMain + " !min-h-[40px] !px-3 text-[13px]"} data-testid="project-repeat-run">{tr("Run")}</button>
              <button onClick={() => save({ ...cur, repeats: cur.repeats.filter((x) => x.id !== r.id) })} className={iconBtn} title={tr("Delete")}><Trash2 size={14} /></button>
            </div>); })}
          {rep ? (<div className={card + " p-3.5 space-y-2"}>
            <textarea value={rep.text} onChange={(e) => setRep({ ...rep, text: e.target.value })} rows={2} dir="auto" className={input} data-testid="project-repeat-text"
              placeholder={tr("e.g. What is still open, and what is due this week?")} />
            <div className="flex flex-wrap gap-1.5">{EVERY.map((k) => (
              <button key={k || "tap"} onClick={() => setRep({ ...rep, every: k })} className={chip(rep.every === k)} data-testid={"project-repeat-every-" + (k || "tap")}>{tr(EVERY_LABEL[k])}</button>))}</div>
            <div className="flex gap-2">
              <button onClick={() => { if (rep.text.trim() && save({ ...cur, repeats: [...(cur.repeats || []), { id: newSpaceId("r"), text: rep.text, every: rep.every, last: 0 }] })) setRep(null); }}
                disabled={!rep.text.trim()} className={btnMain} data-testid="project-repeat-save">{tr("Add")}</button>
              <button onClick={() => setRep(null)} className={btnGhost}>{tr("Cancel")}</button>
            </div></div>)
            : <button onClick={() => setRep({ text: "", every: "week" })} className={btnGhost + " flex items-center gap-1.5"} data-testid="project-repeat-add"><Plus size={14} /> {tr("Add a repeat")}</button>}
        </div>) : null}

        {sub === "answers" ? (<div className="space-y-3">
          <div className={card + " p-2"}>
            {[{ id: "", emoji: "✨", name: tr("Just Attune"), desc: tr("No special role") }, ...assistants].map((a) => { const on = (cur.assistantId || "") === a.id; return (
              <button key={a.id || "none"} onClick={() => save({ ...cur, assistantId: a.id })} className={"w-full min-h-[52px] flex items-center gap-3 px-2.5 py-2 rounded-[12px] text-start " + (on ? "bg-[var(--c-soft)]" : "hover:bg-[var(--c-surf-2)]")} data-testid="project-answers-pick">
                <span className="text-xl w-8 text-center">{a.emoji}</span>
                <span className="flex-1 min-w-0"><span className="block text-[14px] font-bold text-[var(--c-ink)] truncate" dir="auto">{tr(a.name)}</span>
                  {a.desc ? <span className="block text-[12px] text-[var(--c-mut)] truncate" dir="auto">{tr(a.desc)}</span> : null}</span>
                {on ? <Check size={16} className="text-[var(--c-acc)] shrink-0" /> : null}
              </button>); })}
            {openPage ? <button onClick={() => openPage("assistants")} className="w-full min-h-[44px] text-start px-2.5 text-[13px] font-bold text-[var(--c-acc)] flex items-center gap-1.5" data-testid="project-answers-make"><Plus size={14} /> {tr("Make a new assistant")}</button> : null}
          </div>
          <div className={card + " p-4 space-y-2"}>
            <span className="block text-[13px] font-extrabold text-[var(--c-ink)]">{tr("What it should always know about this work")}</span>
            <textarea defaultValue={cur.instructions} key={cur.id + ":" + (cur.updated || 0)} onBlur={(e) => { if (e.target.value !== (cur.instructions || "")) { if (save({ ...cur, instructions: e.target.value })) flash && flash(tr("Saved")); } }}
              rows={5} dir="auto" className={input} data-testid="project-instructions"
              placeholder={tr("e.g. We are bidding for a 3-month catering contract. Prices in EGP, VAT 14%. Answer as our commercial manager.")} />
          </div>
        </div>) : null}

        {sub === "chats" ? (<div className="space-y-3">
          {/* v6.38 (C4): the project brain — decisions, open points, dates, read from its chats */}
          {(() => { const b = brainOf(cur, allChats); const any = b.decisions.length || b.open.length || b.dates.length; return any ? (
            <div className={card + " p-4 space-y-2"} data-testid="project-brain">
              <p className="text-[15px] text-[var(--c-ink)] font-extrabold flex items-center gap-2 m-0"><Brain size={16} className="text-[var(--c-acc)]" />{tr("Project brain")}</p>
              {[["decisions", "Decided", "text-[var(--c-pos)]"], ["open", "Still open", "text-[var(--c-warn)]"]].map(([k, label, col]) => b[k].length ? (
                <div key={k} data-testid={"project-brain-" + k}><p className={"text-[12px] font-extrabold uppercase tracking-[0.08em] mb-1 " + col}>{tr(label)}</p>
                  <ul className="m-0 p-0 list-none space-y-1">{b[k].map((x, i) => <li key={i}><button onClick={() => openChat(x.chat)} className="text-start min-h-[36px] text-[13.5px] text-[var(--c-ink)] hover:text-[var(--c-acc)]" dir="auto">• {x.text}</button></li>)}</ul></div>) : null)}
              {b.dates.length ? <div data-testid="project-brain-dates"><p className="text-[12px] font-extrabold uppercase tracking-[0.08em] mb-1 text-[var(--c-acc)]">{tr("Dates")}</p>
                <ul className="m-0 p-0 list-none space-y-1">{b.dates.map((x, i) => <li key={i} className="text-[13px] text-[var(--c-ink)]" dir="auto"><b className="tabular-nums" dir="ltr">{x.date}</b> · {x.text}</li>)}</ul></div> : null}
            </div>) : null; })()}
          <div className={card + " p-2"}>
            {chats.length === 0 ? <p className="text-[12.5px] text-[var(--c-mut)] px-2 py-2 m-0">{tr("No chats in this project yet.")}</p> : chats.map((c) => (
              <button key={c.id} onClick={() => openChat(c.id)} className="w-full min-h-[48px] text-start px-2.5 py-2.5 rounded-[12px] hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)]" data-testid="project-chat">
                <span className="block text-[14px] font-bold text-[var(--c-ink)] truncate" dir="auto">{c.title}</span>
                <span className="block text-[11.5px] text-[var(--c-mut)] tabular-nums">{shortDate(c.updated)} · {tr("{n} messages", { n: c.messages.length })}</span>
              </button>))}
          </div>
        </div>) : null}
      </div>
    );
  }

  if (cur) {
    // v10.1 W2 (Ali picked W2: "if it will be bad on the phone then we can make it on a computer only"): on the phone a project is
    // light — tasks, dates, money, people, what was decided; its files and asking about them are on the computer
    const N = typeof window !== "undefined" ? window.AttuneNative : null, phone = !(N && N.desktop) && !wideNow();
    const dates = projectDates(cur, allChats), led = (() => { try { return JSON.parse(localStorage.getItem("ledger.v3") || "null") || { txns: [] }; } catch (e) { return { txns: [] }; } })();
    const money = projectMoney(cur, led.txns || []), dirP = loadPeople(), ppl = projectPeople(cur, allChats, dirP).filter((x) => !x.maybe).slice(0, 8);
    const brain = phone ? brainOf(cur, allChats) : null, curCode = led.currency || "";
    const n0 = (v) => Math.round(+v || 0).toLocaleString("en-US");
    const asst = cur.assistantId ? assistants.find((a) => a.id === cur.assistantId) : null;
    const due = dueRepeats(cur).length, nSaved = artifactsFor(cur.id, arts).length, nFiles = (cur.knowledge || []).length, nRep = (cur.repeats || []).length;
    const tp = taskProgress(cur);
    const rows = [
      ["tasks", "Tasks", tp.of ? tr("{a} of {b} done", { a: tp.done, b: tp.of }) : tr("None yet")],
      ["files", "Files", nFiles ? String(nFiles) : tr("None yet")],
      ["saved", "Saved", nSaved ? String(nSaved) : tr("None yet")],
      ["repeats", "Saved steps", due ? tr("{n} due", { n: due }) : nRep ? String(nRep) : tr("None yet"), !!due],
      ["answers", "Helper", asst ? asst.emoji + " " + tr(asst.name) : tr("Just Attune")],
    ].filter((r) => !phone || r[0] === "tasks");
    const [bEdit, setBEdit] = [budgetEdit, setBudgetEdit];
    const sec = "text-[11.5px] font-extrabold tracking-[0.06em] uppercase text-[var(--c-mut)] m-0";
    const linked = <>
      {/* P1: the days coming up — from your messages, notes and tasks (also on Follow-ups, with this project's name) */}
      {dates.length ? <div className={card + " p-3 space-y-1"} data-testid="project-dates"><p className={sec}>{tr("Coming up")}</p>
        {dates.slice(0, 4).map((d, i) => <div key={i} className="flex items-start gap-2 text-[13.5px]" data-testid="project-date"><b className="tabular-nums shrink-0" dir="ltr">{shortDate(Date.parse(d.date + "T12:00:00"))}</b><span className="flex-1 min-w-0 break-words" dir="auto">{d.src === "due" ? tr("Due") : d.text}</span></div>)}</div> : null}
      {/* P2: its money — a budget, and the payments in Money that are this project's */}
      <div className={card + " p-3 space-y-1.5"} data-testid="project-money"><div className="flex items-center gap-2"><p className={sec + " flex-1"}>{tr("Money")}</p>
          <button onClick={() => setBEdit(bEdit ? null : { budget: cur.budget || "", words: (cur.moneyWords && cur.moneyWords.length ? cur.moneyWords : moneyWords(cur)).join(", ") })} className="min-h-[34px] px-2 text-[12px] font-bold text-[var(--c-acc)]" data-testid="project-budget-edit">{money.budget ? tr("Change") : tr("Set a budget")}</button></div>
        {bEdit ? <div className="space-y-1.5" data-testid="project-budget-form">
          <input value={bEdit.budget} onChange={(e) => setBEdit({ ...bEdit, budget: e.target.value })} inputMode="decimal" placeholder={tr("Budget, e.g. 60000")} className={input} data-testid="project-budget-input" />
          <input value={bEdit.words} onChange={(e) => setBEdit({ ...bEdit, words: e.target.value })} dir="auto" placeholder={tr("Words its payments use, e.g. umrah, عمرة")} className={input} data-testid="project-words-input" />
          <p className="m-0 text-[11.5px] text-[var(--c-mut)]">{tr("A payment in Money counts for this project when its note has one of these words.")}</p>
          <button onClick={() => { if (save({ ...cur, budget: parseFloat(String(bEdit.budget).replace(/,/g, "")) || 0, moneyWords: String(bEdit.words).split(/[,،]/).map((x) => x.trim()).filter(Boolean) })) { setBEdit(null); flash && flash(tr("Saved")); } }} className={btnMain} data-testid="project-budget-save">{tr("Save")}</button></div> : null}
        {money.budget ? <><div className="flex items-baseline gap-2 text-[13.5px]"><b className="flex-1" data-testid="project-spent">{tr("Spent {a} of {b}", { a: n0(money.spent), b: n0(money.budget) })}</b><span className={"tabular-nums " + (money.left < 0 ? "text-[var(--c-neg)] font-bold" : "text-[var(--c-mut)]")}>{money.left < 0 ? tr("{a} over", { a: n0(-money.left) }) : tr("{a} left", { a: n0(money.left) })}</span></div>
          <div className="h-1.5 rounded-full bg-[var(--c-ln)] overflow-hidden"><i className="block h-full bg-[var(--c-acc)]" style={{ width: Math.min(100, Math.round(100 * money.spent / money.budget)) + "%" }} /></div></>
          : money.items.length ? <b className="block text-[13.5px]" data-testid="project-spent">{tr("Spent {a}", { a: n0(money.spent) + (curCode ? " " + curCode : "") })}</b> : null}
        {money.items.slice(0, 3).map((t) => <button key={t.id} onClick={() => openOriginal({ mode: "money", key: "attune:money:open", id: "tx:" + t.id }, openPage)} className="w-full flex items-center gap-2 min-h-[36px] text-start text-[13px]" data-testid="project-pay">
          <span className="flex-1 min-w-0 truncate" dir="auto">{t.note || tr("Payment")}<span className="text-[var(--c-mut)]"> · {shortDate(Date.parse(t.date + "T12:00:00"))}</span></span><b className="tabular-nums" dir="ltr">−{n0(t.amount)}</b></button>)}
        {!money.items.length && !bEdit ? <p className="m-0 text-[12.5px] text-[var(--c-mut)]">{tr("No payments yet. A payment counts here when its note says “{w}”.", { w: moneyWords(cur).join(" / ") || cur.name })}</p> : null}
      </div>
      {/* P3: the people it names, linked to their People cards */}
      {ppl.length ? <div className={card + " p-3 space-y-1"} data-testid="project-people"><p className={sec}>{tr("People")}</p>
        <div className="flex flex-wrap gap-1.5">{ppl.map((x) => { const c = dirP.items.find((y) => y.id === x.id); return c ? <button key={x.id} onClick={() => openPerson(x.id, openPage)} className="min-h-[36px] px-3 rounded-full bg-[var(--c-soft)] text-[13px] font-bold text-[var(--c-acc)]" dir="auto" data-testid="project-person">{personLabel(c)}</button> : null; })}</div></div> : null}
      {/* W2: what was decided / still open, read from its chats (the phone shows it here; the computer has it under Earlier chats) */}
      {brain && (brain.decisions.length || brain.open.length) ? <div className={card + " p-3 space-y-1"} data-testid="project-brain-phone">
        {brain.decisions.length ? <><p className={sec + " text-[var(--c-pos)]!"}>{tr("Decided")}</p>{brain.decisions.slice(0, 3).map((x, i) => <p key={i} className="m-0 text-[13px]" dir="auto">• {x.text}</p>)}</> : null}
        {brain.open.length ? <><p className={sec + " text-[var(--c-warn)]! pt-1"}>{tr("Still open")}</p>{brain.open.slice(0, 3).map((x, i) => <p key={i} className="m-0 text-[13px]" dir="auto">• {x.text}</p>)}</> : null}</div> : null}
    </>;
    const view = (
      <div className="calm att-in space-y-4 lg:max-w-3xl" data-testid="project-page">
        <button onClick={() => setOpenId(null)} className="hidden min-h-[44px] items-center text-[13px] font-bold text-[var(--c-acc)]">← {tr("All projects")}</button>
        <div className="flex items-center gap-3">
          <span className="text-3xl">{cur.emoji}</span>
          <div className="flex-1 min-w-0"><p className="text-[20px] text-[var(--c-ink)] font-extrabold truncate m-0" dir="auto">{cur.name}</p>
            {cur.due ? <p className={"text-[12.5px] font-bold m-0 " + (daysToDue(cur.due) < 0 ? "text-[var(--c-neg)]" : "text-[var(--c-mut)]")} data-testid="project-due-line">{dueText(cur.due)}</p> : null}</div>
          <button onClick={() => setEdit({ ...cur })} className={iconBtn} title={tr("Edit")} data-testid="project-edit-btn"><PenLine size={16} /></button>
        </div>
        {/* the one big box: whatever is asked here goes to a new chat in this work, with its files, its role and what it always knows */}
        {phone ? null : <div className={card + " p-3"} data-testid="project-ask">
          <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={3} dir="auto" data-testid="project-ask-input"
            onKeyDown={(e) => { if (enterSends(e) && wideNow()) { e.preventDefault(); askHere(q); } }}
            placeholder={tr("Ask about this work…")} className="w-full bg-transparent outline-none resize-none text-[16px] text-[var(--c-ink)] placeholder:text-[var(--c-mut)] p-1" />
          <div className="flex justify-end"><button onClick={() => askHere(q)} disabled={!q.trim()} className={btnMain + " flex items-center gap-1.5"} data-testid="project-new-chat"><MessageSquare size={15} /> {tr("Ask")}</button></div>
        </div>}
        {linked}
        <div className={card + " p-1.5"}>
          {rows.map(([id, label, val, warn], i) => (
            <button key={id} onClick={() => setSub(id)} className={"w-full min-h-[52px] flex items-center gap-3 px-3 rounded-[12px] text-start hover:bg-[var(--c-surf-2)] " + (i ? "border-t border-[var(--c-ln)]" : "")} data-testid={"project-row-" + id}>
              <span className="flex-1 text-[15px] font-bold text-[var(--c-ink)]">{rowName(label)}</span>
              <span className={"text-[13px] tabular-nums truncate max-w-[50%] " + (warn ? "font-extrabold text-[var(--c-warn)]" : "text-[var(--c-mut)]")} dir="auto">{val}</span>
              <ChevronRight size={16} className="shrink-0 text-[var(--c-mut)] rtl:rotate-180" />
            </button>))}
        </div>
        {chats.length ? <button onClick={() => setSub("chats")} className="min-h-[44px] px-1 text-[13px] font-bold text-[var(--c-mut)] hover:text-[var(--c-acc)]" data-testid="project-row-chats">{tr("Earlier chats ({n})", { n: chats.length })} ›</button> : null}
        {phone ? <p className="m-0 text-[12.5px] text-[var(--c-mut)] px-1" data-testid="project-on-computer">{tr("Files and questions about them: on your computer.")}</p> : null}
      </div>
    );
    return wideD1 ? split(view) : view;
  }

  if (wideD1 && list.length) return split(null);   // v10.2 D1: the first project opens on the right

  // v9.2 (Ali picked 6 = A + B): the list is never empty — your works with their progress, starters that make one in one tap, and
  // your assistants and skills one tap away (they work inside a project: "Helper" and "Saved steps" — v10.9.19 W10A)
  const nAssist = assistants.filter((a) => !isBuiltinAssistant(a.id)).length || assistants.length, nSkills = loadUserSkills().length;
  const startFrom = (st) => { const p = save({ emoji: st.emoji, name: tr(st.name), instructions: tr(st.instructions), knowledge: [], due: "", tasks: st.tasks.map((t) => ({ text: tr(t), col: "todo" })) }); if (p) { setOpenId(p.id); flash && flash(tr("Project started — its first tasks are on its board")); } };
  return (
    <div className="calm att-in space-y-4" data-testid="projects-page">
      <p className="text-[13px] text-[var(--c-mut)] leading-relaxed lg:max-w-[70ch] m-0">{tr("A project keeps related chats together with shared instructions and your own files — like a folder the assistant has read.")}</p>
      {list.length ? <div className={GRID3}>{list.map((p) => { const cs = allChats.filter((c) => c.projectId === p.id), last = Math.max(p.updated || 0, ...cs.map((c) => c.updated || 0)), nd = dueRepeats(p).length, tp = taskProgress(p), as = p.assistantId ? assistants.find((a) => a.id === p.assistantId) : null; return (
        <button key={p.id} onClick={() => setOpenId(p.id)} className={card + " w-full p-3.5 min-h-[64px] flex flex-col gap-2 text-start hover:border-[var(--c-acc)]"} data-testid="project-item">
          <span className="w-full flex items-center gap-3"><span className={well + " text-2xl"}>{p.emoji}</span>
            <span className="flex-1 min-w-0"><span className="block text-[14.5px] text-[var(--c-ink)] font-extrabold leading-snug" dir="auto">{p.name}</span>
              <span className="block text-[12px] text-[var(--c-mut)] tabular-nums">{p.due ? dueText(p.due) : tr("{n} chats · {k} files", { n: cs.length, k: (p.knowledge || []).length }) + (last > 0 ? " · " + tr("updated {d}", { d: shortDate(last) }) : "")}
                {tp.of ? <span className="ms-1.5" data-testid="project-item-tasks">· {tr("{n} tasks left", { n: tp.left })}</span> : null}
                {nd ? <b className="ms-1.5 text-[var(--c-warn)]">· {tr("{n} due", { n: nd })}</b> : null}</span></span>
            {as ? <span className="shrink-0 text-[11.5px] font-bold px-2 py-0.5 rounded-full bg-[var(--c-soft)] text-[var(--c-acc)] max-w-[30%] truncate" dir="auto">{as.emoji} {tr(as.name)}</span> : null}
            <ChevronRight size={16} className="shrink-0 text-[var(--c-mut)] rtl:rotate-180" /></span>
          {tp.of ? <span className="block w-full h-1.5 rounded-full bg-[var(--c-ln)] overflow-hidden"><i className="block h-full bg-[var(--c-acc)]" style={{ width: Math.round(tp.done / tp.of * 100) + "%" }} /></span> : null}
        </button>); })}</div> : null}
      <div className="space-y-2" data-testid="project-starters">
        <p className={kLabel + " m-0"}>{list.length ? tr("Start another") : tr("Start one")}</p>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          {STARTERS.map((st) => <button key={st.id} onClick={() => startFrom(st)} className={card + " p-3 text-start min-h-[92px] flex flex-col gap-1 hover:border-[var(--c-acc)]"} data-testid={"project-starter-" + st.id}>
            <span className="text-[20px] leading-none">{st.emoji}</span><b className="text-[14px] text-[var(--c-ink)] leading-tight">{tr(st.name)}</b><span className="text-[11.5px] text-[var(--c-mut)] leading-snug">{tr(st.sub)}</span></button>)}
          <button onClick={() => setEdit({ emoji: "📁", name: "", instructions: "", knowledge: [], due: "" })} className={card + " p-3 text-start min-h-[92px] flex flex-col gap-1 border-dashed! hover:border-[var(--c-acc)]"} data-testid="project-new">
            <span className="text-[20px] leading-none text-[var(--c-acc)]"><Plus size={20} /></span><b className="text-[14px] text-[var(--c-ink)] leading-tight">{tr("Empty project")}</b><span className="text-[11.5px] text-[var(--c-mut)] leading-snug">{tr("Your own name and instructions")}</span></button>
        </div>
      </div>
      {openPage ? <div className={card + " p-1.5"} data-testid="project-helpers">
        {[["assistants", "🧑‍🏫", "Helpers", nAssist, "Attune answers in a set way, e.g. as your tutor"], ["skills", "🔁", "Saved steps", nSkills, "Things Attune can do again for you"]]   /* v10.9.19 W10A (Ali's pick) */.map(([id, em, l, n, sub], i) =>
          <button key={id} onClick={() => openPage(id)} className={"w-full min-h-[56px] flex items-center gap-3 px-3 rounded-[12px] text-start hover:bg-[var(--c-surf-2)] " + (i ? "border-t border-[var(--c-ln)]" : "")} data-testid={"project-open-" + id}>
            <span className="text-[20px] w-8 text-center">{em}</span>
            <span className="flex-1 min-w-0"><b className="block text-[14.5px] text-[var(--c-ink)]">{tr(l)} · <span className="tabular-nums">{n}</span></b><span className="block text-[12px] text-[var(--c-mut)] leading-snug">{tr(sub)}</span></span>
            <ChevronRight size={16} className="shrink-0 text-[var(--c-mut)] rtl:rotate-180" /></button>)}
      </div> : null}
    </div>
  );
}

/* ============================== Artifacts ============================== */
// v6.40 (C5): what a saved page stored (its own storage + the boxes filled in), kept per page on the phone (and synced)
export const ARTDATA_KEY = (id) => "attune:artifact:data:v1:" + id;
const loadArtData = (id) => { try { return JSON.parse(localStorage.getItem(ARTDATA_KEY(id)) || "null") || {}; } catch (e) { return {}; } };
function ArtifactBody({ kind, lang, content, dataId, onData }) {
  const [token] = useState(() => "a" + Math.random().toString(36).slice(2));
  const [store] = useState(() => (dataId ? loadArtData(dataId) : null));
  useEffect(() => {
    if (!dataId) return;
    const on = (e) => { const d = e.data; if (!d || d.attuneSandbox !== token || d.kind !== "store") return; try { localStorage.setItem(ARTDATA_KEY(dataId), d.data); onData && onData(); } catch (x) {} };
    window.addEventListener("message", on); return () => window.removeEventListener("message", on);
  }, [dataId, token]);
  if (kind === "html") return <iframe title="artifact" sandbox="allow-scripts allow-forms" srcDoc={htmlDoc(content, token, dataId ? { store: store || {} } : {})} data-testid="artifact-frame" className="w-full h-full bg-white" />;
  if (kind === "doc") return <div className="att-scroll h-full overflow-y-auto p-4 text-[15px] text-[var(--c-ink)] leading-relaxed" dir="auto"><Md text={content} runnable={false} /></div>;
  return <pre className="att-scroll h-full overflow-auto p-4 text-[12.5px] font-mono text-[var(--c-ink)] whitespace-pre" dir="ltr">{content}</pre>;
}

/** Full-screen view of one artifact, with versions, "Change it…", save, copy, share and download. */
export function ArtifactViewer({ artifact, close, llm, modelReady, native, saveFile, flash }) {
  const [item, setItem] = useState(() => (artifact.versions ? artifact : null));
  const [draft] = useState(() => (artifact.versions ? null : artifact));   // opened from a chat answer, not saved yet
  const versions = item ? item.versions : [{ content: draft.content, ts: Date.now() }];
  const [vi, setVi] = useState(versions.length - 1);
  useSubBack(true, close);   // v5.34: Back closes the viewer
  const [view, setView] = useState(artifact.kind === "html" ? "preview" : "preview");
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const meta = item || draft;
  const [dataV, setDataV] = useState(0);   // v6.40 (C5): bumps to reload the page after its data is cleared
  const [hasData, setHasData] = useState(() => { try { return !!(item && localStorage.getItem(ARTDATA_KEY(item.id))); } catch (e) { return false; } });
  const clearData = async () => { if (!item || !(await askConfirm("Clear everything typed into this page?"))) return; try { localStorage.removeItem(ARTDATA_KEY(item.id)); } catch (e) {} setHasData(false); setDataV((v) => v + 1); };
  const pin = () => {
    const it = item || persist(content); if (!it) return;
    let done = false; try { done = !!(native && native.pinPage && native.pinPage(it.id, meta.title || "Attune")); } catch (e) {}
    flash && flash(done ? tr("Android will ask to add it to your home screen") : tr("This phone's home screen can't add it — open it from Artifacts"));
  };
  const content = (versions[vi] || versions[versions.length - 1]).content;
  useEffect(() => { setVi(versions.length - 1); }, [versions.length]);

  const persist = (c) => {
    const saved = saveArtifact({ id: item && item.id, kind: meta.kind, lang: meta.lang, title: meta.title, content: c, projectId: meta.projectId || "" });
    if (!saved) { flash && flash(tr("Storage is full — delete some artifacts")); return null; }
    setItem(saved); return saved;
  };
  const change = async () => {
    const want = ask.trim(); if (!want || !llm) return;
    setBusy(true);
    try {
      let next = null;
      if (meta.kind === "html" || meta.kind === "code") {
        const lang = meta.kind === "html" ? "html" : (meta.lang || "python");
        const ans = await llm(fixMessages({ task: meta.title, lang, code: content, change: want }), { maxTokens: 4000, temperature: 0.2 });
        const r = applyFix(ans, content, lang);
        if (r.how !== "none") next = r.code; else throw new Error(r.error || tr("No change came back"));
      } else {
        const ans = await llm([{ role: "system", content: "You revise documents. Apply the requested change and reply with the COMPLETE revised document in Markdown, nothing else." },
          { role: "user", content: `DOCUMENT:\n${content}\n\nCHANGE: ${want}` }], { maxTokens: 3000, temperature: 0.3 });
        next = String(ans || "").trim();
        if (!next) throw new Error(tr("No change came back"));
      }
      if (!item) persist(content);            // keep the original as version 1
      const saved = persist(next);
      if (saved) { setAsk(""); flash && flash(tr("New version saved")); }
    } catch (e) { flash && flash(String((e && e.message) || e)); }
    setBusy(false);
  };
  const download = async () => {
    const name = fileNameFor(meta);
    const mime = meta.kind === "html" ? "text/html" : meta.kind === "doc" ? "text/markdown" : "text/plain";
    if (saveFile) { try { await saveFile(name, content, mime); flash && flash(tr("Saved to Downloads: {f}", { f: name })); return; } catch (e) { flash && flash(String((e && e.message) || e)); return; } }
    try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([content], { type: mime })); a.download = name; a.click(); } catch (e) {}
  };

  return (
    <div className="calm att-shift fixed inset-0 z-[70] bg-[var(--c-bg)] text-[var(--c-ink)] flex flex-col" data-testid="artifact-viewer" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--c-ln)] bg-[var(--c-surf)]">
        <button onClick={close} className="w-11 h-11 grid place-items-center rounded-[12px] text-[var(--c-ink)] hover:bg-[var(--c-surf-2)]" title={tr("Close")} data-testid="artifact-close"><X size={20} /></button>
        <div className="flex-1 min-w-0">
          <p className="text-[15px] text-[var(--c-ink)] font-extrabold truncate m-0" dir="auto">{meta.title}</p>
          <p className="text-[11.5px] text-[var(--c-mut)] m-0">{meta.kind === "html" ? tr("Web page") : meta.kind === "doc" ? tr("Document") : tr("Program")}{versions.length > 1 ? " · " + tr("version {v} of {n}", { v: vi + 1, n: versions.length }) : ""}</p>
        </div>
        {meta.kind === "html" ? (
          <div className="flex gap-1 p-1 rounded-full border border-[var(--c-ln)] bg-[var(--c-bg)] text-[12.5px] font-extrabold">
            <button onClick={() => setView("preview")} className={`min-h-[36px] px-3 rounded-full ${view === "preview" ? "bg-[var(--c-soft)] text-[var(--c-acc)]" : "text-[var(--c-mut)]"}`}>{tr("Preview")}</button>
            <button onClick={() => setView("code")} className={`min-h-[36px] px-3 rounded-full ${view === "code" ? "bg-[var(--c-soft)] text-[var(--c-acc)]" : "text-[var(--c-mut)]"}`} data-testid="artifact-code">{tr("Code")}</button>
          </div>
        ) : null}
      </div>
      {versions.length > 1 ? (
        <div className="att-chips flex gap-1.5 overflow-x-auto px-3 py-1.5 border-b border-[var(--c-ln)]">
          {versions.map((v, i) => <button key={i} onClick={() => setVi(i)} className={chip(i === vi) + " shrink-0 h-9 min-h-[36px] px-3 tabular-nums"}>v{i + 1}</button>)}
        </div>
      ) : null}
      <div className="flex-1 min-h-0">
        <ArtifactBody key={vi + ":" + view + ":" + dataV} kind={view === "code" ? "code" : meta.kind} lang={meta.lang} content={content} dataId={item && meta.kind === "html" ? item.id : null} onData={() => setHasData(true)} />
      </div>
      <div className="border-t border-[var(--c-ln)] p-2 space-y-2 bg-[var(--c-surf)]">
        {llm ? (
          <div className="flex gap-2">
            <input value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") change(); }} dir="auto" data-testid="artifact-ask"
              placeholder={tr("Change it… e.g. make the header blue, add a contact form")} className={inp} disabled={busy} />
            <button onClick={change} disabled={busy || !ask.trim() || !modelReady} className={btnMain + " h-11 min-h-[44px] w-12 px-0 shrink-0"} data-testid="artifact-change">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}</button>
          </div>
        ) : null}
        <div className="flex gap-1.5 justify-around">
          <button onClick={() => { if (persist(content)) flash && flash(tr(meta.projectId ? "Saved to this work" : "Saved to Artifacts")); }} className="min-w-[56px] min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[12px] text-[11px] font-bold text-[var(--c-ink)] px-2 py-1 hover:bg-[var(--c-surf-2)]" data-testid="artifact-save"><Save size={17} />{item ? tr("Saved") : tr("Save")}</button>
          <button onClick={() => { try { navigator.clipboard.writeText(content); flash && flash(tr("Copied")); } catch (e) {} }} className="min-w-[56px] min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[12px] text-[11px] font-bold text-[var(--c-ink)] px-2 py-1 hover:bg-[var(--c-surf-2)]"><Copy size={17} />{tr("Copy")}</button>
          <button onClick={() => share(native, flash, content)} className="min-w-[56px] min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[12px] text-[11px] font-bold text-[var(--c-ink)] px-2 py-1 hover:bg-[var(--c-surf-2)]"><Share2 size={17} />{tr("Share")}</button>
          <button onClick={download} className="min-w-[56px] min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[12px] text-[11px] font-bold text-[var(--c-ink)] px-2 py-1 hover:bg-[var(--c-surf-2)]" data-testid="artifact-download"><Download size={17} />{tr("File")}</button>
          {meta.kind === "html" && native && native.pinPage ? <button onClick={pin} className="min-w-[56px] min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[12px] text-[11px] font-bold text-[var(--c-ink)] px-2 py-1 hover:bg-[var(--c-surf-2)]" data-testid="artifact-pin"><Pin size={17} />{tr("Home screen")}</button> : null}
          {hasData ? <button onClick={clearData} className="min-w-[56px] min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[12px] text-[11px] font-bold text-[var(--c-warn)] px-2 py-1 hover:bg-[var(--c-surf-2)]" data-testid="artifact-clear-data"><Eraser size={17} />{tr("Clear data")}</button> : null}
        </div>
      </div>
    </div>
  );
}

export function ArtifactsPage({ open }) {
  const [list, setList] = useState(() => loadArtifacts());
  useEffect(() => { const on = () => setList(loadArtifacts()); window.addEventListener("attune-artifacts-changed", on); return () => window.removeEventListener("attune-artifacts-changed", on); }, []);
  return (
    <div className="calm att-in space-y-4" data-testid="artifacts-page">
      <p className="text-[13px] text-[var(--c-mut)] leading-relaxed lg:max-w-[70ch]">{tr("Web pages, documents and programs from your chats. Open one to preview it full screen, change it by asking, or save it as a file.")}</p>
      {list.length === 0 ? (
        <div className={card + " p-5 text-center"}>
          <p className="text-3xl">🗂️</p>
          <p className="text-[14px] font-extrabold text-[var(--c-ink)] mt-2 mb-0">{tr("No artifacts yet.")}</p>
          <p className="text-[12px] text-[var(--c-mut)] mt-1">{tr("Ask Chat for a website, a report or a program, then tap its card and Save.")}</p>
        </div>
      ) : <div className={GRID3}>{list.map((a) => (
        <div key={a.id} className={card + " p-3.5 flex items-center gap-2"} data-testid="artifact-item">
          <button onClick={() => open(a)} className="flex-1 min-w-0 flex items-center gap-3 text-start">
            <span className={well + " text-xl"}>{a.kind === "html" ? "🌐" : a.kind === "doc" ? "📄" : "⌨️"}</span>
            <span className="min-w-0"><span className="block text-[14.5px] font-extrabold text-[var(--c-ink)] truncate" dir="auto">{a.title}</span>
              <span className="block text-[12px] text-[var(--c-mut)] tabular-nums">{new Date(a.updated).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })} · {tr("{n} versions", { n: a.versions.length })}</span></span>
          </button>
          <button onClick={() => { deleteArtifact(a.id); setList(loadArtifacts()); }} className={iconBtn} title={tr("Delete")}><Trash2 size={15} /></button>
        </div>
      ))}</div>}
    </div>
  );
}

/* ============================== Themes ============================== */
const BG_DOT = { auto: "linear-gradient(90deg,#F5F4F2 50%,#141313 50%)", slate: "#141313", black: "#000000", zinc: "#1C1C1F", stone: "#221D19", light: "#F5F4F2" };
export function ThemePicker({ theme, setTheme }) {
  const pick = (t) => { const next = { ...theme, ...t }; saveTheme(next); applyTheme(next); setTheme(next); };
  return (
    <div className="calm bg-transparent!" data-testid="theme-picker">
      {/* v10.0.3 (Ali, 16 Nov: Settings scrolled sideways — the nine colour dots were wider than the phone): the dots wrap */}
      {/* v10.9.1 (Ali's Settings screenshot: the label floated in the middle and the dots ran right-aligned on two rows): label on top */}
      <div className="mb-3">
        <span className="block text-[12px] font-bold text-[var(--c-mut)] mb-1.5">{tr("Colour")}</span>
        <div className="flex flex-wrap gap-0.5 min-w-0">
          {ACCENTS.map(([id, label]) => (
            <button key={id} onClick={() => pick({ accent: id })} title={tr(label)} aria-label={tr(label)} data-testid={"accent-" + id}
              className={`w-11 h-11 rounded-full border-2 flex items-center justify-center p-1.5 ${theme.accent === id ? "border-[var(--c-ink)]" : "border-transparent"}`}
              style={{ background: PALETTES[id]["500"], backgroundClip: "content-box" }}>{theme.accent === id ? <Check size={13} className="text-white" /> : null}</button>
          ))}
        </div>
      </div>
      {/* v10.3 G1 G2 G3 (Ali's OK, 17 Nov): Plain or Glass — glass follows light / dark like the rest */}
      <div className="mb-3" data-testid="theme-look">
        <span className="block text-[12px] font-bold text-[var(--c-mut)] mb-2">{tr("Look")}</span>
        <div className="flex flex-wrap gap-1.5">
          {[["plain", "Plain"], ["glass", "Glass"]].map(([id, label]) => (
            <button key={id} onClick={() => pick({ look: id })} data-testid={"look-" + id} aria-pressed={(theme.look || "plain") === id}
              className={chip((theme.look || "plain") === id) + " shrink-0"}>{tr(label)}</button>
          ))}
        </div>
      </div>
      <div>
        <span className="block text-[12px] font-bold text-[var(--c-mut)] mb-2">{tr("Background colour")}</span>
        <div className="flex flex-wrap gap-1.5">
          {BACKGROUNDS.map(([id, label]) => (
            <button key={id} onClick={() => pick({ bg: id })} data-testid={"bg-" + id} aria-pressed={theme.bg === id}
              className={chip(theme.bg === id) + " shrink-0 inline-flex items-center gap-1.5"}>
              {/* v10.9.1: each ground shows its colour, so a tap visibly changes something */}
              <i aria-hidden="true" className="inline-block w-3.5 h-3.5 rounded-full border border-[var(--c-ln)]" style={{ background: BG_DOT[id] }} />{tr(label)}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
export { loadTheme, applyTheme };
