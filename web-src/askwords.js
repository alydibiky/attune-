/* ---- v10.9.13 REPAIR D3A: the words people put IN FRONT of a question — one place, for every reader that asks "is this a question about
   my data?" (lifeask.chatAsk, egyask.egyToEnglish). The 10,000 HARD run (tests/nothing/gen.mjs) found "Q: …", "1) …", "quick q | …",
   "attune, …", "so... hey …", and a time span said first ("this month, how much did I spend on uber?") all hiding the question.
   frontOf(q) → the question with them taken off; a span said first is moved to the end, so the time it asks about is kept. Pure. */
const LABEL = /^(?:q\s*[:.)-]|[\d٠-٩]{1,2}\s*[).:-]|\((?:money|quick|q|question)\)|question|quick q(?:uestion)?|quick one|real quick|honest q|سؤال سريع|بسرعة|بسرعه|btw|so+|ok so|okay so|ok|okay|hey|hi|hello|pls|please|plz|attune|ya attune|um+|uh+|hmm+|سؤال|بص|بقولك|طب|طيب|هو|يا اتيون|يا أتيون|يا إتيون|ممكن)(?![\p{L}])/iu;
const SEP = /^(?:[\s,،:;|.…\-—–!👉]|\p{Extended_Pictographic}|\uFE0F)+/u;   // (REPAIR P2: an emoji between the words in front too — "Question: 🙏 …")
const SPAN = /^(?:this month(?: so far)?|so far|this week|last week|last month|this year|today|yesterday|in the last [\d٠-٩]+ (?:days?|weeks?|months?)|over the last [\d٠-٩]+ (?:days?|weeks?|months?)|since the [\d٠-٩]+(?:st|nd|rd|th)?|الشهر ده|الشهر اللي فات|الاسبوع ده|الأسبوع ده|النهارده|امبارح|لحد دلوقتي|(?:في )?آخر [\d٠-٩]+ (?:يوم|أيام|ايام))(?![\p{L}])/iu;
export function frontOf(q0) {
  let q = String(q0 || "").replace(/[\u200e\u200f\u061c]/g, "").replace(/^[\s\p{Extended_Pictographic}\uFE0F]+/u, "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, " ").trim(), span = "";
  for (let i = 0; i < 8; i++) {
    const before = q;
    q = q.replace(SEP, "");
    // (a span first — "so far" is a span, not the filler "so")
    const s = SPAN.exec(q); if (s && /^[\s,،:;|.…\-—–]*\S/.test(q.slice(s[0].length))) { span = span ? span + " " + s[0] : s[0]; q = q.slice(s[0].length); continue; }
    const m = LABEL.exec(q); if (m) q = q.slice(m[0].length);
    if (q === before) break;
  }
  q = q.replace(SEP, "").trim();
  if (!span) return q;
  // the span goes to the end, before the question mark / tail
  const tail = /(?:[\s?؟!.…()]|\p{Extended_Pictographic}|\uFE0F|(?<![\p{L}])(?:ok|okay|thanks|thx|pls|please|roughly|approx|تمام|شكرا|شكرًا|تقريبا)(?![\p{L}]))*$/iu.exec(q)[0];
  return q.slice(0, q.length - tail.length) + " " + span + tail;
}

/** REPAIR P2 — ONE clean-up for an order typed in Chat / Home / voice (tests/bank10k/gen.mjs): the words people put around it are not part of it —
 *  a greeting / "quick one —" / «بقولك» in front; "thanks", «شكرا», "xx", ":)", "!!" at the end; emoji, ✅, direction marks, line breaks.
 *  Used by actions.cancelAsk, life.splitOf and doit.understand (never changes the words in the middle). */
// ("now" is never taken off: "car wash is 800 now" is a change of the plan, not "car wash 800")
export function tidyOrder(s0) {
  let t = String(s0 || "").replace(/[‎‏‪-‮⁦-⁩؜]/g, "").replace(/\p{Extended_Pictographic}|️|[✅✔]/gu, " ").replace(/\s+/g, " ").trim();
  for (let k = 0; k < 5; k++) t = t.replace(/^(?:(?:yo|um+|uh+|ok(?:ay)?|so|ok so|pls|plz|please|hey|hi|btw|attune|quick one|يا\s*(?:اتيون|أتيون|إتيون)|طيب|طب|بص|بقولك|معلش|هو)(?:[\s,!:.;،؛—–-]+|$))/i, "").trim();
  for (let k = 0; k < 6; k++) t = t.replace(/(?:[\s,]+|^)(?:please|pls|plz|thanks|thank you|thx|ok|okay|xx+|:\)|:-\)|;\)|<3|شكرا|شكراً|لو سمحت|تمام|بقى|!+|\.+)$/i, "").trim().replace(/[.!,]+$/, "").trim();
  return t;
}
