// 5 Dec 2026 (Ali: "do the speed work now"): the start of Attune on a full phone, measured at phone speed and cut in the shared modules.
// Every kept answer must be the SAME as working it out fresh — this test compares them on many random households:
//   entities.newNames / isFirstName kept per text · insights: the month of each payment worked out once, and its cache key holds only what
//   the findings read (reminders / dates out, the agents' finds in) · suggest.findIdeas weekday / day start once per payment ·
//   money-calm.moneyOverview kept for the same ledger lists and day · country.phoneTimeZone read once a minute.
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const R = "../../web-src/";
const E = await import(R + "entities.js"), I = await import(R + "insights.js"), S = await import(R + "suggest.js"), M = await import(R + "money-calm.js"), C = await import(R + "country.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
let seed = 2026; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = (a) => a[Math.floor(rnd() * a.length)];
const clone = (x) => JSON.parse(JSON.stringify(x)), D = 864e5, now = Date.parse("2026-12-05T10:00:00");
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const SHOPS = ["Netflix", "Vodafone", "Carrefour", "Uber", "Talabat", "الحلاق", "Maid", "Car wash", "WE Internet", "paid Ahmed", "gave Karim", "اديت أسامة", "lunch with omar", "Seoudi"];
const NOTE = ["met Karim at the club", "call mona tomorrow", "دفعت لمحمود ٥٠٠", "nothing here", "Sara and Heba came", "the dentist", "lent Ziad 300", "قابلت حازم"];
function household() {
  const n = 50 + Math.floor(rnd() * 400);
  const txns = Array.from({ length: n }, (_, i) => ({ id: "t" + i, type: rnd() < 0.9 ? "expense" : "income", amount: pick([60, 120, 199, 450, 600, 2000]) * (1 + (rnd() - 0.5) * 0.2),
    date: iso(now - Math.floor(rnd() * 200) * D), cat: pick(["food", "bills", "fun", "transport"]), note: pick(SHOPS) + (rnd() < 0.3 ? " " + pick(NOTE) : ""), account: "a1" }));
  const memory = Array.from({ length: 20 + Math.floor(rnd() * 200) }, (_, i) => ({ id: "m" + i, kind: "note", title: pick(NOTE), text: pick(NOTE) + " " + pick(NOTE), ts: now - Math.floor(rnd() * 90) * D }));
  const life = { items: Array.from({ length: Math.floor(rnd() * 20) }, (_, i) => ({ id: "l" + i, kind: pick(["debt", "subscription", "regular"]), dir: pick(["in", "out"]), person: pick(["Ahmed", "Sara", "Hany", ""]), title: pick(SHOPS), amount: 100 + i * 50, currency: "EGP", every: "month", start: iso(now - Math.floor(rnd() * 120) * D) })) };
  const reminders = Array.from({ length: Math.floor(rnd() * 30) }, (_, i) => ({ id: "r" + i, text: "remind me " + pick(NOTE), at: now + (i - 10) * 3600e3 }));
  const radar = { items: Array.from({ length: Math.floor(rnd() * 10) }, (_, i) => ({ id: "d" + i, title: pick(SHOPS), date: iso(now + i * D), kind: "renewal", amount: 100 })) };
  const agents = { agents: rnd() < 0.3 ? [{ id: "g1", title: "Makkah hotel", best3: [{ name: "Hotel A", price: 5000 }] }] : [] };
  const pots = { pots: rnd() < 0.3 ? [{ id: "p1", name: "Umrah", target: 30000, saved: 8000, by: "2027-06" }] : [] };
  return { ledger: { currency: "EGP", accounts: [{ id: "a1", name: "Cash", currency: "EGP" }], txns, recurring: [], debts: [] }, memory, life, reminders, radar, agents, pots };
}
let dir = E.emptyDir(); for (const n of ["Ahmed", "Sara", "Hany"]) dir = E.addCard(dir, { name: n }, 1).dir;

// 1. newNames / isFirstName: kept answers = fresh answers (a fresh copy of the people each time), and a caller can't change the kept one
{ let same = 0, n = 0;
  for (let i = 0; i < 3000; i++) { const t = pick(NOTE) + " " + pick(SHOPS) + " " + pick(NOTE); const a = E.newNames(t, dir); a.push("X"); const b = E.newNames(t, dir), c = E.newNames(t, clone(dir)); n++; if (JSON.stringify(b) === JSON.stringify(c) && !b.includes("X")) same++; }
  ok(same === n, `newNames: the kept answer = the fresh one, and changing a returned list never changes the next (${same}/${n})`);
  const d2 = E.addCard(dir, { name: "Karim" }, 2).dir;
  ok(E.newNames("met Karim at the club", dir).includes("Karim") && !E.newNames("met Karim at the club", d2).includes("Karim"), "a new card: the name is no longer new at once");
  ok(!E.newNames("met Karim at the club", { ...dir, skip: ["karim"] }).includes("Karim"), "a skipped name is not suggested (the skip list is part of the key)");
  ok(E.isFirstName("Ahmed") && E.isFirstName("Ahmed") && !E.isFirstName("على") && !E.isFirstName("على") && E.isFirstName("علي"), "isFirstName kept: the same answers («على» is never Ali)"); }

// 2. insights: the same findings with reminders and dates gone (they are not read), and the cache sees what IS read
{ let same = 0, cached = 0, n = 0, found = 0;
  for (let h = 0; h < 150; h++) {
    const s = household(), a = I.insights(s, dir, { now });
    const b = I.insights({ ...s, reminders: [], radar: { items: [] } }, dir, { now }), c = I.insightsCached(clone(s), clone(dir), { now, notesPending: 0 });
    n++; found += a.length; if (JSON.stringify(a) === JSON.stringify(b)) same++; if (JSON.stringify(a) === JSON.stringify(c)) cached++;
  }
  ok(same === n, `insights never read reminders or dates — the same findings without them (${same}/${n}, ${found} findings)`);
  ok(cached === n, `insightsCached = insights on fresh copies (${cached}/${n})`);
  const s = household(); s.pots = { pots: [{ id: "p1", name: "Umrah", target: 30000, saved: 8000, by: "2027-06" }] }; s.agents = { agents: [] };
  const before = I.insightsCached(s, dir, { now, notesPending: 0 });
  const s2 = { ...s, agents: { agents: [{ id: "g1", title: "Makkah hotel", best3: [{ name: "Hotel A", price: 5000 }] }] } };
  const after = I.insightsCached(s2, dir, { now, notesPending: 0 });
  ok(!before.some((x) => x.k === "goalFind") && after.some((x) => x.k === "goalFind"), "an agent's new find for a goal shows at once (the agents are in the cache key now)");
  const s3 = { ...s, reminders: [...(s.reminders || []), { id: "rnew", text: "new", at: now }] };
  ok(I.insightsCached(s3, dir, { now, notesPending: 0 }) === before || JSON.stringify(I.insightsCached(s3, dir, { now, notesPending: 0 })) === JSON.stringify(before), "a reminder saved at start does not make it all run again (same answer)"); }

// 3. findIdeas: the same ideas twice in a row and on a fresh copy (weekly and monthly habits really present)
{ let same = 0, n = 0, ideas = 0;
  for (let h = 0; h < 300; h++) {
    const tx = [];
    for (let k = 0; k < 20 + Math.floor(rnd() * 300); k++) { const nm = pick(["Maid", "NETFLIX.COM", "talabat", "الشغالة", "rent", "Gym club"]), j = Math.floor(rnd() * 8);
      const dt = nm.length % 2 ? new Date(now - (j * 7 + (rnd() < 0.15 ? 1 : 0)) * D) : (() => { const d = new Date(now); d.setDate(rnd() < 0.8 ? 4 : 1 + Math.floor(rnd() * 5)); d.setMonth(d.getMonth() - j); return d; })();
      tx.push({ date: iso(dt.getTime()), amount: 450 * (1 + (rnd() - 0.5) * (rnd() < 0.5 ? 0.1 : 0.5)), note: nm, type: "expense" }); }
    const a = JSON.stringify(S.findIdeas(tx, {}, now, [])), b = JSON.stringify(S.findIdeas(clone(tx), {}, now, []));
    n++; if (a === b) same++; ideas += JSON.parse(a).length;
  }
  ok(same === n && ideas > 50, `findIdeas: the same ideas on a fresh copy (${same}/${n}, ${ideas} ideas)`);
  ok(S.findIdeas([15, 8, 1].map((d) => ({ date: iso(now - d * D), amount: 600, note: "Maid" })), {}, now, []).some((x) => x.kind === "weekly"), "the maid 3 weeks in a row → a weekly idea");
  const rows = [{ date: iso(now), amount: 600, note: "Maid" }]; S.findIdeas(rows, {}, now, []); ok(!("wd" in rows[0]) && !("d0" in rows[0]), "the person's payments are never changed (the weekday is kept on its own copy)"); }

// 4. moneyOverview: kept = fresh; a changed ledger / another day / a returned list changed by a caller
{ let same = 0, n = 0;
  for (let h = 0; h < 100; h++) { const s = household(); const a = M.moneyOverview(s.ledger, now), b = M.moneyOverview({ ...s.ledger }, now), c = M.moneyOverview(clone(s.ledger), now); n++; if (JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(b) === JSON.stringify(c)) same++; }
  ok(same === n, `moneyOverview: the kept answer = a fresh one (${same}/${n})`);
  const L = household().ledger, a = M.moneyOverview(L, now); a.due.push({ x: 1 }); a.latest.length = 0;
  ok(M.moneyOverview(L, now).due.length === 0 && M.moneyOverview(L, now).latest.length > 0, "a caller changing the returned lists never changes the next answer");
  L.txns.push({ id: "new", type: "expense", amount: 1000, date: iso(now), account: "a1" });
  ok(Math.round(M.moneyOverview(L, now).monthOut - a.monthOut) === 1000, "a payment added to the same list is counted at once");
  const L2 = { ...L, recurring: [{ note: "Rent", amount: 5000, nextDate: iso(now + D) }] };
  ok(M.moneyOverview(L2, now).due.length === 1, "a new bill list is seen at once");
  ok(M.moneyOverview(L2, now + 40 * D).due.length === 1 && M.moneyOverview(L2, now + 40 * D).due[0].late, "another day → worked out again (the bill is now late)"); }

// 5. the phone's time zone: read once a minute, the same as asking the phone
{ const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } })();
  ok(C.phoneTimeZone() === tz && C.phoneTimeZone(Date.now() + 61e3) === tz, "phoneTimeZone = the phone's own answer (kept, and read again after a minute)");
  ok(C.guessCountry({ languages: ["en"] }, "Africa/Cairo") === "eg" && C.guessCountry({ languages: ["ar-EG"] }, "") === "eg", "guessCountry with a given time zone is unchanged"); }

console.log(fail ? `v10922speed FAILED (${fail})` : "v10922speed ok");
process.exit(fail ? 1 : 0);
