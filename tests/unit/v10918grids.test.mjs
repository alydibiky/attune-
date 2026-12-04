// v10.9.18 (the pre-launch recheck, 4 Dec 2026): People & plans' cards were 28 px wider than a 320 px phone — its card grid asked for
// columns of at least 320 px ("repeat(auto-fill, minmax(320px, 1fr))") inside a padded page. A grid that fills a phone must say
// minmax(min(100%, Npx), 1fr): never wider than the room it has. This keeps every such grid in the app honest.
import { readFileSync, readdirSync } from "node:fs";
const dir = new URL("../../web-src/", import.meta.url);
let bad = [];
for (const f of readdirSync(dir).filter((f) => /\.(jsx|js)$/.test(f) && !f.startsWith("i18n"))) {
  const s = readFileSync(new URL(f, dir), "utf8");
  for (const m of s.matchAll(/repeat\(\s*auto-(?:fill|fit)\s*,\s*minmax\(\s*(\d+)px/g)) bad.push(f + ": " + m[0]);
}
console.log((bad.length ? "FAIL " : "PASS ") + "every auto-fill grid shrinks to the phone (min(100%, …)) " + bad.slice(0, 5).join(" · "));
process.exit(bad.length ? 1 : 0);
