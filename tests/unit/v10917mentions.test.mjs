// 4 Dec 2026 (Ali: "much faster in every page"): entities.mentions() rebuilt the whole name index on every call (~0.5 s while Attune starts
// at phone speed). It is kept per directory list now; the answers must be the same as a fresh build, and a change to the people (a new
// list, a list grown in place, a renamed card, the same people read again from storage) must be seen at once.
const E = await import("../../web-src/entities.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
let dir = E.emptyDir();
for (const [name, role] of [["Ahmed Samir", "work"], ["Ahmed", "cousin"], ["Sara", ""], ["أحمد علي", ""], ["Laila", "my dentist"]]) dir = E.addCard(dir, { name, role }, 1).dir;
const fresh = (t, d) => JSON.stringify(E.mentions(t, JSON.parse(JSON.stringify(d))));
const TXT = ["lunch with ahmed samir and sara", "دفعت لأحمد علي ٥٠٠", "the dentist called", "nothing here", "Sara Sara ahmed", "لسارة"];
let same = 0; for (let i = 0; i < 600; i++) { const t = TXT[i % TXT.length]; if (JSON.stringify(E.mentions(t, dir)) === fresh(t, dir)) same++; }
ok(same === 600, `the same answers as a fresh index, 600 calls: ${same}`);
const before = E.mentions("lunch with omar", dir).length;
const d2 = E.addCard(dir, { name: "Omar" }, 2).dir;
ok(before === 0 && E.mentions("lunch with omar", d2).length === 1, "a new card (a new list) is found at once");
dir.items.push({ id: "x1", kind: "person", name: "Hany" });
ok(E.mentions("haircut hany", dir).length === 1, "a card pushed into the same list is found at once");
const d3 = E.updateCard(d2, d2.items.find((p) => p.name === "Omar").id, { name: "Omar Khaled" });
ok(JSON.stringify(E.mentions("omar khaled", d3)) === fresh("omar khaled", d3), "a renamed card is read again");
const again = JSON.parse(JSON.stringify(d3));
ok(JSON.stringify(E.mentions("sara and omar khaled", again)) === fresh("sara and omar khaled", d3), "the same people read again from storage");
const ids = E.mentions("ahmed", dir)[0].ids; ids.push("zzz");
ok(!E.mentions("ahmed", dir)[0].ids.includes("zzz"), "an answer changed by its reader does not change the kept index");
const big = { items: Array.from({ length: 400 }, (_, i) => ({ id: "p" + i, kind: "person", name: "Person" + i + " Family" + (i % 37), role: i % 5 ? "" : "neighbour" + i })) };
const t0 = performance.now(); for (let i = 0; i < 3000; i++) E.mentions("paid person" + (i % 400) + " 300 for the car", big); const ms = performance.now() - t0;
ok(ms < 400, `3,000 texts against 400 people: ${ms.toFixed(0)} ms`);
if (fail) process.exit(1);
