// v10.9.16 (Ali: "the first open still stutters"): Mind's search reader (mind.parseQuery) built ~35 Unicode patterns on EVERY call, even with
// nothing typed — Mind's first screen (built quietly in the background while you are on another page) froze ~370 ms at phone speed.
// Now: nothing typed → answered at once; each pattern compiled once and kept. The answers must be EXACTLY the old ones (recorded below from
// the code before the change), the same query twice must give the same answer (a kept pattern must not carry its position over), and an
// empty search must be instant.
const M = await import("../../web-src/mind.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const now = Date.UTC(2026, 11, 2, 12);
const EXPECTED = [["",{"kind":null,"from":null,"to":null,"pinned":false,"words":""}],["   ",{"kind":null,"from":null,"to":null,"pinned":false,"words":""}],["photos",{"kind":"photo","from":null,"to":null,"pinned":false,"words":""}],["photos from last week",{"kind":"photo","from":1795046400000,"to":1795651200000,"pinned":false,"words":""}],["صور النهارده",{"kind":"photo","from":1796169600000,"to":1796212800001,"pinned":false,"words":""}],["in May",{"kind":null,"from":1777593600000,"to":1780272000000,"pinned":false,"words":""}],["may I come",{"kind":null,"from":null,"to":null,"pinned":false,"words":"may come"}],["march 2025 notes",{"kind":"note","from":1772323200000,"to":1775001600000,"pinned":false,"words":""}],["الشهر اللي فات",{"kind":null,"from":1793491200000,"to":1796083200000,"pinned":false,"words":""}],["pinned links",{"kind":"link","from":null,"to":null,"pinned":true,"words":""}],["المفضلة امبارح",{"kind":null,"from":1796083200000,"to":1796169600000,"pinned":true,"words":""}],["what did I save about rent this month",{"kind":null,"from":1796083200000,"to":1796212800001,"pinned":false,"words":"what did save rent"}],["receipts in january",{"kind":null,"from":1767225600000,"to":1769904000000,"pinned":false,"words":"receipts"}],["يناير",{"kind":null,"from":1767225600000,"to":1769904000000,"pinned":false,"words":""}],["this year screenshots",{"kind":"photo","from":1767225600000,"to":1796212800001,"pinned":false,"words":""}],["Today TODAY",{"kind":null,"from":1796169600000,"to":1796212800001,"pinned":false,"words":""}],["show me all the pdfs from october 2025",{"kind":null,"from":1790812800000,"to":1793491200000,"pinned":false,"words":"pdfs"}],["لينكات الأسبوع اللي فات",{"kind":"link","from":1795046400000,"to":1795651200000,"pinned":false,"words":""}]];   // [query, the old parseQuery's answer]
let same = 0;
for (const [q, want] of EXPECTED) { const a = JSON.stringify(M.parseQuery(q, now)), b = JSON.stringify(M.parseQuery(q, now));
  if (a === JSON.stringify(want) && a === b) same++; else console.log("  differs:", JSON.stringify(q), a, JSON.stringify(want)); }
ok(same === EXPECTED.length, `the same answers as before, twice in a row: ${same}/${EXPECTED.length}`);
// mixed in random order (a kept pattern used by one query must not change the next)
let mixed = 0; for (let i = 0; i < 2000; i++) { const [q, want] = EXPECTED[(i * 7919) % EXPECTED.length]; if (JSON.stringify(M.parseQuery(q, now)) === JSON.stringify(want)) mixed++; }
ok(mixed === 2000, `2,000 queries in a mixed order: ${mixed} the same`);
const t0 = performance.now(); for (let i = 0; i < 1000; i++) M.parseQuery("", now); const ms = performance.now() - t0;
ok(ms < 20, `1,000 empty searches take ${ms.toFixed(1)} ms (nothing typed: nothing to read)`);
const r = M.mindSearch([{ id: "a", ts: now - 1000, text: "rent receipt" }, { id: "b", ts: now - 2000, text: "car photo" }], "", () => [], { now });
ok(r.items.length === 2 && r.filters.words === "", "an empty search still lists everything");
console.log(fail ? `FAIL ${fail} check(s)` : "ALL PASSED"); process.exit(fail ? 1 : 0);
