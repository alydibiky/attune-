// 4 Dec 2026 (Ali: "I want the app much faster in every page"): web-src/fastfmt.js keeps each date / number formatter once it is built
// (toLocaleDateString & co. built a new one on every call — ~0.33 s of People & plans' 1 s open at phone speed). The words must be EXACTLY
// what the browser's own functions write: compared here on thousands of dates × languages × options, incl. the odd cases (Invalid Date, a
// bad language, dateStyle, not a date at all), and the cache must not carry one call's options into the next.
const O = { d: Date.prototype.toLocaleDateString, t: Date.prototype.toLocaleTimeString, s: Date.prototype.toLocaleString, n: Number.prototype.toLocaleString };
const F = await import("../../web-src/fastfmt.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
ok(Date.prototype.toLocaleDateString !== O.d && Date.prototype.toLocaleDateString.__fast, "installed on import");
const LOCS = [undefined, "en", "en-GB", "en-US", "ar", "ar-EG", "ar-EG-u-nu-latn", "fr", "de", "zh", "ja", "hi", "fa", "ur", "tr", "ru", ["ar-EG", "en"], []];
const DOPTS = [undefined, {}, { day: "numeric", month: "short" }, { day: "numeric", month: "short", year: "numeric" }, { weekday: "long" }, { weekday: "short", day: "numeric" },
  { month: "short", year: "2-digit" }, { month: "short", year: undefined }, { hour: "2-digit", minute: "2-digit" }, { hour: "numeric" }, { timeZone: "UTC" }, { timeZone: "UTC", weekday: "short" },
  { month: "long" }, { dateStyle: "medium" }, { timeZoneName: "short" }, { hour12: false }, { day: "2-digit", month: "2-digit" }];
const TOPTS = [undefined, {}, { hour: "2-digit", minute: "2-digit" }, { hour: "numeric", minute: "2-digit", hour12: true }, { weekday: "short" }, { timeStyle: "short" }, { second: "numeric" }];
const NOPTS = [undefined, {}, { maximumFractionDigits: 1 }, { minimumFractionDigits: 2, maximumFractionDigits: 2 }, { style: "percent" }, { style: "currency", currency: "EGP" }, { notation: "compact" }, { useGrouping: false }];
const same = (a, b) => { let x, y; try { x = a(); } catch (e) { x = "ERR " + e.constructor.name; } try { y = b(); } catch (e) { y = "ERR " + e.constructor.name; } return x === y || (console.log("  differs:", x, "|", y), false); };
let n = 0, good = 0;
const dates = [new Date(NaN)]; for (let i = 0; i < 40; i++) dates.push(new Date(Date.UTC(1999 + (i * 7) % 40, (i * 5) % 12, 1 + (i * 11) % 28, (i * 3) % 24, (i * 13) % 60, i % 60)));
for (const dt of dates) for (const l of LOCS) {
  for (const o of DOPTS) { n += 2; good += same(() => dt.toLocaleDateString(l, o), () => O.d.call(dt, l, o)); good += same(() => dt.toLocaleString(l, o), () => O.s.call(dt, l, o)); }
  for (const o of TOPTS) { n++; good += same(() => dt.toLocaleTimeString(l, o), () => O.t.call(dt, l, o)); }
}
for (let i = 0; i < 300; i++) { const v = [0, -1, 1234.5678, 1e7, 0.125, -9876543.21, NaN, Infinity][i % 8] * (1 + i / 1000); for (const l of LOCS) for (const o of NOPTS) { n++; good += same(() => v.toLocaleString(l, o), () => O.n.call(v, l, o)); } }
// the odd ones: a bad language, a non-object option, not a date / number, a Number object
const odd = [() => new Date(0).toLocaleDateString("xx-invalid-!!"), () => new Date(0).toLocaleDateString("en", null), () => new Date(0).toLocaleDateString("en", "x"),
  () => new Date(0).toLocaleDateString(5), () => (12345.6).toLocaleString("en", null), () => new Number(42).toLocaleString("ar-EG"), () => new Date(0).toLocaleTimeString("en", { dateStyle: "short" })];
const oddO = [() => O.d.call(new Date(0), "xx-invalid-!!"), () => O.d.call(new Date(0), "en", null), () => O.d.call(new Date(0), "en", "x"),
  () => O.d.call(new Date(0), 5), () => O.n.call(12345.6, "en", null), () => O.n.call(new Number(42), "ar-EG"), () => O.t.call(new Date(0), "en", { dateStyle: "short" })];
for (let i = 0; i < odd.length; i++) { n++; good += same(odd[i], oddO[i]); }
n++; good += same(() => Date.prototype.toLocaleDateString.call({}, "en"), () => O.d.call({}, "en"));
n++; good += same(() => Number.prototype.toLocaleString.call("5", "en"), () => O.n.call("5", "en"));
ok(good === n, `the same words as the browser's own functions: ${good} / ${n}`);
// one call's options never leak into the next (the same language, options in a mixed order)
let mix = 0; const d0 = new Date(Date.UTC(2026, 11, 4, 9, 5)); for (let i = 0; i < 3000; i++) { const o = DOPTS[(i * 7919) % DOPTS.length], l = LOCS[(i * 104729) % LOCS.length]; if (same(() => d0.toLocaleDateString(l, o), () => O.d.call(d0, l, o))) mix++; }
ok(mix === 3000, `3,000 calls in a mixed order: ${mix} the same`);
ok(F._cache.size <= 500, `formatters kept: ${F._cache.size} (one per language + options)`);
// faster: 3,000 rows of a page, each writing a date with options
const t0 = performance.now(); for (let i = 0; i < 3000; i++) O.d.call(new Date(1.79e12 + i * 864e5), "en-GB", { day: "numeric", month: "short", year: "numeric" }); const slow = performance.now() - t0;
const t1 = performance.now(); for (let i = 0; i < 3000; i++) new Date(1.79e12 + i * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); const fast = performance.now() - t1;
ok(fast * 3 < slow, `3,000 dates: ${fast.toFixed(1)} ms kept vs ${slow.toFixed(1)} ms built each time`);
if (fail) process.exit(1);
