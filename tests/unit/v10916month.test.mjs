// v10.9.16 — two things that went missing at the start of a month (found by the full run on 1 Dec 2026)
import { readFileSync } from "node:fs";
import { timeline } from "../../web-src/timeline.js";
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
let n = 0, all = 0;
// 1) Follow-ups looks 31 days ahead: a monthly plan saved on the 1st of a 31-day month (first payment the 1st of the next) is listed
for (const day of ["2026-12-01T00:30:00", "2026-01-01T09:00:00", "2026-03-01T23:00:00", "2026-07-01T12:00:00", "2026-11-01T08:00:00", "2026-11-16T10:00:00", "2026-02-28T10:00:00"]) {
  const now = Date.parse(day);
  const life = { items: [{ id: "s", person: "Sheikh", kind: "installment", dir: "in", amount: 2444.44, count: 9, total: 22000, every: "month", start: "", paid: [], created: now }] };
  const L = timeline({ life, now, days: 31 }); all++;
  if (L.some((x) => /Sheikh/.test(JSON.stringify(x)))) n++; else console.log("  missing on " + day);
}
ok(n === all, `a monthly plan saved today is in Coming on every day tried (${n}/${all})`);
const ui = readFileSync(new URL("../../web-src/timeline-ui.jsx", import.meta.url), "utf8");
ok(/const days = Math\.max\(31,/.test(ui), "Follow-ups asks for 31 days ahead (a whole month in any month)");
// 2) Home's one-card spot: "charged twice?" and the salary come before last month's look (days 1–3 of a month)
const home = readFileSync(new URL("../../web-src/home-ui.jsx", import.meta.url), "utf8");
const one = home.slice(home.indexOf('data-testid="home-noticed"'), home.indexOf('data-testid="home-noticed"') + 1500);
const at = (s) => one.indexOf(s);
ok(at('testid="home-smart"') > 0 && at("<SalaryHomeCard") > 0 && at("<MonthCard") > 0 && at('testid="home-smart"') < at("<MonthCard") && at("<SalaryHomeCard") < at("<MonthCard"), "Home: charged twice? and the salary come before last month's look");
console.log(process.exitCode ? "FAILED" : "ALL PASSED");
