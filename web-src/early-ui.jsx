/* ---- v10.9.13 REPAIR · D2A (Ali OK'd 28 Nov): the first release is 9 core pages (Chat + Your life: Home, Money, Follow-ups, To-dos & lists,
   Dates & papers, People & plans, Mind, Passwords). Everything else is still there, under "More (early)": it works, but it is still being
   finished — each page leaves "early" when it passes the same checklist (phone, foldable, computer; English and Egyptian). Nothing is
   removed or hidden from people who use it. */
import React from "react";
import { Radar, Heart, Plane, Folder, FileText, Languages, LayoutGrid, Hourglass } from "lucide-react";
import { tr } from "./i18n.js";

/** The pages that are not in the first release yet — [id, label, icon]. */
export const EARLY = [["agents", "Agents", Radar], ["care", "Health", Heart], ["travel", "Travel", Plane], ["projects", "Projects", Folder],
  ["booklib", "Documents & PDFs", FileText], ["translate", "Translate", Languages], ["tools", "All tools", LayoutGrid]];
/** The 9 core pages of the first release (Chat is "New chat" at the top of the menu). */
export const CORE = ["chat", "home", "money", "timeline", "lists", "radar", "life", "memory", "passwords"];

export function EarlyPage({ navTo, wide }) {
  return (
    <div className={"mx-auto w-full px-4 pt-3 pb-24 " + (wide ? "max-w-2xl" : "")} data-testid="early-page">
      <div className="rounded-[16px] border border-[var(--c-ln)] bg-[var(--c-soft)] p-3.5 flex gap-2.5 items-start mb-3" data-testid="early-note">
        <Hourglass size={18} className="text-[var(--c-acc)] shrink-0 mt-0.5" />
        <p className="m-0 text-[13.5px] text-[var(--c-ink)]">{tr("Still being finished. They work, but may have rough edges — tell Attune if something is wrong.")}</p>
      </div>
      <div className="rounded-[16px] border border-[var(--c-ln)] bg-[var(--c-surf)] overflow-hidden">
        {EARLY.map(([id, label, Icon]) => (
          <button key={id} onClick={() => navTo(id)} data-testid="early-row" data-id={id}
            className="w-full min-h-[52px] flex items-center gap-3 px-4 text-start border-b border-[var(--c-ln)] last:border-b-0 hover:bg-[var(--c-surf-2)] active:bg-[var(--c-surf-2)]">
            <Icon size={18} className="text-[var(--c-acc)] shrink-0" />
            <span className="flex-1 text-[14.5px] font-bold text-[var(--c-ink)]">{tr(label)}</span>
            <span aria-hidden="true" className="rtl:-scale-x-100 text-[var(--c-mut)]">›</span>
          </button>))}
      </div>
    </div>
  );
}
