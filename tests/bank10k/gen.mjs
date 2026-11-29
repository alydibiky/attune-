// REPAIR P2/P3 (29 Nov) — the sentence bank's fixes, 10,000 HARD composed cases (Ali's rule). Each case is a random household and one
// sentence built from parts in random order (an opening, the core in English / Egyptian / Franco, a span, a tail), hardened like a person
// types (tests/lib/hard.mjs). What the shared readers must do:
//   balance   "how much money do I have left?"       → myledger: the accounts' balance (in − out), never this month's spending
//   salary    "when is my next salary?"              → myledger: the last salary + one month, never "you received …"
//   owe       "do I owe anyone?"                     → lifeask: the people you owe and the total — never a subscription, never «in»
//   split     "lunch with Ahmed 450, he owes me half" → doit: the whole amount in Money + the share owed by that person
//   weekday   "car wash 700 on Tuesday"               → doit: once, dated the last Tuesday; "every Tuesday" / "on Tuesdays" → a repeat
//   cancel    "cancel the dentist reminder"          → actions.cancelAsk + matchReminders: exactly that reminder
//   shop      "add milk", «ضيف لبن»                   → autolist.readShopping: those things on the shopping list
//   gave      "3atet Sara 1500", «اديت سارة ١٥٠٠»      → doit: 1500 spent (a Franco letter is never the amount)
// node tests/bank10k/gen.mjs [seed] [n]
import { harden, shapeReport } from "../lib/hard.mjs";
globalThis.localStorage = globalThis.localStorage || { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
const LA = await import("../../web-src/lifeask.js");
const D = await import("../../web-src/doit.js");
const A = await import("../../web-src/actions.js");
const AL = await import("../../web-src/autolist.js");
export const NOW = Date.parse("2026-11-26T15:00:00");   // a Thursday
const DAY = 864e5;
const mk = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const PEOPLE = [["Ahmed", "أحمد"], ["Omar", "عمر"], ["Sara", "سارة"], ["Mona", "منى"], ["Karim", "كريم"], ["Youssef", "يوسف"], ["Laila", "ليلى"], ["Tarek", "طارق"], ["Hana", "هنا"], ["Nour", "نور"]];
const MEALS = [["lunch", "غدا"], ["dinner", "عشا"], ["breakfast", "فطار"], ["coffee", "قهوة"], ["pizza", "بيتزا"], ["koshary", "كشري"], ["sushi", "سوشي"], ["shawarma", "شاورما"]];
const ONCE = [["car wash", "غسيل العربية"], ["haircut", "الحلاق"], ["dentist", "الدكتور"], ["fuel", "بنزين"], ["parking", "الجراج"], ["pharmacy", "الصيدلية"]];
const WD = [["Sunday", "الحد", 0], ["Monday", "الاتنين", 1], ["Tuesday", "التلات", 2], ["Wednesday", "الاربع", 3], ["Thursday", "الخميس", 4], ["Friday", "الجمعة", 5], ["Saturday", "السبت", 6]];
const GROC = [["milk", "لبن", "laban"], ["eggs", "بيض", "beed"], ["bread", "عيش", "3eish"], ["cheese", "جبنة", "gebna"], ["tomatoes", "طماطم", "tamatem"], ["rice", "رز", "roz"], ["sugar", "سكر", "sokkar"], ["oil", "زيت", "zeit"], ["yoghurt", "زبادي", "zabady"], ["onions", "بصل", "basal"]];
const REMS = [["dentist", "dentist appointment"], ["bank", "call the bank"], ["mama", "call mama"], ["gym", "gym at 7"], ["meds", "take my meds"], ["plumber", "plumber visit"], ["rent", "pay the rent"], ["school", "school pickup"], ["car", "car service"], ["passport", "renew passport"]];
const OPEN_EN = ["", "", "", "hey ", "attune ", "pls ", "ok so ", "quick one, ", "btw "], OPEN_AR = ["", "", "", "بقولك ", "طب ", "يا أتيون ", "بص "];
const END = ["", "", "?", "!", " 🙏", " thanks", ".", " pls"];

export function gen(seed = 1, n = 10000) {
  const rnd = mk(seed), pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), cases = [];
  const KINDS = ["balance", "salary", "owe", "split", "split", "weekday", "weekday", "cancel", "shop", "gave"];
  for (let i = 0; i < n; i++) {
    const kind = KINDS[i % KINDS.length], lang = pick(["en", "en", "en", "ar", "ar", "fr"]);
    // (an order never gets a "?" — "he owes me half?" asks, it does not tell: a "?" is only added to questions, as people do)
    const ask = kind === "balance" || kind === "salary" || kind === "owe";
    const op = lang === "ar" ? pick(OPEN_AR) : pick(OPEN_EN), end = lang === "ar" ? pick(ask ? ["", "", "؟", "!", " 🙏", " شكرا"] : ["", "", "!", " 🙏", " شكرا"]) : pick(ask ? END : END.filter((x) => x !== "?"));
    const txns = [], life = [], rems = []; let id = 0, q = "", want = {}, keep = null;
    // a household: spending this month and before, a salary for 1–4 months
    for (let k = 0, m = int(4, 14); k < m; k++) txns.push({ id: "t" + id++, type: "expense", amount: int(4, 800) * 5, cat: pick(["food", "transport", "bills", "groceries", "shopping", "health"]), note: pick(["Carrefour", "uber", "NETFLIX.COM", "pharmacy", "lunch", "fuel", "WE internet"]), date: iso(NOW - int(0, 70) * DAY), account: "a1" });
    const salDay = int(1, 28), salAmt = int(8, 60) * 1000, months = int(1, 4);
    for (let k = 0; k < months; k++) { const d = new Date(NOW); d.setDate(1); d.setMonth(d.getMonth() - k); d.setDate(salDay); if (d.getTime() > NOW) continue;
      txns.push({ id: "s" + id++, type: "income", amount: salAmt, cat: "salary", note: pick(["salary", "Salary", "مرتب", "payroll"]), date: iso(d), account: "a1" }); }
    const ledger = { currency: "EGP", accounts: [{ id: "a1", name: "Cash", currency: "EGP" }], txns };
    if (kind === "balance") {
      const core = lang === "ar" ? pick(["معايا كام فلوس", "فاضلي كام", "رصيدي كام", "معايا كام دلوقتي", "فاضل معايا كام"]) : lang === "fr" ? pick(["how much money do I have left", "what's my balance"]) :
        pick(["how much money do I have left", "how much money do I have", "what's my balance", "how much do I have left", "my balance", "how much money have I got left", "balance"]);
      q = op + core + end; const bal = txns.reduce((a, t) => a + (t.type === "income" ? t.amount : -t.amount), 0);
      want = { bal }; keep = /\S/;
    } else if (kind === "salary") {
      if (!txns.some((t) => t.type === "income")) { i--; continue; }
      const core = lang === "ar" ? pick(["المرتب هينزل امتى", "امتى المرتب", "مرتبي الجاي امتى", "الراتب امتى"]) : lang === "fr" ? pick(["el morattab emta", "emta el morattab", "el mortab hayenzel emta"]) :
        pick(["when is my next salary", "when do I get paid", "next payday", "when does my salary come", "when is my salary due", "when's my next paycheck", "when will I get paid"]);
      q = op + core + end; const last = txns.filter((t) => t.type === "income").map((t) => t.date).sort().pop();
      const d = new Date(last + "T12:00:00"); let nx = new Date(d); do { nx = new Date(nx.getFullYear(), nx.getMonth() + 1, Math.min(d.getDate(), new Date(nx.getFullYear(), nx.getMonth() + 2, 0).getDate()), 12); } while (iso(nx) <= iso(NOW));
      want = { next: iso(nx) };
    } else if (kind === "owe") {
      const ps = [...PEOPLE].sort(() => rnd() - 0.5).slice(0, int(1, 3));
      for (const p of ps) life.push({ id: "d" + id++, kind: "debt", dir: "out", person: p[0], amount: int(2, 90) * 100, currency: "EGP", start: iso(NOW - int(2, 60) * DAY), created: NOW - int(2, 60) * DAY });
      if (rnd() < 0.3) life.push({ id: "d" + id++, kind: "debt", dir: "out", person: PEOPLE.find((p) => !ps.includes(p))[0], amount: 500, currency: "EGP", start: iso(NOW - 30 * DAY), ended: true });
      // (REPAIR P3: half the time the question is "who owes ME" — with people who owe, and a closed and a deleted debt that must not count)
      if (rnd() < 0.5) { life.length = 0; const ins = [...PEOPLE].sort(() => rnd() - 0.5).slice(0, int(1, 3));
        for (const p of ins) life.push({ id: "i" + id++, kind: "debt", dir: "in", person: p[0], amount: int(2, 90) * 100, currency: "EGP", start: iso(NOW - int(2, 60) * DAY), created: NOW - int(2, 60) * DAY });
        const rest = PEOPLE.filter((p) => !ins.includes(p)); life.push({ id: "x" + id++, kind: "debt", dir: "in", person: rest[0][0], amount: 700, currency: "EGP", start: iso(NOW - 40 * DAY), ended: true }, { id: "y" + id++, kind: "debt", dir: "in", person: rest[1][0], amount: 300, currency: "EGP", start: iso(NOW - 40 * DAY), del: true });
        const core2 = lang === "ar" ? pick(["مين عليه فلوس ليا", "مين مديون ليا", "ليا فلوس عند مين"]) : pick(["who owes me money", "who owes me", "how much do people owe me", "does anyone owe me money"]);
        q = op + core2 + end; const open = life.filter((c) => !c.ended && !c.del);
        want = { owe: open.reduce((a, c) => a + c.amount, 0), people: open.map((c) => c.person), notSub: rest[0][0] + "|" + rest[1][0] };
        q = q; } else {
      const sub = pick(["Netflix", "Spotify", "Shahid", "Gym"]); life.push({ id: "x" + id++, kind: "subscription", title: sub, amount: int(5, 60) * 10, currency: "EGP", every: "month", start: "2026-01-10" });
      const core = lang === "ar" ? pick(["عليا فلوس لحد", "عليا كام", "انا مديون لحد", "ديوني كام", "عليا كام لحد"]) :
        pick(["do I owe anyone", "how much do I owe in total", "who do I owe", "how much do I owe", "do I owe money to anyone", "what do I owe", "how much do I still owe", "my debts", "do I have any debts"]);
      q = op + core + end; const open = life.filter((c) => c.kind === "debt" && !c.ended);
      want = { owe: open.reduce((a, c) => a + c.amount, 0), people: open.map((c) => c.person), notSub: sub }; }
    } else if (kind === "split") {
      const p = pick(PEOPLE), m = pick(MEALS), tot = int(6, 300) * 10, mode = pick(["half", "half", "num", "split"]);
      const share = mode === "num" ? int(1, Math.floor(tot / 10) - 1) * 10 : tot / 2;
      if (lang === "en") {
        const shape = int(0, 2), who = pick(["he", "she", "they"]);
        const head = shape === 0 ? `${m[0]} with ${p[0]} ${tot}` : shape === 1 ? `${m[0]} ${tot} with ${p[0]}` : `${tot} ${m[0]} with ${p[0]}`;
        const tail = mode === "split" ? pick(["split it", "we split it", "split the bill", "split it in half", "split it 50/50"]) : mode === "half" ? `${who} ${pick(["owes me", "owe me", "'ll pay me back"])} ${pick(["half", "50%"])}`.replace(" 'll", "'ll") : `${who} ${pick(["owes me", "'ll pay me back"])} ${share}`.replace(" 'll", "'ll");
        q = op + head + pick([", ", " ", " and ", " - "]) + tail + end;
      } else if (lang === "ar") {
        const head = pick([`${m[1]} مع ${p[1]} ${tot}`, `${m[1]} ${tot} مع ${p[1]}`]);
        q = op + head + pick([" وعليه ", " و عليه ", " عليه "]) + (mode === "num" ? String(share) : pick(["النص", "نص"])) + (rnd() < 0.3 ? " " + pick(["😅", "تمام"]) : "");
        if (mode === "split") { q = op + head + pick([" وقسمناها", " بالنص", " نص بنص"]); }
      } else {
        q = op + `${pick(["3asha", "ghada", "fetar", "2ahwa"])} ${tot} ${pick(["m3", "ma3"])} ${p[0]} ${pick(["w 3aleh el nos", "3aleh el nos", "w 3aleh " + share])}`;
        if (/3aleh \d/.test(q)) {} else if (mode === "num") { i--; continue; }
      }
      const sh = /3aleh el nos|النص|نص|half|50%|split|قسمناها|بالنص/.test(q) && !(mode === "num" && /\d+\s*$/.test(q.replace(/[^\d\s]+\s*$/, ""))) ? tot / 2 : share;
      want = { total: tot, share: mode === "num" && !/split|half|50%|النص|نص|nos/.test(q) ? share : tot / 2, who: lang === "ar" ? p[1] : p[0] }; void sh;
      keep = new RegExp(String(tot));
    } else if (kind === "weekday") {
      // (a repeat of "dentist" / «الدكتور» on a weekday is read as an appointment — a reminder card asks — by design; repeats use the rest)
      const rep = rnd() < 0.35, t = pick(ONCE.filter((x) => x[0] !== "dentist")), w = pick(WD), amt = int(4, 300) * 10;
      if (lang === "ar") q = op + (rep ? pick([`${t[1]} ${amt} كل ${w[1].replace(/^ال/, "")}`, `كل ${w[1].replace(/^ال/, "")} ${t[1]} ${amt}`, `بدفع ${amt} ${t[1]} كل ${w[1].replace(/^ال/, "")}`])
        : pick([`${t[1]} ${amt} يوم ${w[1]}`, `يوم ${w[1]} ${t[1]} ${amt}`, `دفعت ${amt} ${t[1]} يوم ${w[1]}`, `يوم ${w[1]} دفعت ${amt} ${t[1]}`]));
      else q = op + (rep ? pick([`${t[0]} ${amt} every ${w[0]}`, `${t[0]} ${amt} on ${w[0]}s`, `every ${w[0]} ${t[0]} ${amt}`, `${t[0]} every ${w[0]} - ${amt}`, `I pay ${amt} for ${t[0]} every ${w[0]}`])
        : pick([`${t[0]} ${amt} on ${w[0]}`, `paid ${amt} for ${t[0]} on ${w[0]}`, `${t[0]} on ${w[0]} ${amt}`, `${w[0]}: ${t[0]} ${amt}`, `on ${w[0]} ${t[0]} ${amt}`, `${t[0]} cost me ${amt} on ${w[0]}`]));
      const back = (new Date(NOW).getDay() - w[2] + 7) % 7;
      want = rep ? { repeat: true } : { once: amt, date: iso(NOW - back * DAY) }; keep = new RegExp(String(amt));
    } else if (kind === "cancel") {
      const list = [...REMS].sort(() => rnd() - 0.5).slice(0, int(2, 6)); for (const r of list) rems.push({ id: "r" + id++, title: r[1], at: NOW + int(1, 20) * DAY });
      const tg = pick(list), r = rems.find((x) => x.title === tg[1]);
      const core = lang === "ar" ? pick([`الغي تذكير ${tg[0]}`, `امسح تذكير ${tg[0]}`, `شيل التذكير بتاع ${tg[0]}`]) :
        pick([`cancel the ${tg[0]} reminder`, `delete my ${tg[0]} reminder`, `remove the reminder for ${tg[0]}`, `cancel my reminder about ${tg[0]}`, `stop the ${tg[0]} reminder`, `cancel reminder ${tg[0]}`,
          `turn off the ${tg[0]} alarm`, `no need for the ${tg[0]} reminder anymore`, `remove ${tg[0]} from my reminders`, `the ${tg[0]} reminder - cancel it`, `I don't need the ${tg[0]} reminder`, `get rid of the ${tg[0]} reminder`,
          ...(tg[1].startsWith("call") || tg[1].startsWith("pay") || tg[1].startsWith("take") || tg[1].startsWith("renew") ? [`delete the reminder to ${tg[1]}`] : [])]);
      if (lang === "ar") q = op + pick([`الغي تذكير ${tg[0]}`, `امسح تذكير ${tg[0]}`, `شيل التذكير بتاع ${tg[0]}`, `مش عايز تذكير ${tg[0]}`, `مش محتاج تذكير ${tg[0]} خلاص`, `تذكير ${tg[0]} - الغيه`, `وقف منبه ${tg[0]}`]);
      else
      q = op + core + (lang === "ar" ? "" : pick(["", "", " please", ".", " thanks"]));
      want = { cancel: r.id }; keep = new RegExp(tg[0].slice(0, 3), "i");
    } else if (kind === "shop") {
      const its = [...GROC].sort(() => rnd() - 0.5).slice(0, int(1, 4));
      const nm = (g) => (lang === "ar" ? g[1] : lang === "fr" ? g[2] : g[0]);
      const join = its.length === 1 ? nm(its[0]) : lang === "ar" ? its.map(nm).slice(0, -1).join(" و ") + " و" + nm(its[its.length - 1]) : its.map(nm).slice(0, -1).join(pick([", ", " and "])) + pick([" and ", ", "]) + nm(its[its.length - 1]);
      const verb = lang === "ar" ? pick(["ضيف", "اشتري", "هات", "محتاج اشتري"]) : lang === "fr" ? pick(["deef", "eshtery", "hat"]) : pick(["add", "buy", "get", "pick up", "grab", "we need"]);
      q = (lang === "ar" ? pick(OPEN_AR) : pick(["", "", "pls ", "ok "])) + verb + " " + join + (lang === "ar" ? pick(["", " 🙏", " لو سمحت"]) : pick(["", "", " pls", " thanks", " for the house"]));
      want = { shop: its.map(nm) };
    } else {   // gave
      const p = pick(PEOPLE), amt = int(5, 900) * 10;
      q = op + (lang === "ar" ? `${pick(["اديت", "ادّيت", "عطيت", "إديت"])} ${p[1]} ${amt}` : lang === "fr" ? `${pick(["3atet", "a3tet", "edeet", "edet"])} ${p[0]} ${amt}` : pick([`gave ${p[0]} ${amt}`, `I gave ${p[0]} ${amt}`]));
      want = { spent: amt }; keep = new RegExp(String(amt));
    }
    // the ways people really write the same thing (composed, so no two cases share a pattern by default): the currency with the amount,
    // a thousands comma, a capital first letter, a dash or a comma between the parts, an emoji in front, the first word in capitals
    { const cur = lang === "ar" ? pick(["", "", " جنيه", " ج", " جم"]) : pick(["", "", " EGP", " LE", " egp", " pounds", "EGP "]);
      if (cur && !ask) q = q.replace(/(?<![\p{L}\d])(\d{2,})(?![\d\p{L}])/u, (m) => (cur === "EGP " ? "EGP " + m : m + cur));
      if (rnd() < 0.3) q = q.replace(/(?<![\d,])(\d)(\d{3})(?![\d])/, "$1,$2");
      if (rnd() < 0.3) q = q.replace(/^\s*(\p{Ll})/u, (m, c) => c.toUpperCase());
      if (rnd() < 0.25) q = q.replace(/, /, pick([" - ", " — ", "، ", "; ", " , "]));
      if (rnd() < 0.15) q = pick(["😊 ", "🙏 ", "👀 ", "💸 "]) + q;
      if (rnd() < 0.15 && lang !== "ar") q = q.replace(/^(\s*)(\p{L}+)/u, (m, a, w) => a + w.toUpperCase());
      if (rnd() < 0.2) q = q + pick(["", " :)", " xx", " 👍", " ✅"]);
      // (more of what people add, composed in any mix — each keeps the meaning)
      const extra = [
        () => (q = q.replace(/\b(Ahmed|Omar|Sara|Mona|Karim|Youssef|Laila|Tarek|Hana|Nour)\b/, (m) => pick([`"${m}"`, `“${m}”`, m.toUpperCase(), `@${m}`]))),
        // (one way it was paid, at most — and after the whole currency: «٥٨٠ جم (كاش)», never «ج in cashم»)
        () => (!ask && kind !== "cancel" && kind !== "shop" && !/\(cash\)|\(card\)|\bcash\b|كاش|بالفيزا/.test(q) ? (q = q.replace(/(\d{2,}(?:\s*(?:EGP|LE|egp|pounds|جنيه|جم|ج)(?![\p{L}]))?)/u, (m) => m + pick([" (cash)", " (card)", " cash", " (كاش)", " بالفيزا", " in cash"]))) : null),
        // (when / where, in the sentence's own language — an Arabic sentence says «النهارده», not "tonight")
        () => (kind === "split" || kind === "gave" ? (q = q + (lang === "ar" ? pick([" النهارده", " بالليل", " امبارح بالليل".slice(0, 0) + " الصبح"]) : pick([" tonight", " today", " at Zooba", " at 3pm", " earlier"]))) : null),
        () => (ask ? (q = q.replace(/[?؟]?\s*$/, pick(["??", "?!", " ??", "؟؟", "...?"]))) : null),
        // (a pause only after the greeting — "hey — …", «بقولك ... »; never inside the words: "how, much" is not how people type)
        () => (op.trim() && q.startsWith(op) ? (q = op.trimEnd() + pick([" ... ", " — ", ", ", " 👉 ", ": "]) + q.slice(op.length)) : null),
        () => (ask ? (q = pick(["Q: ", "Question: ", "سؤال: ", "So, ", "Um, "]) + q) : null),
        () => (kind === "cancel" ? (q = q + pick([" for tomorrow", " (the one on Friday)", " — not needed", " please, I did it"]).replace(/^ \(the one on Friday\)$/, " (the one on Friday)")) : null),
        () => (kind === "shop" ? (q = q.replace(/ (and|و) /, pick([" + ", " & ", " ، ", " and also "]))) : null),
        () => (ask && kind !== "salary" ? (q = q.replace(/([?؟!]*)\s*$/, (m, p) => pick(lang === "ar" ? [" دلوقتي", " بالظبط", " حاليا"] : [" right now", " currently", " exactly", " roughly"]) + p)) : null),
        () => (ask ? (q = q.replace(/^/, pick(lang === "ar" ? ["", "سؤال سريع: ", "بسرعة - "] : ["", "Real quick: ", "honest q - ", "1) "]))) : null),
      ];
      { const order = [...extra].sort(() => rnd() - 0.5); for (let k = 0, m = int(1, 4); k < m; k++) order[k](); }   // (each at most once)
      // (capitals as phones and people really put them: a word here and there Capitalised, a name in lower case)
      if (lang !== "ar" && rnd() < 0.35) q = q.replace(/\b([a-z])([a-z]{2,})\b/g, (m, a, b) => (rnd() < 0.25 ? a.toUpperCase() + b : m));
      if (rnd() < 0.2) q = q.replace(/\b(Ahmed|Omar|Sara|Mona|Karim|Youssef|Laila|Tarek|Hana|Nour)\b/, (m) => m.toLowerCase()); }
    q = harden(q, rnd, { human: true, allowCut: false, keep: keep || /\S/ });
    cases.push({ id: i, kind, lang, q, want, ledger, life: { items: life }, rems });
  }
  return cases;
}
const AR_DIG = "٠١٢٣٤٥٦٧٨٩";
const num = (s) => String(s).replace(/[٠-٩]/g, (c) => AR_DIG.indexOf(c)).replace(/(\d),(?=\d{3})/g, "$1");
const fold = (s) => String(s).toLowerCase().replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
const has = (text, n) => new RegExp("(?<![\\d.])" + n + "(?![\\d])").test(text);
/** → what went wrong ([] = right). */
export function check(c) {
  const w = c.want, st = { ledger: c.ledger, life: c.life }, now = NOW;
  try {
    if (w.bal != null || w.next || w.owe != null) {
      const a = LA.chatAsk(c.q, st, { now }); if (!a) return ["no answer (left to the model)"];
      const t = num((a.en || "") + " " + (a.ar || ""));
      if (w.bal != null) return has(t, w.bal) && !/You spent|صرفت/.test(t) ? [] : [`want balance ${w.bal}: ${(a.en || "").slice(0, 80)}`];
      if (w.next) return t.includes(w.next) && !/You received|دخلك/.test(t) ? [] : [`want next ${w.next}: ${(a.en || "").slice(0, 80)}`];
      const bad = []; if (!has(t, w.owe)) bad.push(`want owed ${w.owe}: ${(a.en || "").slice(0, 90)}`);
      if (new RegExp(w.notSub, "i").test(t)) bad.push("a subscription listed as a debt");
      if (/owe in nothing|\bowe (?:in|for|to|on) nothing/i.test(t)) bad.push("«in» read as a person");
      return bad;
    }
    if (w.cancel) { const ca = A.cancelAsk(c.q); if (!ca) return ["not read as cancelling a reminder"]; const m = A.matchReminders(c.rems, ca.term);
      return m.length === 1 && m[0].id === w.cancel ? [] : [`want ${w.cancel}, got ${m.map((x) => x.id).join(",") || "none"} (term «${ca.term}»)`]; }
    if (w.shop) { const r = AL.readShopping(c.q); if (!r) return ["not read as shopping"]; const got = r.groups.flatMap((g) => g.items).map(fold);
      const miss = w.shop.filter((x) => !got.some((g) => g.includes(fold(x)))); return miss.length ? ["missing " + miss.join(", ") + " (got " + got.join(", ") + ")"] : []; }
    const u = D.understand(c.q, { now, stores: { life: { items: [] } } }), acts = (u && u.actions) || [];
    const money = acts.filter((a) => a.kind === "money").flatMap((a) => a.items || []), lifeA = acts.filter((a) => a.kind === "life").map((a) => a.c);
    if (w.total) { const bad = []; if (!money.some((x) => x.amount === w.total && x.type === "expense")) bad.push(`want ${w.total} spent (got ${money.map((x) => x.amount).join(",") || "nothing"})`);
      if (!lifeA.some((x) => x.kind === "debt" && x.dir === "in" && x.amount === w.share && fold(x.person) === fold(w.who))) bad.push(`want ${w.who} owes ${w.share} (got ${lifeA.map((x) => x.kind + " " + x.person + " " + x.amount).join(",") || "nothing"})`);
      return bad; }
    if (w.repeat) return lifeA.some((x) => x.every) ? [] : [`want a repeat (got ${acts.map((a) => a.kind).join(",") || "nothing"})`];
    if (w.once) { const bad = []; if (lifeA.some((x) => x.every)) bad.push("made a repeat of a one-off");
      const it = money.find((x) => x.amount === w.once); if (!it) bad.push(`want ${w.once} spent once (got ${money.map((x) => x.amount).join(",") || "nothing"})`); else if (it.date !== w.date) bad.push(`dated ${it.date}, want ${w.date}`);
      return bad; }
    if (w.spent) return money.some((x) => x.amount === w.spent) ? [] : [`want ${w.spent} spent (got ${money.map((x) => x.amount).join(",") || "nothing"})`];
  } catch (e) { return ["crash: " + e.message]; }
  return ["no check"];
}

if (import.meta.url === "file://" + process.argv[1]) {
  const seed = +(process.argv[2] || 1), n = +(process.argv[3] || 10000);
  const cs = gen(seed, n); let good = 0; const fails = {};
  for (const c of cs) { const b = check(c); if (!b.length) good++; else { const k = c.kind + " " + c.lang + ": " + b[0].replace(/[:(].*$/, ""); (fails[k] = fails[k] || []).push(c.q + "  →  " + b.join("; ")); } }
  const sr = shapeReport(cs.map((c) => c.q));
  console.log(`P2 sentence-bank fixes: ${good}/${cs.length} (${(good / cs.length * 100).toFixed(2)} %) · shapes ${(sr.share * 100).toFixed(1)} %`);
  for (const [k, v] of Object.entries(fails).sort((a, b) => b[1].length - a[1].length)) { console.log("  " + k + " × " + v.length); for (const e of v.slice(0, 3)) console.log("     " + e.slice(0, 230)); }
}
