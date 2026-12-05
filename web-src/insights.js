/* ---- v8.8 "Attune noticed" — very smart (Ali, 30 Oct 2026: "make Attune noticed very very smart and the app exceptionally
   smart"). Code reads the connected memory (links.js items, People cards) and finds what a careful friend with your notebook
   would point out — each finding with the numbers behind it, ranked by how much it matters today:
     rhythm      you pay someone / something on a beat (the barber every ~3 weeks) → the next one is due; or it is late
     owed        money someone owes you, left for weeks
     surge       a topic running far above your usual this month (eating out 2.1× your usual)
     rise        the same bill / person costing more than last time (internet 450 → 520)
     twice       the same amount to the same place the same day — charged twice?
     big         this month's one big expense, against your usual
     newName     a name you keep writing with no card yet → add them
     notes       money your notes say moved that Money doesn't have
     goalPace    a goal behind the pace its date needs
     goalFind    an agent's find that fits a goal (the Makkah hotel vs the Umrah money)
   You can dismiss each one (gone for 30 days); a kind you dismiss three times is shown less. No AI — exact and instant.
   Pure; tests: tests/unit/v880insights.test.mjs.                                                                        */
import { dateLocale, tr } from "./i18n.js";   // v9.9.39: each line in the person's language (was English in 18 languages)
import { itemsOf, tagOf, TOPICS, topicName } from "./links.js";
import { newNames, labelOf } from "./entities.js";

export const SEEN_KEY = "attune:noticed:v1";
const DAY = 864e5;
const n0 = (v) => Math.round(v).toLocaleString("en-US");
const ymd = (ts) => new Date(ts).toISOString().slice(0, 10);
const fmtDay = (ts, ar) => new Date(ts).toLocaleDateString(dateLocale() || "en-GB", { weekday: "short", day: "numeric", month: "short" });
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
// a payment's "who / what": the card it names, else its note made plain ("Netflix", «الحلاق») — for rhythms and rises
const keyOf = (it, t, dir) => {
  const p = t.people.find((x) => !x.endsWith("?"));
  if (p) { const c = dir.items.find((x) => x.id === p); return c ? { k: "p:" + p, name: c.name, person: p } : null; }
  const n = String(it.title || "").toLowerCase().replace(/[\d٠-٩.,:;()\-–—]+/g, " ").replace(/\s+/g, " ").trim();
  return n.length >= 3 && n.length <= 40 ? { k: "n:" + n, name: it.title.replace(/[\d٠-٩.,]+/g, "").trim().slice(0, 40) || it.title } : null;
};

/** Everything worth saying today: [{ k (kind), id (stable, for dismissing), score 0–100, en, ar, open, person?, act? }], best first. */
export function insights(stores = {}, dir = { items: [] }, { now = Date.now(), seen = {}, notesPending = 0 } = {}) {
  const out = [], push = (x) => { out.push(x); };
  const items = itemsOf(stores), goals = ((stores.pots && stores.pots.pots) || []).map((p) => p.name).filter(Boolean);
  // (4 Dec, Ali: "much faster in every page"): only payments and follow-ups use the names / topics found in them — notes, Mind, dates
  // were tagged too and thrown away (1,500 notes ≈ 0.4 s at phone speed on every start). Same findings, a fraction of the work.
  const isPay = (it) => it.src === "money" && it.sign < 0 && it.amount > 0 && it.ts, isOwed = (it) => it.src === "followups" && it.sign > 0 && !it.done && (it.left == null || it.left > 0);
  const tagged = items.filter((it) => isPay(it) || isOwed(it)).map((it) => ({ it, t: tagOf(it, dir, goals) }));
  const pays = tagged.filter((x) => isPay(x.it));
  const cur = (stores.ledger && stores.ledger.currency) || "";

  // ---- rhythm: a beat in the payments to one person / thing
  const groups = new Map();
  for (const x of pays) { const k = keyOf(x.it, x.t, dir); if (!k) continue; const g = groups.get(k.k) || { ...k, list: [] }; g.list.push(x.it); groups.set(k.k, g); }
  for (const g of groups.values()) {
    const l = g.list.sort((a, b) => a.ts - b.ts); if (l.length < 3) continue;
    const gaps = l.slice(1).map((x, i) => (x.ts - l[i].ts) / DAY).filter((d) => d >= 1);
    if (gaps.length < 2) continue;
    const beat = median(gaps), spread = median(gaps.map((d) => Math.abs(d - beat)));
    if (beat < 5 || beat > 120 || spread > Math.max(3, beat * 0.25)) continue;   // a real beat: steady within a quarter
    const last = l[l.length - 1], next = last.ts + beat * DAY, inDays = Math.round((next - now) / DAY), amt = median(l.map((x) => x.amount));
    const every = beat >= 27 && beat <= 33 ? ["every month", "كل شهر"] : beat >= 6 && beat <= 8 ? ["every week", "كل أسبوع"] : [`every ~${Math.round(beat)} days`, `كل ~${Math.round(beat)} يوم`];
    const everyT = beat >= 27 && beat <= 33 ? tr("every month") : beat >= 6 && beat <= 8 ? tr("every week") : tr("every ~{n} days", { n: Math.round(beat) });
    if (inDays >= -1 && inDays <= 3) push({ k: "rhythm", id: "rhythm:" + g.k + ":" + ymd(next), score: 78 - Math.max(0, inDays) * 4, open: g.person ? "people" : "money", person: g.person,
      en: tr("You pay {name} {every} (about {amt}) — the next one is {when}.", { name: g.name, every: everyT, amt: (n0(amt) + " " + cur).trim(), when: inDays <= 0 ? tr("due now") : tr("around {d}", { d: fmtDay(next) }) }), ar: `بتدفع لـ${g.name} ${every[1]} (حوالي ${n0(amt)} ${cur}) — الجاية ${inDays <= 0 ? "دلوقتي" : "حوالي " + fmtDay(next, true)}.`,
      act: { kind: "remind", text: `${g.name} ~${n0(amt)} ${cur}`, at: Math.max(now + 3600e3, next) } });
    else if (inDays < -Math.max(4, beat * 0.5) && inDays > -beat * 2 && /bill|internet|فاتور|اشتراك|نت|كهربا|subscription|rent|ايجار/i.test(g.name + " " + l.map((x) => x.text).join(" ")))
      push({ k: "rhythm", id: "late:" + g.k + ":" + ymd(next), score: 70, open: "money", en: tr("{name} usually comes {every} — it's {n} days late. Paid somewhere else?", { name: g.name, every: everyT, n: -inDays }), ar: `${g.name} بييجي ${every[1]} — متأخر ${-inDays} يوم. اتدفع من حتة تانية؟` });
  }
  // ---- owed: money someone owes you, waiting for weeks
  for (const x of tagged.filter((x) => isOwed(x.it))) {
    const age = Math.round((now - x.it.ts) / DAY); if (age < 21) continue;
    const left = x.it.left != null ? x.it.left : x.it.amount, who = x.it.who || x.it.title;
    const pid = x.t.people.find((p) => !p.endsWith("?"));
    push({ k: "owed", id: "owed:" + x.it.id + ":" + Math.floor(age / 14), score: Math.min(74, 50 + Math.floor(age / 7) * 3), open: pid ? "people" : "life", person: pid,
      en: tr("{who} has owed you {amt} for {span}. A gentle reminder?", { who, amt: (n0(left) + " " + cur).trim(), span: age >= 60 ? tr("{n} months", { n: Math.round(age / 30) }) : tr("{n} weeks", { n: Math.round(age / 7) }) }), ar: `${who} عليه ${n0(left)} ${cur} من ${age >= 60 ? Math.round(age / 30) + " شهور" : Math.round(age / 7) + " أسابيع"}. نفكّره بلطف؟` });
  }
  // ---- surge: a topic far above its usual this month (vs the 3 months before)
  // (5 Dec, speed): a UTC day is all in one month — worked out once per day, not once per payment (the same "2026-12" text)
  const YM = new Map(), ym = (ts) => { const d = Math.floor(ts / DAY); let m = YM.get(d); if (m === undefined) { m = new Date(ts).toISOString().slice(0, 7); YM.set(d, m); } return m; }, thisM = ym(now);
  const prevMs = [1, 2, 3].map((k) => { const d = new Date(now); d.setDate(1); d.setMonth(d.getMonth() - k); return ym(d.getTime()); });
  const dayOfMonth = new Date(now).getDate();
  // (5 Dec, speed): each payment's month worked out once — the old code made it again for every topic and month (~25 × 4 × every payment).
  // The sums are added in the same order as before, so the numbers are the same to the last digit.
  const months = new Set([thisM, ...prevMs]), payM = pays.map((x) => { const m = ym(x.it.ts); return months.has(m) ? m : null; });
  for (const [key] of TOPICS) {
    const of = (m) => { let a = 0; for (let i = 0; i < pays.length; i++) if (payM[i] === m && pays[i].t.topics.includes(key)) a = a + pays[i].it.amount; return a; };
    const nowSum = of(thisM), usual = prevMs.map(of), avg = usual.reduce((a, b) => a + b, 0) / 3;
    if (usual.filter((v) => v > 0).length < 2 || avg <= 0) continue;
    const ratio = nowSum / avg;
    if (ratio >= 1.5 && nowSum - avg >= Math.max(300, avg * 0.3)) push({ k: "surge", id: "surge:" + key + ":" + thisM, score: Math.min(72, 52 + Math.round((ratio - 1.5) * 20)) + (dayOfMonth < 20 ? 6 : 0), open: "money",
      en: tr(dayOfMonth < 20 ? "{topic} is {r}× your usual this month — {now} vs about {avg}, and the month isn't over." : "{topic} is {r}× your usual this month — {now} vs about {avg}.", { topic: tr(topicName(key)), r: ratio.toFixed(1), now: (n0(nowSum) + " " + cur).trim(), avg: n0(avg) }), ar: `${topicName(key, true)} ${ratio.toFixed(1)}× المعتاد الشهر ده — ${n0(nowSum)} ${cur} بدل حوالي ${n0(avg)}${dayOfMonth < 20 ? "، والشهر لسه مخلصش" : ""}.` });
  }
  // ---- rise: the same thing costing more than its last few times
  for (const g of groups.values()) {
    const l = g.list.sort((a, b) => a.ts - b.ts); if (l.length < 3) continue;
    const last = l[l.length - 1], before = median(l.slice(-4, -1).map((x) => x.amount));
    if (now - last.ts > 40 * DAY || before <= 0) continue;
    const up = (last.amount - before) / before;
    if (up >= 0.12 && last.amount - before >= 20) push({ k: "rise", id: "rise:" + g.k + ":" + last.id, score: 58 + Math.min(12, Math.round(up * 30)), open: g.person ? "people" : "money", person: g.person,
      en: tr("{name} went up: {last} last time, it was about {before} (+{p}%).", { name: g.name, last: (n0(last.amount) + " " + cur).trim(), before: n0(before), p: Math.round(up * 100) }), ar: `${g.name} غلي: ${n0(last.amount)} ${cur} آخر مرة، كان حوالي ${n0(before)} (+${Math.round(up * 100)}%).` });
  }
  // ---- twice: the same amount to the same place on the same day (the last 10 days)
  const recent = pays.filter((x) => now - x.it.ts < 10 * DAY), seenPair = new Set();
  for (let i = 0; i < recent.length; i++) for (let j = i + 1; j < recent.length; j++) {
    const a = recent[i].it, b = recent[j].it;
    if (a.amount !== b.amount || ymd(a.ts) !== ymd(b.ts) || a.amount < 50) continue;
    const ka = keyOf(a, recent[i].t, dir), kb = keyOf(b, recent[j].t, dir); if (!ka || !kb || ka.k !== kb.k || seenPair.has(ka.k + ymd(a.ts))) continue;
    seenPair.add(ka.k + ymd(a.ts));
    push({ k: "twice", id: "twice:" + a.id + ":" + b.id, score: 88, open: "money", en: tr("{amt} to {name} twice on {day} — charged twice, or two real payments?", { amt: (n0(a.amount) + " " + cur).trim(), name: ka.name, day: fmtDay(a.ts) }), ar: `${n0(a.amount)} ${cur} لـ${ka.name} مرتين يوم ${fmtDay(a.ts, true)} — اتخصموا مرتين ولا دول دفعتين فعلاً؟` });
  }
  // ---- big: this month's one big expense against your usual size
  { const month = pays.filter((x, i) => payM[i] === thisM), all = pays.filter((x) => now - x.it.ts < 120 * DAY).map((x) => x.it.amount);
    const typical = median(all), top = month.sort((a, b) => b.it.amount - a.it.amount)[0];
    if (top && all.length >= 10 && typical > 0 && top.it.amount >= typical * 8 && top.it.amount >= 1000 && now - top.it.ts < 7 * DAY)
      push({ k: "big", id: "big:" + top.it.id, score: 50, open: "money", en: tr("A big one: {amt} for {title} — your usual payment is about {typ}. Planned?", { amt: (n0(top.it.amount) + " " + cur).trim(), title: top.it.title, typ: n0(typical) }), ar: `مبلغ كبير: ${n0(top.it.amount)} ${cur} لـ${top.it.title} — المعتاد حوالي ${n0(typical)}. كان مخطط له؟` }); }
  // ---- newName: a name you keep writing that has no card yet
  { const met = new Map();
    for (const x of items.filter((x) => (x.src === "money" || x.src === "notes" || x.src === "mind") && now - x.ts < 60 * DAY)) for (const nm of newNames([x.title, x.text].join(" "), dir)) { const k = nm.toLowerCase(); met.set(k, { name: nm, n: ((met.get(k) || {}).n || 0) + 1 }); }
    const best = [...met.values()].filter((m) => m.n >= 2).sort((a, b) => b.n - a.n)[0];
    if (best) push({ k: "newName", id: "name:" + best.name.toLowerCase(), score: 46 + Math.min(10, best.n * 2), open: "people", en: tr("You've written “{name}” {n} times — add them to People so Attune links everything about them?", { name: best.name, n: best.n }), ar: `كتبت «${best.name}» ${best.n} مرات — تضيفه للناس عشان Attune يربط كل حاجة عنه؟` }); }
  // ---- notes: money your notes say moved, not in Money yet
  if (notesPending > 0) push({ k: "notes", id: "notes:" + notesPending + ":" + ymd(now), score: 60, open: "money", en: notesPending === 1 ? tr("1 payment in your notes isn't in Money yet — one tap each.") : tr("{n} payments in your notes aren't in Money yet — one tap each.", { n: notesPending }), ar: `${notesPending} ${notesPending === 1 ? "دفعة" : "دفعات"} في ملاحظاتك لسه مش في الفلوس — دوسة واحدة لكل واحدة.` });
  // ---- goals: behind the pace the date needs; and an agent's find that fits a goal
  for (const p of (stores.pots && stores.pots.pots) || []) {
    if (!(p.target > 0) || !p.by) continue;
    const end = Date.parse(p.by + "-28T12:00:00"); if (!isFinite(end) || end < now) continue;
    const months = Math.max(1, Math.round((end - now) / (30 * DAY))), left = Math.max(0, p.target - (p.saved || 0)), need = left / months;
    const lastPut = (p.log || []).filter((x) => now - Date.parse(x.d) < 35 * DAY).reduce((a, x) => a + (+x.a || 0), 0);
    if (left > 0 && lastPut < need * 0.6) push({ k: "goalPace", id: "pace:" + p.id + ":" + thisM, score: 62, open: "planner",
      en: tr(lastPut ? "{name}: {left} still to go — about {need} a month to make {by}; this month {put} so far." : "{name}: {left} still to go — about {need} a month to make {by}; nothing put aside this month yet.", { name: p.name, left: (n0(left) + " " + cur).trim(), need: n0(need), by: p.by, put: n0(lastPut || 0) }), ar: `${p.name}: فاضل ${n0(left)} ${cur} — حوالي ${n0(need)} في الشهر عشان تلحق ${p.by}${lastPut ? `؛ الشهر ده ${n0(lastPut)} لحد دلوقتي` : "؛ لسه محوّشتش حاجة الشهر ده"}.` });
    const gTopics = TOPICS.filter((t) => t[3].test(p.name)).map((t) => t[0]);
    for (const a of (stores.agents && stores.agents.agents) || []) {
      const best = a.best3 && a.best3[0]; if (!best || !best.price) continue;
      const aTopics = TOPICS.filter((t) => t[3].test(a.title + " " + (a.site || "") + " " + (best.text || ""))).map((t) => t[0]);
      if (!gTopics.some((k) => aTopics.includes(k)) && !String(a.title).toLowerCase().includes(String(p.name).toLowerCase())) continue;
      const have = p.saved || 0;
      push({ k: "goalFind", id: "find:" + a.id + ":" + p.id + ":" + Math.round(best.price), score: 64, open: "agents",
        en: tr(have >= best.price ? "Your agent found {item} at {price} — your {goal} goal has {have} of {target} saved, enough for it." : "Your agent found {item} at {price} — your {goal} goal has {have} of {target} saved.", { item: best.name || a.title, price: n0(best.price), goal: p.name, have: n0(have), target: n0(p.target) }),
        ar: `الوكيل لقى ${best.name || a.title} بـ${n0(best.price)} — هدف ${p.name} فيه ${n0(have)} من ${n0(p.target)}${have >= best.price ? "، يكفّيه" : ""}.` });
    }
  }
  // ---- what you dismissed stays away for 30 days; a kind dismissed 3 times is shown less
  const gone = seen.gone || {}, mute = seen.mute || {};
  return out.filter((x) => !(gone[x.id] && now - gone[x.id] < 30 * DAY)).map((x) => ({ ...x, score: x.score - Math.min(30, (mute[x.k] || 0) * 10) }))
    .sort((a, b) => b.score - a.score);
}
export function loadSeen(st = typeof localStorage !== "undefined" ? localStorage : null) { try { const v = JSON.parse((st && st.getItem(SEEN_KEY)) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } }
/** "Not useful" on a finding: gone for 30 days, and its kind counts toward being shown less. */
export function dismiss(seen, x, now = Date.now()) { const s = { gone: { ...(seen.gone || {}) }, mute: { ...(seen.mute || {}) } }; s.gone[x.id] = now; s.mute[x.k] = (s.mute[x.k] || 0) + 1; return s; }
export function saveSeen(v, st = typeof localStorage !== "undefined" ? localStorage : null) { try { st && st.setItem(SEEN_KEY, JSON.stringify(v)); } catch (e) {} return v; }

/* v10.6 (smoothness: Home took up to 1.5 s to come back on a phone filled like Ali's — "Attune noticed" matched every payment against
   every person each time Home opened): the same stores (same number of things, the same newest one), the same people, the same hour
   → the same answer, remembered. */
const fpAgents = (x) => { const a = (x && x.agents) || []; return a.length + ":" + a.map((g) => String(g && g.id) + ((g && g.best3 && g.best3[0] && g.best3[0].price) || "")).join(","); };
const fp = (x) => { const a = Array.isArray(x) ? x : (x && (x.txns || x.items || x.pots)) || []; const z = a[a.length - 1]; return a.length + ":" + (z ? String(z.id || z.ts || z.at || "") + String(z.amount || "") + String(z.done || "") : ""); };
// (v10.9.9 A3: Attune's own saved chat answers changed the key on EVERY question — the whole look ran again each time, ~0.5 s on a full
// phone; only what the person saved counts now)
const AUTO = new Set(["chat", "ask", "instant", "copilot", "web", "research"]);
const fpOwn = (m) => { if (!Array.isArray(m)) return fp(m); let n = 0, t = 0; for (const r of m) if (r && !AUTO.has(r.kind)) { n++; if ((r.ts || 0) > t) t = r.ts || 0; } return n + ":" + t; };
// (4 Dec, Ali: "much faster"): Home asks with the notes count, the brain (every Chat answer) without it — with ONE kept answer each threw
// the other's away, so both were worked out again at every start (~0.3 s at phone speed). A few answers are kept; a caller that does not
// give the notes count (the brain) takes the one Home worked out for the same stores.
const KEPT = new Map();
export function insightsCached(stores = {}, dir = { items: [] }, opts = {}) {
  const now = opts.now || Date.now();
  // (5 Dec, speed): only what the findings read is in the key — reminders and dates are never used by them, and People & plans saving its
  // reminders as Attune starts made it all run twice (~0.2 s at phone speed); the agents' finds ARE used (goalFind) and were missing
  const base = [fp(stores.ledger), fp(stores.life), fp(stores.pots), fpAgents(stores.agents), fpOwn(stores.memory), fp(dir), JSON.stringify(opts.seen || {}).length, Math.floor(now / 3600e3)].join("|");
  const np = opts.notesPending || 0, hit = KEPT.get(base);
  if (hit && (opts.notesPending === undefined || hit.has(np))) return opts.notesPending === undefined ? (hit.get(np) || [...hit.values()].pop()) : hit.get(np);
  const v = insights(stores, dir, opts);
  if (!KEPT.has(base)) { if (KEPT.size >= 4) KEPT.delete(KEPT.keys().next().value); KEPT.set(base, new Map()); }
  const m = KEPT.get(base); if (m.size >= 8) m.clear(); m.set(np, v); return v;
}
