// v10.9.13 REPAIR D6A — ONE subscriptions list, 10,000 HARD composed households (Ali's rule).
// Each household gets 1–5 subscriptions; each one is seen through a random mix of sources — what the person told Attune (People & plans,
// any spelling), Money entries (bank-style notes), Gmail receipts (to one or TWO email accounts), money notifications — written in many
// ways and hardened (tests/lib/hard.mjs). What subslist.subsList() must give:
//   · exactly one line per (service, email account) — the same subscription from 2–4 sources is ONE line; two accounts are TWO
//   · each line lists every source it was seen in (told · money · receipt · message)
//   · totals per currency, never EGP + USD added
//   · "I cancelled it" removes the line (and ends the People & plans card); a charge after that day brings it back
// node tests/subslist/gen.mjs [seed] [n]
import { harden, shapeReport } from "../lib/hard.mjs";
globalThis.localStorage = globalThis.localStorage || { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const S = await import("../../web-src/subslist.js");
const O = await import("../../web-src/overpay.js");
export const NOW = Date.parse("2026-11-28T12:00:00");
const mk = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
// [shown name, told spellings, note spellings (Money), receipt sender, currency, amounts]
const SV = [["Netflix", ["Netflix", "netflix", "نتفليكس", "Netflix premium"], ["NETFLIX.COM", "Netflix", "netflix subscription", "NETFLIX.COM AMSTERDAM"], "Netflix <info@account.netflix.com>", "EGP", [120, 240, 310]],
  ["Spotify", ["Spotify", "spotify premium"], ["SPOTIFY", "Spotify P0F2A", "spotify"], "Spotify <no-reply@spotify.com>", "EGP", [60, 100]],
  ["Shahid", ["Shahid VIP", "شاهد VIP", "shahid"], ["SHAHID VIP", "Shahid.net"], "Shahid <noreply@shahid.net>", "EGP", [99, 150]],
  ["Claude", ["Claude Pro", "claude pro"], ["ANTHROPIC CLAUDE.AI", "CLAUDE.AI SUBSCRIPTION"], "Anthropic <billing@anthropic.com>", "USD", [20, 100]],
  ["ChatGPT", ["ChatGPT Plus", "chatgpt"], ["OPENAI *CHATGPT SUBSCR", "OpenAI ChatGPT"], "OpenAI <noreply@tm.openai.com>", "USD", [20]],
  ["YouTube Premium", ["YouTube Premium", "youtube premium"], ["GOOGLE *YOUTUBE PREMIUM", "YouTube Premium"], "YouTube <no-reply@youtube.com>", "EGP", [60, 90]],
  ["Anghami", ["Anghami Plus", "أنغامي"], ["ANGHAMI", "Anghami Plus"], "Anghami <noreply@anghami.com>", "EGP", [50, 75]],
  ["iCloud+", ["iCloud", "icloud+"], ["APPLE.COM/BILL ICLOUD", "iCloud storage"], "Apple <no_reply@email.apple.com>", "USD", [1, 3]],
  ["OSN+", ["OSN+", "osn plus"], ["OSN+ STREAMING", "OSN"], "OSN+ <noreply@osnplus.com>", "EGP", [150, 199]],
  ["Microsoft 365", ["Microsoft 365", "office 365"], ["MICROSOFT*365", "Microsoft 365 Family"], "Microsoft <microsoft-noreply@microsoft.com>", "USD", [7, 10]]];
const ACCTS = ["work@company.com", "me.home@gmail.com", "ali.92@outlook.com", "family@gmail.com"];

export function gen(seed = 1, n = 10000) {
  const rnd = mk(seed), pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), cases = [];
  for (let i = 0; i < n; i++) {
    const k = int(1, 5), pool = [...SV].sort(() => rnd() - 0.5).slice(0, k);
    const life = { items: [] }, txns = [], emails = [], notes = [], want = [];
    for (const sv of pool) {
      const [name, toldS, noteS, sender, cur, amts] = sv, amount = pick(amts);
      // where it is seen (at least one): told · money · receipt · message
      let src = ["told", "money", "receipt", "message"].filter(() => rnd() < 0.5); if (!src.length) src = [pick(["told", "money", "receipt", "message"])];
      // two accounts only with receipts (the bank SMS / Money don't say which account)
      const two = src.includes("receipt") && rnd() < 0.3, accts = two ? [ACCTS[0], ACCTS[1]] : [pick(ACCTS)];
      const day = int(1, 25), d = (m) => `2026-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (src.includes("told")) life.items.push({ id: "l" + i + name, kind: "subscription", title: harden(pick(toldS), rnd, { human: true, allowCut: false, keep: /\w{3}/ }), amount, currency: cur, every: "month", start: "2026-0" + int(1, 9) + "-" + String(day).padStart(2, "0") });
      if (src.includes("money")) for (const m of [10, 11]) txns.push({ id: "t" + i + name + m, type: "expense", amount, cat: pick(["bills", "subscriptions", "fun"]), note: pick(noteS), date: d(m), account: cur === "USD" ? "u" : "a1" });
      if (src.includes("receipt")) for (const a of accts) for (const m of [10, 11]) emails.push({ id: "e" + i + name + a + m, kind: "email", from: sender, to: a,
        title: pick([`Your receipt from ${name}`, `${name} — payment received`, `Receipt for your ${name} subscription`, `Your ${name} invoice`]),
        text: harden(pick([`Charged ${cur === "USD" ? "$" + amount + ".00" : "EGP " + amount + ".00"} for ${name} — monthly plan`, `${name}: we received your payment of ${cur} ${amount}.00. Your plan renews monthly.`, `Amount paid: ${cur === "USD" ? "$" : "EGP "}${amount}.00 · ${name} subscription`]), rnd, { keep: new RegExp(String(amount)), allowCut: false }),
        at: Date.parse(d(m) + "T09:" + String(int(10, 59))) });
      if (src.includes("message")) for (const m of [10, 11]) notes.push({ id: "n" + i + name + m, app: pick(["CIB", "NBE", "QNB"]), title: pick(["CIB", "NBE", "QNB"]),
        text: harden(pick([`Purchase ${cur} ${amount}.00 at ${pick(noteS)} with card **${int(1000, 9999)}`, `Your card was charged ${cur} ${amount}.00 at ${pick(noteS)}`, `تم خصم ${amount}.00 ${cur === "USD" ? "USD" : "جنيه"} من بطاقتك عملية شراء من ${pick(noteS)}`]), rnd, { keep: new RegExp(String(amount)), allowCut: false, sms: true }),
        ts: Date.parse(d(m) + "T10:" + String(int(10, 59))) });
      for (const a of src.includes("receipt") ? accts : [""]) want.push({ name, cur, amount, acct: two ? a : "", src: src.filter((x) => x !== "receipt" || true) });
    }
    const ledger = { currency: "EGP", accounts: [{ id: "a1", currency: "EGP" }, { id: "u", currency: "USD" }], txns };
    cases.push({ id: i, life, ledger, emails, notes, want, cancel: rnd() < 0.3 ? pick(pool)[0] : "" });
  }
  return cases;
}
const lineOf = (lines, w) => lines.filter((l) => O.serviceOf(l.name) === w.name || l.name.toLowerCase().startsWith(w.name.toLowerCase()) || S.brandOf(l.name) === S.brandOf(w.name)).filter((l) => !w.acct || (l.acct || "").toLowerCase() === w.acct);
/** → what went wrong ([] = right). */
export function check(c) {
  const R = O.overpayCheck({ ledger: c.ledger, notes: c.notes, emails: c.emails, now: NOW });
  const v = S.subsList({ life: c.life, R, ledger: c.ledger, now: NOW }), bad = [];
  if (v.lines.length !== c.want.length) bad.push(`${v.lines.length} lines, want ${c.want.length}: ${v.lines.map((l) => l.name + "[" + l.sources + "]").join(", ")} ‖ want ${c.want.map((w) => w.name + (w.acct ? "(" + w.acct + ")" : "") + "[" + w.src + "]").join(", ")}`);
  for (const w of c.want) {
    const ls = lineOf(v.lines, w);
    if (ls.length !== 1) { bad.push(`${w.name}${w.acct ? " (" + w.acct + ")" : ""}: ${ls.length} lines`); continue; }
    const l = ls[0];
    // every source it was really seen in (a bank message and a Money entry are both "Money's payments" to the person — either word is right)
    // (two email accounts: only the receipt says which account — the bank message, Money's entry and "You told me" belong to one of
    // the two lines, so they are looked for on the two together)
    const pair = w.acct ? lineOf(v.lines, { ...w, acct: "" }) : [l], has = (k) => pair.some((x) => x.sources.includes(k));
    for (const s of w.src) { const ok = s === "receipt" ? l.sources.includes("receipt") : s === "message" ? has("message") || has("money") : has(s); if (!ok) bad.push(`${w.name}: source ${s} missing (${l.sources})`); }
    if (l.currency !== w.cur) bad.push(`${w.name}: ${l.currency} ≠ ${w.cur}`);
  }
  const want = {}; for (const w of c.want) want[w.cur] = (want[w.cur] || 0) + w.amount;
  for (const [cur, sum] of Object.entries(want)) if (Math.abs((v.perMonth[cur] || 0) - sum) > 0.6) bad.push(`total ${cur} ${v.perMonth[cur]} ≠ ${sum}`);
  if (Object.keys(v.perMonth).some((k) => !want[k])) bad.push("a currency that isn't there: " + JSON.stringify(v.perMonth));
  if (c.cancel && !bad.length) {
    const ls = v.lines.filter((l) => S.brandOf(l.name) === S.brandOf(c.cancel));
    let life = c.life, can = {};
    for (const l of ls) { const r = S.cancelLine(l, { life, cancelled: can, now: NOW }); life = r.life; can = r.cancelled; }
    const v2 = S.subsList({ life, R, ledger: c.ledger, cancelled: can, now: NOW });
    if (v2.lines.some((l) => S.brandOf(l.name) === S.brandOf(c.cancel))) bad.push("cancelled, still listed: " + c.cancel);
    if ((life.items || []).some((x) => S.brandOf(x.title) === S.brandOf(c.cancel) && !x.ended)) bad.push("cancelled, the People & plans card still runs");
    // a new charge after the cancel → it comes back, flagged
    const later = { ...c.ledger, txns: [...c.ledger.txns, { id: "z", type: "expense", amount: 1, note: c.cancel, date: "2026-11-28", account: "a1" }] };
    const R3 = O.overpayCheck({ ledger: later, notes: c.notes, emails: c.emails, now: NOW + 864e5 });
    const v3 = S.subsList({ life, R: R3, ledger: later, cancelled: Object.fromEntries(Object.keys(can).map((k) => [k, NOW - 3600e3])), now: NOW + 864e5 });
    const back = v3.lines.filter((l) => S.brandOf(l.name) === S.brandOf(c.cancel));
    if (back.length && !back.every((l) => l.back)) bad.push("back after a new charge, but not flagged");
  }
  return bad;
}
if (import.meta.url === "file://" + process.argv[1]) {
  const seed = +(process.argv[2] || 1), n = +(process.argv[3] || 10000);
  const cs = gen(seed, n); let good = 0; const fails = {};
  for (const c of cs) { const b = check(c); if (!b.length) good++; else { const k = b[0].replace(/[\d.]+|:.*$/g, "#").slice(0, 60); (fails[k] = fails[k] || []).push(b.join("; ")); } }
  const sr = shapeReport(cs.map((c) => [...c.emails.map((e) => e.title + " " + e.text), ...c.notes.map((x) => x.text), ...c.ledger.txns.map((t) => t.note), ...c.life.items.map((x) => x.title)].join(" | ")));
  console.log(`D6 one subscriptions list: ${good}/${cs.length} (${(good / cs.length * 100).toFixed(2)} %) · shapes ${(sr.share * 100).toFixed(1)} %`);
  for (const [k, v] of Object.entries(fails).sort((a, b) => b[1].length - a[1].length).slice(0, 12)) { console.log("  " + k + " × " + v.length); for (const e of v.slice(0, 2)) console.log("     " + e.slice(0, 300)); }
}
