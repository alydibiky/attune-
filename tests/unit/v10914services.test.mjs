// REPAIR P1 (29 Nov): ONE list of services (web-src/services.js) — the Overpaying check, the screenshot reader (subread) and Autopilot
// ask the same serviceOf(), so one service has one name everywhere; a line saved under an old name is still the same subscription.
// The readers that use it are covered by their own 10,000 HARD runs (tests/subs, tests/scan, tests/notifs, tests/subslist).
globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const SV = await import("../../web-src/services.js");
const O = await import("../../web-src/overpay.js");
const SR = await import("../../web-src/subread.js");
const AP = await import("../../web-src/autopilot.js");
const SL = await import("../../web-src/subslist.js");
let fail = 0; const ok = (c, w) => { console.log((c ? "PASS " : "FAIL ") + w); if (!c) fail++; };
const three = (t) => [O.serviceOf(t), AP.subOf(t), (SR.SERVICES.find(([, re]) => re.test(t)) || [""])[0]];
for (const [t, want] of [["SHAHID VIP", "Shahid"], ["اشتراك شاهد", "Shahid"], ["NETFLIX.COM", "Netflix"], ["نتفليكس", "Netflix"], ["Google One (100 GB)", "Google Gemini"], ["Google AI Pro (5 TB)", "Google Gemini"],
  ["icloud storage", "iCloud+"], ["OFFICE 365", "Microsoft 365"], ["MICROSOFT*365", "Microsoft 365"], ["WATCH IT", "Watch It"], ["واتش ات", "Watch It"], ["YouTube Music", "YouTube Music"], ["إنغامي", "Anghami"]])
  ok(three(t).every((x) => x === want), `«${t}» → ${want} in all three readers (${three(t).join(" / ")})`);
ok(SV.sameService("Shahid VIP", "Shahid") && SV.sameService("Apple", "iCloud+") && SV.sameService("Google One", "Google Gemini") && SV.sameService("WATCH IT", "Watch It"), "an old name is the same service (Shahid VIP, Apple, Google One, WATCH IT)");
ok(!SV.sameService("Netflix", "Spotify") && !SV.sameService("Apple Music", "Netflix"), "two services are never the same");
ok(SV.serviceOf("Namecheap") === "Namecheap" && !SR.SERVICES.some(([n]) => n === "Namecheap"), "a domain shop is known, but a screenshot of one payment there is never assumed a subscription");
ok(!SV.serviceOf("Google Play ChatGPT") || SV.serviceOf("Google Play ChatGPT") === "ChatGPT", "\"Google Play ChatGPT\" is ChatGPT, never Gemini");
// a line saved under an old name joins today's charge (never a second line)
{ const life = { items: [{ id: "a", kind: "subscription", title: "Apple", amount: 50, currency: "EGP", every: "month", start: "2026-01-05" }] };
  const R = { subs: [{ id: "sub:icloud+", name: "iCloud+", amount: 50, currency: "EGP", cadence: "month", perMonth: 50, next: "2026-12-05", since: "2026-09-05", last: "2026-11-05", history: [{ src: { kind: "notification" } }] }] };
  const L = SL.subsList({ life, R, now: Date.parse("2026-11-26T12:00:00") }); ok(L.count === 1 && L.lines[0].sources.includes("told"), "«Apple» saved before + an iCloud+ charge = ONE line (" + L.lines.map((l) => l.name).join(", ") + ")"); }
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
