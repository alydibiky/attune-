/* ---- REPAIR P3 (29 Nov) — ONE answer to "is this debt still open, and how much is left?" for every page. Chat's "who owes me?" counted
   a debt that was ended (paid off and closed) and one that was deleted (Karim, Tarek: 2,800 instead of Laila's 2,000); the month's review
   counted them too; the brain skipped the ended ones but kept the deleted. Now Chat, Home, the month review, the brain and Follow-ups
   ask stillOpen() / leftOf() here. Pure (life.js reads the schedule). Tests: tests/unit/v10914debts.test.mjs. */
import { progressOf } from "./life.js";
/** A commitment that still exists: not deleted, not ended (closed), not marked done. */
export const stillOpen = (c) => !!c && !c.del && !c.deleted && !c.ended && !c.done;
/** What is still owed on it — an open loan with no instalments still owes its amount less what was paid; a plan that repeats (rent,
 *  Netflix) has no "left" (null). */
export function leftOf(c, now = Date.now()) {
  if (!c) return 0;
  const p = progressOf(c, now);
  if (p.left == null && !c.every && +c.amount > 0) return Math.max(0, +c.amount - (p.paidAmount || 0));
  return p.left;
}
const KINDS = /^(?:debt|installment|loan|circle)$/;
/** The open debts: [{ c, left }] — dir "in" (people owe you) / "out" (you owe), or both. */
export function openDebts(life, { dir = "", now = Date.now() } = {}) {
  return ((life && life.items) || []).filter((c) => stillOpen(c) && KINDS.test(c.kind || "") && (!dir || (dir === "in" ? c.dir === "in" : c.dir !== "in")))
    .map((c) => ({ c, left: leftOf(c, now) })).filter((x) => x.left == null || x.left > 0);
}
