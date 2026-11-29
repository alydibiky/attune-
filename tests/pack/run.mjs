// v10.9.13 REPAIR P0 · D4A — Ali's own messages as a test. Put the file the phone shares (Settings › Make a test pack) in tests/pack/packs/.
//   node tests/pack/run.mjs --list    → tests/pack/out/review.md: what Attune does with each message, for Ali to mark the wrong ones once
//   node tests/pack/run.mjs           → checks every message against tests/pack/expect.json (what Ali confirmed or corrected);
//                                       exits 1 when one differs. Messages not reviewed yet are counted, never passed silently.
// expect.json: { "<item id>": { "money": false } | { "money": { "amount": 250, "currency": "EGP", "direction": "out" }, "advert": false, … } }
// Only the fields written there are checked, so a correction can say just "this is not money".
// The typed lines go through the real Chat / Home path (tests/bank/run.py reads the same packs).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
globalThis.localStorage = globalThis.localStorage || { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const here = path.dirname(fileURLToPath(import.meta.url));
const A = await import("../../web-src/adverts.js");
const P = await import("../../web-src/paylog.js");
const AP = await import("../../web-src/autopilot.js");
const NM = await import("../../web-src/notifmeaning.js");
const TK = await import("../../web-src/testpack.js");

export function loadPacks(dir = path.join(here, "packs")) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); } catch (e) { return null; } }).filter((p) => p && p.kind === "attune-test-pack");
}
/** What Attune does with one message, the way the phone does it. */
export function reading(x) {
  if (x.src === "typed") return { typed: true };
  const n = { id: x.id, app: x.app, pkg: String(x.app || "").toLowerCase(), title: x.title, text: x.text, ts: x.ts, ...(x.acct ? { acct: x.acct } : {}) };
  let pay = null; try { pay = P.readNotification(n, { teach: [] }); } catch (e) { pay = null; }
  let card = null; try { card = AP.suggestFrom(n, { now: x.ts || Date.now() }); } catch (e) { card = null; }
  let meaning = null; try { meaning = NM.understandNote(n); } catch (e) { meaning = null; }
  return {
    advert: A.isAdvert(x.title + " " + x.text),
    money: pay ? { amount: pay.amount, currency: pay.currency || "", direction: pay.direction || "", party: pay.party || "", category: pay.category || "" } : false,
    card: card ? card.kind : "",
    kind: meaning ? meaning.kind || "" : "",
  };
}
const same = (want, got) => {
  if (want === false || got === false || typeof want !== "object" || typeof got !== "object" || !want || !got) return want === got;
  return Object.keys(want).every((k) => (typeof want[k] === "number" ? Math.abs(want[k] - (got[k] || 0)) < 0.01 : String(want[k]).toLowerCase() === String(got[k] || "").toLowerCase()));
};
export function run({ packs = loadPacks(), expect = readExpect() } = {}) {
  const items = TK.mergePacks(packs), out = { items: items.length, checked: 0, wrong: [], unreviewed: 0, typed: 0 };
  for (const x of items) {
    if (x.src === "typed") { out.typed++; continue; }
    const want = expect[x.id];
    if (!want) { out.unreviewed++; continue; }
    const got = reading(x); out.checked++;
    const bad = Object.keys(want).filter((k) => !same(want[k], got[k]));
    if (bad.length) out.wrong.push({ id: x.id, text: (x.title + ": " + x.text).slice(0, 160), bad: bad.map((k) => `${k}: want ${JSON.stringify(want[k])} got ${JSON.stringify(got[k])}`) });
  }
  return out;
}
function readExpect() { try { return JSON.parse(fs.readFileSync(path.join(here, "expect.json"), "utf8")); } catch (e) { return {}; } }

if (import.meta.url === "file://" + process.argv[1]) {
  const packs = loadPacks();
  if (process.argv.includes("--list")) {
    const items = TK.mergePacks(packs);
    fs.mkdirSync(path.join(here, "out"), { recursive: true });
    const lines = ["# What Attune does with each message in the test pack", "", `${items.length} messages from ${packs.length} pack(s). Mark a wrong line by writing what it should be in tests/pack/expect.json.`, ""];
    for (const x of items) { const r = reading(x); lines.push(`- \`${x.id}\` **${x.src}${x.app ? " · " + x.app : ""}** ${(x.title ? x.title + ": " : "") + x.text.replace(/\n/g, " ").slice(0, 200)}`, `  → ${x.src === "typed" ? "(typed — checked through the real Chat path)" : JSON.stringify(r)}`); }
    fs.writeFileSync(path.join(here, "out", "review.md"), lines.join("\n") + "\n");
    console.log("wrote tests/pack/out/review.md (" + items.length + " messages)");
  } else {
    const r = run({ packs });
    if (!packs.length) { console.log("PASS no test pack yet (Settings › Make a test pack, then put the file in tests/pack/packs/)"); process.exit(0); }
    console.log(`test pack: ${r.items} messages · checked ${r.checked} · wrong ${r.wrong.length} · not reviewed yet ${r.unreviewed} · typed ${r.typed} (real-path run)`);
    for (const w of r.wrong.slice(0, 40)) console.log("FAIL " + w.text + "\n     " + w.bad.join("; "));
    process.exit(r.wrong.length ? 1 : 0);
  }
}
