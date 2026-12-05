# Lessons waiting for Ali's "Learn While Building: Code & Security Guide"

The doc (https://claude.ai/artifact/4G5eYQbKKbCV8ZXmRbzx9T) could not be reached from the 29 Nov session (not shared with this account), so
these lessons wait here. Next session: copy each into the doc, then empty this file. Built in v10.9.14 (29 Nov 2026).

---

## Lesson 1 — One decider for one question ("one shared module" / موديول مشترك)

**What we built and why.** Imagine a family where three people each keep their own list of who owes money: they never agree. Attune had
that: Chat, Home and the month review each counted debts their own way, so "who owes me?" said 2,800 EGP while the truth was 2,000. Now
ONE small file, `debts.js`, answers "is this debt still open and how much is left?", and every page asks it.

**The key code** (`web-src/debts.js`):
```js
// still open = not deleted, not closed, not marked done
export const stillOpen = (c) => !!c && !c.del && !c.deleted && !c.ended && !c.done;
// every page asks this one function instead of writing its own filter
export function openDebts(life, { dir = "", now = Date.now() } = {}) {
  return (life.items || []).filter((c) => stillOpen(c) && KINDS.test(c.kind))   // only real debts
    .map((c) => ({ c, left: leftOf(c, now) }))                                  // how much is left
    .filter((x) => x.left == null || x.left > 0);                               // nothing left = not owed
}
```
- `export` = other files may use this function (تصدير). `filter` = keep only the items that pass (فلترة).
- `!c.del` = "not deleted". The `!` means NOT.

**Security / safety.** Money numbers are trusted — a wrong total can make you ask a friend for money they already paid. One decider means
a fix in one place fixes every screen, and a test of that one function protects all of them.

**How it looks.**
```
 Chat ─┐
 Home ─┼──►  debts.js  (stillOpen / leftOf)  ──► the same answer everywhere
 Guardian ┘
```

**Practice task.** In `debts.js`, `stillOpen` ignores a debt marked `done`. Find in `web-src/monthreview.js` the line that now calls
`stillOpen(c)` and explain in one sentence what would happen if it were removed.

Terms: function / دالة · module / موديول · filter / فلترة · shared / مشترك.

---

## Lesson 2 — The same service under one name (`services.js`)

**What we built and why.** Like a phone book where "Mama", "Mom" and "Ommy" are three contacts for one person, Attune had three lists of
subscription services with different names («Shahid» / «Shahid VIP», «Apple» / «iCloud+»). Now there is one list, and an old name is
matched to the new one, so a subscription you saved before is never shown twice.

**The key code** (`web-src/services.js`):
```js
export const SERVICES = [ ["Netflix", /netflix|نتفليكس/i], ["Shahid", /shahid|شاهد\s?vip/i], /* … */ ];
export function serviceOf(text) {           // "NETFLIX.COM" → "Netflix"
  for (const [name, re] of SERVICES) if (re.test(text)) return name;
  return "";
}
export function sameService(a, b) { /* "Shahid VIP" and "Shahid" → true */ }
```
- `/netflix|نتفليكس/i` is a *regular expression* (تعبير منتظم): a pattern; `|` means "or", `i` means "capital letters don't matter".

**Security / safety.** A duplicated subscription makes your monthly total wrong and can hide a real double charge. Keeping your existing
Gemini line's name («Google Gemini») avoided creating a second copy on your phone.

**How it looks.** The Overpaying check, the screenshot reader and Autopilot all point at `services.js`.

**Practice task.** Add a made-up service `["Watchly", /watchly/i]` to the list in your head: what would `serviceOf("WATCHLY*SUB 99")` return?

Terms: regular expression / تعبير منتظم · list / قايمة · duplicate / مكرر.

---

## Lesson 3 — The right account for a bank message (`accounts.js`) and transfers

**What we built and why.** Before, every bank SMS went into the first account, like putting every letter in the first mailbox. Now Attune
reads the card's last 4 digits or the bank's name in the message and picks the matching account. And money you move from your bank to your
own Vodafone Cash is one *transfer* (تحويل), not spending plus income.

**The key code** (`web-src/accounts.js`):
```js
const l4 = cardOf(text);                         // "ending with 4417" → "4417"
const by4 = fits.filter((a) => a.last4 === l4);  // accounts that hold those digits
if (by4.length === 1) return by4[0].id;          // exactly one → that account
if (by4.length > 1) return "";                   // two → never guess
```

**Security / safety.** Never guessing is the safety rule: when two accounts fit, Attune keeps the old behaviour instead of putting money in
the wrong place. It only reads digits the bank already shows (the last 4), never full card numbers.

**How it looks.**
```
 "CIB: card ending with 4417 charged EGP 350" ──► cardOf → 4417 ──► account "CIB •• 4417"
 "تم شحن محفظتك بمبلغ 500 من بنك مصر"        ──► ownMove ──► transfer: Banque Misr → Vodafone Cash
```

**Practice task.** If you had two accounts named "CIB" and "CIB savings" and a message said "CIB: EGP 100 debited" with no digits, which
account would Attune pick, and why?

Terms: account / حساب · transfer / تحويل · last 4 digits / آخر ٤ أرقام.

---

## Lesson 4 — Work off the main thread (`PayListener.kt`)

**What we built and why.** A phone app has one "main thread" (الخيط الرئيسي) that draws the screen — like one cashier. Every notification was
making that cashier also do the paperwork (Recall, chats, money), so the screen stuttered. Now a second worker does the paperwork.

**The key code** (Kotlin, Android):
```kotlin
private val worker by lazy { android.os.HandlerThread("attune-notifs").apply { start() } }
private val work by lazy { android.os.Handler(worker.looper) }
override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return
    work.post { handle(sbn, true) }      // hand the job to the worker, return at once
}
```
- `by lazy` = made the first time it is needed (كسول = وقت الحاجة). `post { … }` = "do this on that worker".

**Security / safety.** One worker handles notifications in the order they came, so a payment is never processed twice or out of order.

**Practice task.** Why is it better to have ONE worker thread here rather than a new thread for every notification? (Hint: order.)

Terms: thread / خيط · main thread / الخيط الرئيسي · background / الخلفية.

---

## Lesson 5 — A small cleaner can break meaning ("now")

**What we built and why.** We wrote one shared "cleaner" that removes extra words around an order ("thanks", "pls", emoji). It also removed
"now" — but "car wash is 800 now" means *change my car wash plan*, and without "now" it became a new expense. The full test run caught it.

**The key code** (`web-src/askwords.js`, after the fix):
```js
// "now" is never taken off: "car wash is 800 now" is a change of the plan
t = t.replace(/(?:please|pls|thanks|thank you|ok|xx+|:\))$/i, "");
```

**Security / safety.** Every cleaner must keep words that change meaning. The lesson: test the whole app after a shared change (we run
`bash tests/run_all.sh` — about 2 hours — before every release).

**Practice task.** Name one other word that looks like filler but changes meaning in an order (for example in "remind me tomorrow").

Terms: test / اختبار · regression (a fixed thing breaking again) / رجوع غلطة.

---

## Lesson 6 — Load a page only when it opens (lazy loading)

**What we built and why.** Like not carrying every book to school every day, the app no longer loads the Agents and WhatsApp-groups pages at
start; they load the first time you open them. The first file went from 2.22 MB to 1.97 MB.

**The key code** (`web-src/attune.jsx`):
```js
// before: import { AgentsPage } from "./agents-ui.jsx";     (always loaded)
const AgentsPage = lazyPage(() => import("./agents-ui.jsx"), "AgentsPage");   // loaded when opened
```
- `import()` with brackets = load this file later, when asked (تحميل وقت الطلب).

**Security / safety.** Nothing changes for your data; a smaller start means less memory, so Android is less likely to close the app.

**Practice task.** Which page would you make "lazy" next, and why? (Think: which pages do you open least?)

Terms: lazy loading / تحميل وقت الحاجة · bundle / الملف المجمّع · memory / الذاكرة.

---

## Lesson 7 — One router for Chat, Home and voice (موجّه واحد)

**What we built and why.** A shop with three doors, each with its own clerk who answers differently, confuses customers. Attune had three
"doors" — Chat, the Home box (and a separate one on the computer!) and voice — each deciding by itself what a sentence means. Now they all
ask the same readers in the same order, so "what's my balance?" gets the same answer wherever you say it.

**The key code** (`web-src/cmdrun.js`, the Home box's router):
```js
// a question about your own data is answered where Chat answers it — never "What did you mean?"
if (!files.length && api.ownAsk && api.ownAsk(t)) return { type: "chat", text: t };
```
and voice (`web-src/voice-ui.jsx`) asks `LA.chatAsk(text, …)` before the AI model.

**Security / safety.** The same reader everywhere means a fix (or a privacy rule) made once protects every door; the model is asked only
when your own data can't answer.

**How it looks.**
```
 Chat ───┐
 Home ───┼──► cmdRoute / chatAsk (one order) ──► the same answer
 Voice ──┘
```

**Practice task.** Say (or type) "who owes me?" in Chat, then on Home, then by voice. Do all three give the same names and total?

Terms: router / موجّه · order of checks / ترتيب الفحص.

---

## Lesson 8 — Remember answers instead of recomputing (memoize / الحفظ المؤقت)

**What we built and why.** If someone asks you the same question 4,000 times, you write the answer down once. Follow-ups was working out
the name of every payment of the year each time it opened; now each answer is remembered, and the subscriptions list is kept until the data
really changes (checked by a "fingerprint" of the stored text). Follow-ups on a heavy phone opens about twice as fast.

**The key code** (`web-src/services.js`):
```js
const SVC_MEMO = new Map();                       // text → its service name
export function serviceOf(text) {
  const hit = SVC_MEMO.get(text); if (hit !== undefined) return hit;   // seen before → at once
  let out = ""; for (const [name, re] of SERVICES) if (re.test(text)) { out = name; break; }
  SVC_MEMO.set(text, out); return out;           // remember it
}
```

**Security / safety.** A remembered answer must never go stale: the subscriptions list's key is a fingerprint of EVERY character of the
stores it reads, so an edit like 500 → 600 (same length) is still seen.

**Practice task.** Why does the memo `clear()` itself when it has more than 20,000 entries? (Hint: the phone's memory.)

Terms: memoize / حفظ النتيجة · cache / ذاكرة مؤقتة · fingerprint (hash) / بصمة.

---

## Lesson 9 — A calm opening: show the page only when it is drawn (first paint / أول رسمة)

**What we built and why.** A shop that opens its shutter before the shelves are stocked shows you empty shelves, then boxes being
moved. Attune's opening did that: a white flash (the WebView before the page), a spinner, an empty frame, then the colour changing
from dark to light. Now the phone opens straight in the app's own colour (remembered from last time), keeps the page hidden while it
draws, and fades it in over 0.16 s once the page says "I'm drawn". (v10.9.16, 1 Dec 2026.)

**The key code** (`MainActivity.kt` + `NativeBridge.kt`):
```kotlin
@JavascriptInterface                       // the page can call this one function (and only this kind)
fun pageReady(bg: String?) {               // the page says: "my first screen is drawn, my colour is bg"
  val c = if (Regex("^#[0-9a-fA-F]{6}$").matches(bg ?: "")) Color.parseColor(bg) else null  // accept ONLY "#rrggbb"
  web.post { onPageReady?.invoke(c) }      // go back to the screen's own thread before touching views
}
private fun showPage(frame: View, bg: Int?) {
  if (bg != null) { frame.setBackgroundColor(bg); prefs.putInt("page_bg_day/night", bg) }  // remember for next time
  if (pageShown) return; pageShown = true
  web.animate().alpha(1f).setDuration(160).start()   // fade in once
}
// and a safety net: web.postDelayed({ showPage(frame, null) }, 4000) — never stuck hidden
```

**Security / safety.** `@JavascriptInterface` is a door from the web page into the phone's code, so the door checks what comes in:
the colour must match exactly `#` + 6 hex digits, anything else is ignored (no crash, no strange input stored). The 4-second safety
net means a broken page can never leave you with an invisible app. Only a colour is remembered — no personal data.

**How it looks.** Before: white → navy + spinner → empty → navy app → light app. After: app colour → (name + dot only if slower than
0.5 s) → the app fades in. Diagram: `Android window (saved colour)` → `WebView hidden` → page draws → `pageReady("#F4F5F3")` →
`fade in + save colour`.

**Practice task.** Why is the colour saved twice — once as `page_bg_day` and once as `page_bg_night`? (Hint: what happens if your phone
switches to dark mode at night and the app opens with the day's colour?)

Terms: first paint / أول رسمة · fade in / ظهور تدريجي · main (UI) thread / الخيط الرئيسي · input validation / التحقق من المدخلات ·
fallback timeout / مهلة احتياطية.

---

## Lesson 10 — Bugs that only live on certain days (date edge cases / حالات حدّية في التاريخ)

**What we built and why.** A shop sign that says "open in the next 30 days" misses the sale on day 31. Two Attune bugs only appeared on
the 1st of a month, so they were found when the full test run happened to cross midnight on 1 December:
(1) Home's phone card spot shows ONE card; on days 1–3 "Last month in one look" came first and hid "charged twice?" and "Salary
arrived". Now what can't wait comes first. (2) Follow-ups looked 30 days ahead, but December has 31 days: a monthly plan saved on
1 Dec (first payment 1 Jan) vanished — "All clear". Now it looks 31 days ahead. (v10.9.16, 1 Dec 2026.)

**The key code** (`web-src/timeline-ui.jsx`, `web-src/home-ui.jsx`):
```jsx
const days = Math.max(31, (week + 1) * 7 + 1);   // a whole month ahead, in ANY month (was 30)

<div className="home-one">                       {/* CSS: only the first card inside is shown */}
  {smart[0] && smart[0].score >= 75 ? <SmartRow … /> : null}   {/* urgent: "charged twice?" */}
  <SalaryHomeCard />                              {/* time-sensitive: sort the salary */}
  <MonthCard />                                   {/* can wait: last month's look (days 1–3) */}
```
Order = priority: in a "show only the first" box, the FIRST line decides what the person sees.

**Security / safety.** This is about money safety: a double charge you don't see is money you may never get back (banks have
dispute deadlines). An urgent warning must never be hidden by a nice-to-have summary.

**How it looks.** Before (1 Dec): Home → "Last month in one look". After: Home → "1,200 to Carrefour twice today — charged twice?";
the month look shows when nothing urgent is waiting.

**Practice task.** Name another place where "30 days" might really mean "one month". What happens on 31 January → 1 March? (Hint:
February.) The new test `tests/unit/v10916month.test.mjs` tries 7 different days — which day would you add?

Terms: edge case / حالة حدّية · priority / أولوية · off-by-one / غلطة بواحد · regression test / اختبار عشان الغلطة مترجعش.

## Lesson 11 — Ask what the plan is about, not one sentence for everyone (`askMode` / قرار واحد من الخطة نفسها)
*Built in v10.9.16 (2 Dec 2026) — Ali's car wash screenshot: "it is not came today or not, it is whether I will pay him the new month"*

**What we built and why.** Imagine a receptionist who asks every visitor "Did the plumber come today?", even the man who only came to pay
his rent. Attune did that: every repeating payment got "Came today? / Didn't come", because it was first built for the maid. Now ONE small
function looks at the plan Ali set up (how often, and whether someone *comes*) and picks the question: a monthly payment asks "Pay for
December?", a visit asks "Came today?", a weekday payment asks "Paid today?". People & plans and Follow-ups both ask that one function.

**The key code** (`web-src/life.js`):
```js
export function askMode(c) {
  if (!c || c.kind !== "regular") return "";       // only repeating payments have this question
  if (c.visit === true) return "visit";             // "the maid comes every Saturday" (set when the sentence is read)
  if (c.every === "month" || c.every === "year") return c.every;   // a payment for a period
  if (c.visit === false) return "day";              // "parking 1880 every Sunday"
  return /maid|tutor|driver|شغاله|سواق/i.test(c.title || "") ? "visit" : "day";   // plans saved before: decide by the name
}
```
- `return` = give back the answer and stop (إرجاع). `===` = exactly equal (يساوي بالظبط). `c.every` = a field of the plan (خاصية).
- `visit` is decided ONCE, when the sentence is read: "comes" / «بييجي» = a visit; «اللي بينضف السلم كل شهر» only describes who is paid.

**Security / safety.** A wrong question can record money wrongly: ticking "Came today" on a monthly payment wrote an expense on a day that
was never a payment day. Now the question matches what really happens, and "Not this month" writes nothing to Money. Plans saved before
this change (Ali's own car wash has no `visit` field) still work, because the function falls back to the period. No saved data was changed.

**How it looks.**
```
 sentence ─► parseLife() ─► plan { every:"month", visit:false }
                                   │
                         askMode(plan) = "month"
                    ┌──────────────┴──────────────┐
             People & plans                  Follow-ups
   "Car wash — December"             "Pay Car wash for December?"
   [ ] Paid for December — 700 EGP    [Paid]  [Not this month]
   [x Not this month]
```

**The test that keeps it.** `tests/askmode/gen.mjs` writes 10,000 different sentences (English + Egyptian, extra words like "by InstaPay",
"since March", typing slips) and checks the question AND the name. It found 9 real bugs on the way, e.g. «يوم ٥ 500» read as 5,500,
«كل سنه» read as 12 installments, "btw I pay" used as a bill's name, "LE 1,100" named "LE".

**Practice task.** In `tests/askmode/gen.mjs`, add one more helper to `HELPERS` (for example `["the tutor", "المدرس", "بييجي"]`), run
`node tests/askmode/gen.mjs 1` and tell me: did the score stay at 100 %? If not, what did Attune read wrong?

Terms: function / دالة · field / خاصية · fallback / خطة بديلة · test generator / مولّد اختبارات.

---

## Lesson 12 — Refresh in place instead of rebuilding (re-render vs re-mount / تحديث مكانه بدل البناء من الأول)
*Built in v10.9.16 — Ali: "opening Money page also glitches"*

**What we built and why.** Think of a shop: when one price changes you change the price tag; you don't knock the shop down and build it
again. Attune did knock it down. After ANY save anywhere (a reminder, a notification read), opening Money rebuilt the whole page, including
its hidden money engine (an old app inside a frame, an `iframe`), which takes about a second to start on a phone. Measured at phone speed,
that was ~1.2–1.5 s of frozen frames. Now Money keeps its engine and only works its numbers out again. The engine also starts after the first
screen is drawn, and its messages redraw Money only when the money really changed.

**The key code** (`web-src/attune.jsx`, simplified):
```js
// before: a new key = React throws the page away and builds a new one (and the engine frame restarts)
<Guard key={"g-money-" + gen}> <MoneyTab /> </Guard>
// now: Money keeps its key; it gets a number that says "your data changed"
<MoneyTab fresh={gen} />
// inside Money: every sum is worked out again when `fresh` changes; the frame is never touched
const ver = ver0 + "|" + fresh;
const ledgerNow = React.useMemo(() => loadLedger(), [ver, view, pane]);
// a message from the engine: redraw only if the saved ledger is really different, as background work
if (ledgerChanged()) React.startTransition(() => setVer((x) => x + 1));
```
- `key` = React's name tag for a part of the screen (مفتاح); a NEW key = build it from zero (re-mount / بناء من الأول).
- `useMemo` = remember a result until its inputs change (حفظ النتيجة). `startTransition` = "this can wait", so taps and scrolling go first.

**Security / safety.** The risk with keeping a page is showing OLD numbers. The test `tests/e2e_v10916moneyopen.py` saves a new payment
while Money is closed, opens Money, and checks that the payment is there at once AND the engine was not restarted, at a phone size and a
computer size. The old code fails it (the engine restarted every time); the new code passes.

**How it looks.**
```
 tap Money ─► show kept page ─► `fresh` changed? ─yes─► sums again (≈60–120 ms at phone speed)
                     │                              (engine frame stays alive)
                     └─ before: throw away + rebuild page + restart engine (≈1.2–1.5 s of stutter)
```

**Practice task.** Open `tests/e2e_v10916moneyopen.py`. Which line checks that the engine was NOT restarted? (Hint: it marks the frame
with `__kept = 1` first.) Explain in one sentence why a restarted frame would lose that mark.

Terms: re-render / إعادة رسم · re-mount / بناء من الأول · iframe / إطار جوه الصفحة · transition / شغل في الخلفية.

---

## Lesson 13 — "Signal 9" is not a crash (exit reasons / أسباب قفل التطبيق)
*Built in v10.9.16 — Ali's screenshot: "Attune closed unexpectedly last time: the system stopped it (signal 9)"*

**What we built and why.** If the building's power is cut, you don't blame the shop for "closing unexpectedly". Android tells Attune why
it ended last time; "signal 9" means Android itself stopped it (to free memory, or because Attune was swiped away). That is not Attune
breaking, but the tester's switch still showed a pop-up on every opening. Now only real breaks (an app error, an engine crash, not
responding, out of memory) are shown. Signal 9 goes only into the Engine log, and it is no longer kept as a "crash report" to send.

**The key code**:
```js
// web-src/attune.jsx — 3 out of memory · 4 crash · 5 engine crash · 6 not responding; 2 = a system signal → log only
if (!x.fg || ![3, 4, 5, 6].includes(x.reason)) return;
```
```kotlin
// ExitWatch.kt — a system signal is not added to the crash report
if (n.optBoolean("fg") && n.optInt("reason") != ApplicationExitInfo.REASON_CRASH
    && n.optInt("reason") != ApplicationExitInfo.REASON_SIGNALED) CrashLog.add(...)
```
- `includes` = "is it in this list?" (موجود في القائمة؟). `!` = NOT. `fg` = foreground: Attune was on the screen (كان قدامك).

**Security / safety.** Crash reports can contain private text from the screen, so sending fewer, real ones is safer as well as calmer. The
full reason is still in the Engine log on the phone. Nothing is hidden from Ali; it just isn't pushed at him.

**Practice task.** Android's numbers: `REASON_SIGNALED` = 2, `REASON_LOW_MEMORY` = 3, `REASON_CRASH` = 4, `REASON_CRASH_NATIVE` = 5,
`REASON_ANR` = 6. Which of them would still show the pop-up for a tester? And which one is "the phone ran out of memory"?

Terms: exit reason / سبب القفل · signal / إشارة من النظام · foreground / قدامك على الشاشة · crash report / تقرير عطل.

## Lesson 14 — Measure before you rebuild (profiling / قياس الأداء قبل ما تغيّر)

**What we built and why.** Imagine a shop that is slow at opening time. You could rebuild the whole shop, or first stand at the door
with a stopwatch and see who is actually slow. We thought Money's first-open stutter came from the old money engine (Yusr) and planned to
remove it. Measuring at phone speed showed that blocking the engine changed nothing; one small step was slow: turning the engine's packed
text back into bytes with a function called once **per character** (≈ 385,000 calls). A plain loop does the same work ~13× faster.

**The key code** (`web-src/attune.jsx`, `yusrDocumentHtml`):
```js
// before: Uint8Array.from(atob(text), (c) => c.charCodeAt(0))   ← a callback (دالة صغيرة) for every character
const b = atob(text);                 // base64 → a string of bytes (فك ترميز base64)
const u = new Uint8Array(b.length);   // a box of the right size, made once (مصفوفة بايتات)
for (let i = 0; i < b.length; i++)   // a plain loop (حلقة) — no function call per character
  u[i] = b.charCodeAt(i);             // copy each byte
```
The result is byte-for-byte the same (checked: `same true`).

**Security / safety.** Nothing about the data changes: same bytes, same document, same storage key (`ledger.v3`), so no payment can be
lost or read differently. The lesson for safety is the other one: a big rewrite of the money engine (balances, debts, zakāt, recurring
bills) to fix a stutter it didn't cause would have risked people's money records for nothing.

**How it looks.** Phone speed (CPU ×6), Money opened 2.5 s after start: frozen ~1.1–1.2 s, the first freeze ~450 ms; the engine
blocked → the same; Money opened after the warm-up → first freeze ~160 ms. The profiler (أداة القياس) named one function: the decoder.

**Practice task.** In a browser console, time `Uint8Array.from("x".repeat(500000), c => c.charCodeAt(0))` against a `for` loop that fills
`new Uint8Array(500000)`. Which is faster, and by how much? (Use `performance.now()` before and after.)

## Lesson 15 — A message to a helper that isn't there yet (a queue / طابور انتظار)

**What we built and why.** Imagine dropping a letter through the door of a shop before it opens: nobody is inside, so the letter is lost —
but the shop's sign already said "Thank you, received!". Money has a hidden helper (the Yusr engine) that saves every payment. To make Money
open faster, the helper starts a moment after the page appears. Measuring showed a real bug in that moment: a payment added in the first
second was sent to a helper that wasn't there yet — lost, while the screen said "Expense added". Now every message waits in ONE queue
(طابور), the helper is started at once, and when it says "ready" it gets everything that waited.

**The key code** (`web-src/attune.jsx`, Money):
```js
const waitRef = React.useRef([]);                 // the queue: things waiting for the engine (طابور)
const toYusr = (f) => {
  const b = bridgeRef.current;                     // the line to the engine (الجسر)
  if (b && b.isReady) return f(b);                 // ready → send now
  waitRef.current.push(f);                         // not ready → wait in the queue
  setFrameOn(true);                                // and start the engine now
  return { ok: true, queued: true };
};
bridge.on("ready", () => {                         // the engine says "I'm here"
  const w = waitRef.current; waitRef.current = [];
  for (const f of w) f(bridge);                    // deliver everything that waited, in order
});
```
Every sender (the + sheet, Money's box, settings) goes through `toYusr` — one place, not a fix on each button.

**Security / safety.** This is about money records: a lost payment makes balances and budgets wrong without anyone noticing. Rules kept:
nothing is sent twice (the queue is emptied before delivery), the order is kept, and a change that waits too long (15 s) says it failed
instead of pretending it worked. The test `tests/e2e_v10916queue.py` holds the engine back on purpose: the old code loses the payment
(4 FAIL), the new code saves it once.

**How it looks.**
```
 tap Save ──► toYusr ──► engine ready? ── yes ──► engine saves it
                              │ no
                              ▼
                       queue [payment] ──► start engine ──► "ready" ──► engine saves it
```
Also measured and cut in the same pass: the hidden Home was drawn twice behind Money (2 → 0), and Mind's search reader built ~35 patterns
even with nothing typed (first call 37 ms → 0.4 ms). Biggest freeze on Money's very first open: ~0.5 s this morning → ~0.14 s.

**Practice task.** In `toYusr`, what would happen if we forgot `waitRef.current = []` before delivering? Write down what the person would see
in Money after adding one payment early. (Hint: count how many times the engine is asked to save it if "ready" came twice.)

---

## Lesson 16 — Keep the tool, don't rebuild it every time (caching / الكاش: نحتفظ بالأداة بدل ما نعملها من الأول)

**What we built and why.** Imagine a baker who builds a new oven for every loaf, then throws it away. The bread is the same — it is just
very slow. Attune did that in four places: (1) every date on a screen («3 Dec 2026») built a new date-writer (a *formatter* / مُنسِّق) and
threw it away — People & plans built one per row; (2) the people finder (`mentions`) rebuilt its list of names for every payment it read;
(3) "Attune noticed" read all ~5,000 payments, notes and reminders again after any change; (4) Home parsed the whole Money book up to
3 times per draw just to ask "is this a brand-new app?". Now each one is built ONCE and kept (cached / محفوظ), and rebuilt only when what it
depends on really changes. At phone speed: Attune's start froze ~5.1 s in total → ~3.5 s; People & plans opens in ~0.25 s instead of ~1 s.

**The key code** (`web-src/fastfmt.js`, shortened):
```js
const cache = new Map();                                   // language + options → the formatter already built
const fast = function (locales, options) {
  const key = name + "|" + locales + "|" + JSON.stringify(options);   // what this date-writer is for (المفتاح)
  let f = cache.get(key);                                  // built before? use it
  if (!f) { f = new Intl.DateTimeFormat(locales, withDefaults(options)); cache.set(key, f); }   // first time only
  return f.format(this);                                   // write the date — the same words as before
};
Date.prototype.toLocaleDateString = fast;                  // ONE place: all 305 dates in the app get faster
```
`withDefaults` adds what the browser itself adds when you ask for "a date" with no parts (day / month / year) — so the words are exactly
the same. The test compares the old and new on 73,467 dates × languages × options: all identical.

**Security / safety.** A cache is a copy, and a stale copy can lie. The rules kept: (1) the key holds everything the answer depends on (the
language, every option; for people: every name, alias and role) — a renamed person is read again at once; (2) a formatter remembers the time
zone, so the cache is emptied whenever Attune comes back to the screen (after travel the dates are right); (3) every answer given out is a
fresh copy, so a page that changes its copy can't change the kept one; (4) anything unusual goes to the browser's own function, unchanged;
(5) each cache has a size limit, so memory can't grow forever. Nothing here reads or sends private data anywhere.

**How it looks.**
```
 before:  row 1 ─► build formatter ─► write ─► throw away      (×80 rows, again on every open)
 after:   row 1 ─► build formatter ─► keep ┐
          row 2 ─────────────────────────► use the kept one ─► write
          row 80 ────────────────────────► use the kept one ─► write
```

**Practice task.** `insightsCached` in `web-src/insights.js` keeps up to 4 answers. Write down two things that must be in its key so a NEW
payment shows up in "Attune noticed" at once (hint: look at `fp(stores.ledger)` — what does it read from the Money book?).

## Lesson 17 — Do only the work you use, and do it once (algorithmic cost / تكلفة الخوارزمية)

**What we built and why.** Imagine checking a guest list: for every guest at the door, someone reads the WHOLE list of 600 names from the
top. With 3,000 guests that is 1.8 million readings. Put the names in a phone book (an *index* / فهرس) and each guest is found at once.
Attune had three jobs like that at start-up: (1) the subscriptions check read every shop name it had seen for every payment (3,000 × 600);
(2) "Attune noticed" looked for people's names in all 1,500 notes, then threw those answers away — only payments and debts use them;
(3) the reminders for People & plans were saved one by one — the whole reminders list read, saved and drawn again for EACH plan.
Now: (1) an index of shop names, (2) names looked for only where they are used, (3) one save for all. The subscriptions check went from
~40–96 ms to ~10–40 ms on a computer (×6 on a phone); the answers are exactly the same (3,000 random households compared, 0 differences).

**The key code** (`web-src/overpay.js`, shortened):
```js
const under = new Map();                              // "talabat" → ["talabat · ali@x.com", …]  (the phone book / الفهرس)
const addKey = (key) => {                             // a new shop + account key is filed ONCE, when it first appears
  for (let i = key.indexOf(" · "); i !== -1; i = key.indexOf(" · ", i + 1))
    (under.get(key.slice(0, i)) || under.set(key.slice(0, i), []).get(key.slice(0, i))).push(key);
};
const accts = under.get(shop) || [];                  // before: [...by.keys()].filter(o => o.startsWith(shop + " · "))
```
`under.get(shop)` jumps straight to the right page of the phone book; the old `filter` walked every key, for every payment.

**Security / safety.** Speed must never change an answer about money. So the new code keeps the same ORDER (a key is filed when it first
appears, like the old list), and a test compares the old and the new function on 3,000 random households (shops, two email accounts, amounts
that differ by 1 piastre): 0 differences. The reminders: the list saved once is exactly what saving one by one left (a plan that appears twice
keeps its last version, at the end) — no reminder lost or doubled.

**How it looks.**
```
 before:  payment ─► read ALL 600 shop keys ─► pick the matching ones      (× 3,000 payments)
 after:   payment ─► under.get("talabat") ─► the 1–2 matching keys          (× 3,000 payments)
```

**Practice task.** In `web-src/insights.js`, find `isPay` and `isOwed`. Explain in one sentence why tagging a NOTE (not a payment) can't
change any "Attune noticed" card (hint: search the file for where `tagged` and `pays` are used).

## Lesson 18 — Hand memory back when you rest (memory release / ترجيع الذاكرة)

**What we built and why.** A restaurant that closes for the night but keeps every table set and every oven hot pays for it, and the landlord
(Android) may lock the door. Your Engine log showed Android stopping Attune ("signal 9 · LowMem") with 600–900 MB still held — minutes AFTER
the model was let go. Freed memory is not automatically returned to the phone: the program's allocator (*malloc* / مدير الذاكرة) keeps it
"just in case". Now, 4 minutes after you leave Attune: the AI model goes (as before), the search model (bge-m3) goes too, Java's garbage is
collected, and the allocator is asked to hand everything free back to Android (`mallopt(M_PURGE_ALL)`). The log now writes how much is still
held (for example "Memory after letting go: 850 MB → 180 MB" — real numbers come from your phone), so the next log tells us exactly what is left.

**The key code** (`app/src/main/cpp/attune-engine.cpp` + `MainActivity.kt`, shortened):
```cpp
JNIEXPORT jint JNICALL Java_com_aldibiki_attune_EngineNative_nPurge(JNIEnv *, jobject) {
#if defined(M_PURGE_ALL)
    if (mallopt(M_PURGE_ALL, 0) == 1) return 2;       // Android 14+: give back every free page
#endif
#if defined(M_PURGE)
    if (mallopt(M_PURGE, 0) == 1) return 1;           // Android 9+: give back what it can
#endif
    return 0;                                         // not known here: harmless, nothing happens
}
```
```kotlin
Engine.stop { restSmall() }                           // after the model is gone (on the engine's thread, never the screen's)
private fun restSmall() { Embedder.release(); System.gc(); EngineNative.nPurge(); /* + write before → after in the log */ }
```

**Security / safety.** (1) Nothing is deleted from your data — only memory the app is no longer using; (2) the search model is loaded again
the next time it is needed; (3) `Embedder.release()` waits if a search is running (it is `@Synchronized`), so nothing is cut mid-way; (4)
older engine libraries without `nPurge` are caught (`catch Throwable`) — the app can't crash from this; (5) it runs off the screen's thread,
so the phone never freezes while it cleans.

**How it looks.**
```
 you leave Attune ─► 4 min ─► model let go ─► search model let go ─► garbage collected ─► free memory handed back
                                                                                        └► log: "before MB → after MB"
```

**Practice task.** Open the Engine log after your next long break from Attune and find the line "Memory after letting go". Tell me the two
numbers — that is the real measurement from your Honor phone.

## Lesson 19 — Proof beats a hint (evidence order / الدليل أقوى من الإشارة)

**What we built and why.** A shop receipt often ends with "Invite a friend and get 20% off". If you throw away every paper that mentions a
discount, you also throw away real receipts. That is what happened: the shared advert check (`web-src/adverts.js`, the ONE place that decides
"is this an advert?") saw "offers / 20% off" and dropped "Shahid — invoice · Total: EGP 99", so Shahid was missing from the subscriptions list
in 38 of 10,000 test people. Now an invoice WITH its total that asks you for nothing counts as proof you paid — proof wins over a hint.
The screenshot reader (`subread.js`) got the same idea: your own next payment date ("Prochain paiement le 3 Dec", «الدفعة القادمة 27/11») or a
VAT receipt proves the screen is yours in any language.

**The key code** (`web-src/adverts.js`):
```js
const PAID_INVOICE = /invoice .{0,120} total: (currency) amount   |   total: amount .{0,120} invoice/;   // an invoice that shows its total
const UNPAID = /due|unpaid|overdue|pay now|pay by|reminder|failed|مستحق|ادفع/;               // …but not one that asks you to pay
export const paidInvoice = (t) => PAID_INVOICE.test(t) && !UNPAID.test(t);
export const isAdvert = (text) => offerWords && !moneyMoved && !priceNotice && !paidInvoice(text);   // proof → never an advert
```

**Security / safety.** The risk is the other way round: calling an advert a payment would put fake money into your month. So the rule is
narrow: the word "invoice" alone is still no proof ("You have an unpaid invoice of $45" stays out), a due / failed invoice stays out, and an
advert that only mentions an invoice ("get your invoice total down") stays an advert — each of these is a test.

**How it looks.**
```
 "Shahid — invoice · Total: EGP 99 · Discover new offers"
   offer words? yes ──► money moved? no ──► invoice + total, nothing due? YES ──► a receipt ✓ (was: an advert ✗)
```

**Practice task.** Which of these is proof of payment: (a) "Invoice #22 — total EGP 300 — due 5 Dec", (b) "Your invoice: total EGP 300. Thank
you! Get 10% off next time"? Write why, and which word in `UNPAID` decides (a).

## Lesson 20 — Let long words wrap (responsive text / النص اللي بيتلف)

**What we built and why.** A button sized for English "Check on the 1st of every month" ran 10 px past a 360 px phone in Russian
("Проверять 1-го числа каждого месяца"). Chips never wrap on purpose (they slide in a row), so a chip that holds a whole sentence now uses
`chipWrap` from `ui-kit.jsx` — the same chip, allowed onto two lines. One shared helper; the Ask examples already did this by hand and now use it.

**The key code** (`web-src/ui-kit.jsx`):
```js
export const chipWrap = (on) => chip(on).replace("whitespace-nowrap", "").replace(" h-11 ", " ")
  + " h-auto max-w-full py-2 whitespace-normal text-start";   // fit the screen, grow taller instead of wider
```

**Security / safety.** Nothing about data — but a button half off the screen can be missed or tapped by mistake; now every word is visible
and the whole button is tappable (still at least 44 px tall).

**How it looks.** Before: `[🔔 Проверять 1-го числа каждого меся|` (cut at the edge). After: two lines inside the screen.

**Practice task.** Find another `U.chip(` in `web-src/` whose text is a full sentence and say whether it should be `chipWrap`.

## Lesson 21 — Translate the sentence, not the machine that writes it (i18n placeholders / الترجمة بالفراغات)

**What we built and why.** Think of a form letter: "Dear ___, you owe ___ by ___". You translate the letter once, with the blanks, and then
fill the blanks. The Money Guardian's ready-made "friendly reminder" (for someone who owes you) was written by a small *function* (دالة),
and the code asked the translator `tr()` to translate the function itself — `tr()` only knows sentences, so it gave the function back
unchanged and the message stayed English in 19 languages (only Arabic had its own line). The launch sweep caught it: English text inside a
Russian page. Now the sentence with its blanks — `{n}` name, `{a}` amount, `{w}` which installment, `{d}` date — is translated in all 20
languages, and the code fills the blanks.

**The key code** (`web-src/guardian.js`):
```js
// before: tr(REMIND.en)(name, amount, which, date)  ← tr() got a function, returned it untouched → always English
return tr("Hi {n}, hope you're well! Just a friendly reminder about {a}{w}, due on {d}. Thanks a lot 🙏",
          { n: c.person, a: amt, w: which, d: s.date });        // the translated sentence, blanks filled after
```
and in each `web-src/i18n-<lang>.js`, e.g. Russian:
`"Hi {n}, …": "Привет, {n}! … напоминание о {a}{w}, срок — {d}. …"` — the blanks stay exactly the same.

**Security / safety.** A message that goes to another person must be in a language they read and must carry the right amount and date: the
test checks the name, the amount, the installment ("платёж 2 из 6") and the date are all inside the translated message. Nothing is sent by
itself — the person still reads and edits it in WhatsApp before it goes.

**How it looks.** Russian Money Guardian → "Напомнить" → «Привет, Laila! Надеюсь, у тебя всё хорошо. Просто дружеское напоминание о
2,000 EGP (платёж 2 из 6), срок — 2026-11-05. Большое спасибо 🙏» (before: "Hi Laila, hope you're well! …").

**Practice task.** Open `web-src/i18n-fr.js`, find the reminder line and check that `{n} {a} {w} {d}` are all there. What would the person
see if one of them were missing?

## Lesson 22 — One place decides how a date looks (a shared formatter / دالة تنسيق مشتركة)

**What we built and why.** Think of a shop with one rubber stamp for the date: every receipt looks the same. Attune had many pages each
writing dates their own way, and some printed the computer's own form, "2026-12-03" or "03/12/2026", and "1 days late". People read
"3 Dec" and "1 day late". Now one small module, `web-src/when.js`, is the stamp: every date a person reads goes through it, in their
language. The saved data keeps the computer's form (ISO / آيزو), because that sorts and compares safely; only what is SHOWN changes.

**The key code** (`web-src/when.js`):
```js
export function showDay(iso, now = new Date()) {            // "2026-12-03" → "3 Dec"
  const m = ISO_DAY.exec(String(iso || "")); if (!m) return String(iso ?? "");   // not a date? give it back untouched
  const o = { day: "numeric", month: "short" };
  if (+m[1] !== now.getFullYear()) o.year = "numeric";      // another year → "3 Mar 2027"
  return new Date(+m[1], +m[2] - 1, +m[3], 12).toLocaleDateString(dateLocale() || "en-GB", o);  // the person's language
}
export const daysLate = (n) => (Math.abs(n) === 1 ? tr("1 day late") : tr("{n} days late", { n: Math.abs(n) }));
```
`toLocaleDateString` (دالة المتصفح لكتابة التاريخ) writes the month name in the person's language: "3 ديسمبر" in Arabic, "3 déc." in French.

**Security / safety.** The reminder Attune prepares for someone who owes you now says "due on 5 Nov", not "2026-11-05". A clear date
avoids a misunderstanding about money between two people. The date is still only written, never sent by itself.

**How it looks.** Subscriptions: "Netflix · You told me · next 2026-12-10" → "next 10 Dec". Guardian: "Laila is 1 days late · 2,000 EGP
due since 2026-11-05" → "1 day late · due since 5 Nov".

**Practice task.** In `web-src/upkeep-ui.jsx` find `tr("next {d}", …)`. Does its `day()` already write the date nicely, or should it use
`showDay`? Write your answer and I'll check it.

## Lesson 23 — Customers and testers see different Settings (a feature switch / مفتاح خاصية)

**What we built and why.** A restaurant kitchen has tools the diners never see. "Test every page" and "Make a test pack" are your
testing tools; a customer opening Settings saw them too. Now they only appear in developer mode (tap the version number 7 times), which a
Play build can never turn on.

**The key code** (`web-src/attune.jsx`):
```jsx
{devMode() ? <><button … data-testid="settings-test-pages">Test every page</button></> : null}
//  ↑ devMode() = a test build AND the 7 taps. A customer's Play build → false → the row is not drawn at all.
```

**Security / safety.** "Make a test pack" exports your messages (with names and numbers hidden). Keeping it out of customers' hands means
nobody exports their messages by mistake, thinking it is a backup.

**How it looks.** Customer Settings: Set up your life · How to use Attune · Settings (no test rows). Your phone with developer mode on: the
two rows are back.

**Practice task.** Find `KNOW_ADMIN = devMode()` in `web-src/attune.jsx`. What does a customer NOT see because of it?

## Lesson 24 — Show names people know ("NETFLIX.COM" → "Netflix") and don't suggest what is already done

**What we built and why.** Your bank writes "NETFLIX.COM"; you'd say "Netflix". Home's "Attune noticed" card printed the bank's words in
lower case, "netflix com", and suggested setting up Netflix even though it was already in People & plans. Now `nameOf()` in
`web-src/suggest.js` uses the known services list (services.js) first, then the person's own words (Title Case only if they were all
capitals or all small). And `findIdeas(…, known)` drops a payee People & plans already looks after (whole words only, so a person
called "Ali" can't hide anything else).

**The key code** (`web-src/suggest.js`):
```js
export function nameOf(raw) {
  const svc = serviceOf(raw); if (svc) return svc;            // a known service → its own name ("Netflix")
  let s = raw.replace(/\.(com|net|org|io|app|eg|co)\b/gi, "");  // drop ".com"
  if (allCaps(s) || allSmall(s)) s = titleCase(s);            // "CAR WASH" → "Car Wash"; "McDonald's" kept
  return s;
}
```

**Security / safety.** Nothing is set up by itself: the card still asks "Yes / Not now / Never". The fix only stops wrong names and a
suggestion you would refuse.

**How it looks.** Before: "You logged netflix com 240 on day 10 — 3 months in a row". After: nothing, because Netflix is already in
People & plans. A new habit shows as "You logged Car Wash 700 on day 1 …".

**Practice task.** What would `nameOf("www.carrefouregypt.com")` give? Run `node -e` with it, or just guess and I'll check.

## Lesson 25 — Prices live in one table; a switch turns an offer off (a lookup table + a feature flag / جدول أسعار + مفتاح)

**What we built and why.** Like a shop's price board: change the board and every till shows the new price. You picked P4 (lower prices to
win many first customers) and L2 (no lifetime plan). Every price the Plan page shows comes from one table, `REGION_PRICES` in
`web-src/billing.js`: one row per country, in its own money. The lifetime plan is behind one switch, `LIFETIME_UNTIL`. Empty = off, so it
comes back by writing one date.

**The key code** (`web-src/billing.js`):
```js
//          tier    money  sign    month  year   (lifetime, kept but hidden)  business
eg: L("low", "EGP", "EGP ", 69,    499,   1999,                         14999),
export const LIFETIME_UNTIL = "";                 // L2: no lifetime — put a date here to offer it until that day
export const lifetimeOffer = (now) => !!LIFETIME_UNTIL && today(now) <= LIFETIME_UNTIL;   // "" → false
```
The Plan page draws its tabs from `["month", "year", ...(lifetimeOffer() ? ["life"] : [])]`, so with the switch off the Lifetime tab is never drawn.

**Security / safety.** The price a person sees must equal the price Google Play charges, or it looks like a trick. So `PLAY_PRICES.md` is
made FROM the same table. The real payment always goes through Google Play, and Attune never sees card details.

**How it looks.** Egypt Plan page: Monthly EGP 69 · Yearly EGP 499 ("≈ EGP 42 a month — save 40%"). There is no Lifetime tab.

**Practice task.** If you wanted Egypt at EGP 79 a month, which ONE line would you change, and which test would then tell you to update it
(hint: tests/unit/v529.test.mjs)?

## Lesson 26 — Fix a word once, everywhere ("See all → Agents report" → "Agents report ›")

**What we built and why.** You picked 14 wording changes (W1A–W14A). Most were simple word swaps. One wasn't: "See all → … report"
appeared on about ten pages, in 20 languages. Instead of changing ten pages × 20 languages, all report links already go through one
shared piece, `SeeAll` in `web-src/dash-kit.jsx`. A small function there keeps only the part after the arrow, and every language
already has that arrow (→, or ← in Arabic). One change fixed ten pages in every language.

**The key code** (`web-src/dash-kit.jsx`):
```js
export const reportName = (t) => {
  const p = String(t ?? "").split(/\s*[→←]\s*/);        // cut at the arrow, either direction
  return p.length > 1 && p[p.length - 1] ? p[p.length - 1] : String(t ?? "");   // keep the last part ("Agents report")
};
// in SeeAll:  <span>{reportName(title)}</span> … <span>›</span>
```

**Security / safety.** A wording change must never change what a button DOES. The tests press each changed button (Web: Auto →
Always → Never → Auto; Passwords: One by one / All at once) and check that it still does the same job.

**How it looks.** Tools: "See all → Tools Report … Report →" became "Tools Report ›".

**Practice task.** What would `reportName("See all")` return, with no arrow? Why is that the safe answer?

## Lesson 27 — One module decides by country ("faith.js": Zakāt on or off)

**What we built and why.** Like a shop that sets its window display per city, Attune now shows Zakāt where most people are Muslim, and
hides it elsewhere until you switch it on. One small file, `web-src/faith.js`, makes that decision. Money's tab bar and Money's card
both ask it, and Fit & Food's halal meals use the same list of countries. Before this, Fit had its own copy of the list, and two copies
can drift apart.

**The key code** (`web-src/faith.js`):
```js
export function faithOn(feature, store, cc) {
  const v = store.getItem("attune:faith:" + feature);   // your own switch in Settings
  if (v === "1") return true;  if (v === "0") return false;   // ← your choice always wins
  return MUSLIM_MAJORITY.has(cc);                       // otherwise: what your country says
}
```
Money: `if (!faithOn("zakat")) return null;`, so the card is simply not drawn.

**Security / safety.** Hiding is not deleting: your Zakāt payments and history stay in the ledger. Turn the switch on and everything is
back. The country only sets the starting point (the default); it never overrides what you chose.

**How it looks.** Germany: Money tabs Home · Trends · Accounts · Goals · Bills (no Zakāt); Settings › Your day › "Zakāt in Money ○ —
Off in your country unless you turn it on". Egypt: the Zakāt tab as before.

**Practice task.** In `faith.js`, Nigeria is on the list. Find the comment that says why. Would you keep it? Write one sentence.

## Lesson 28 — Examples that fit the person (a lookup by country + templates / جدول حسب البلد + قوالب)
**What we built and why.** Like a teacher who uses local names in a maths problem ("Mike buys lunch for $15" in New York, "أحمد اشترى غدا بـ150" in Cairo), Attune's example sentences now use names and amounts from your country. One file, `web-src/examples.js`, has a small table — one row per country (lookup table / جدول بحث) — and each sentence is a template (قالب) with holes like `{name}` and `{a}`.
**Key code**
```js
export const EXAMPLES = { us: P(["Mike"], ["Jake"], 15, 12, 50, …), de: P(["Jonas"], …), eg: P(["Ahmed", "أحمد"], …) };
export function exVals(cc = myCountry(), lang = getLang()) {
  const e = EXAMPLES[cc] || EXAMPLES.eg;                // unknown country → a safe default, never an empty line
  return { name: …, a: exNum(e.lunch), b: exNum(e.taxi), … };
}
export const ex = (key, cc, lang) => tr(EX[key], exVals(cc, lang));   // the language gives the words, the country the values
```
`tr()` translates the template; then the holes are filled. So German words + German amounts: "Mittagessen 12, Taxi 18".
**Safety.** The examples are made-up names — no real person's data. A test runs every example of every country in every language through the real Home reader, so an example can never teach someone a sentence that Attune then fails to understand.
**How it looks.** Country → examples.js → Home box hint / Money box / first minute (all read the same table).
**Practice.** Open `web-src/examples.js` and add a row for Kenya (`ke`) with a name, a friend and amounts in shillings. What would `ex("owes", "ke")` show?

## Lesson 29 — A test that finds real bugs (testing every combination / اختبار كل الحالات)
**What we built and why.** We didn't just check that the examples *look* right — we fed all 30 countries × 21 languages (26,495 checks) into the code that reads what you type. Like a chef who tastes every dish before it leaves the kitchen. It found real mistakes the old tests missed: Russian «обед 150, такси 60» was not recorded at all; "spent 45,000 on lunch" was saved as *Fried egg on toast* (the comma in 45,000 cut the sentence and "on" matched a food); "I lent José 50" saved the person as "Jos" (the accent stopped the name).
**Key code** (the thousands comma is part of the number):
```js
// fitread.js — before reading foods
text = String(text || "").replace(/(\d),(\d{3})(?!\d)/g, "$1$2");   // "45,000" → "45000"
// life.js — a name may have accents: \p{Lu}\p{Ll}+ = an upper-case letter then lower-case letters in ANY alphabet
/(?<![\p{L}\p{N}_])(\p{Lu}\p{Ll}+(?:\s\p{Lu}\p{Ll}+)?)\s+(?:owes|…)/u
```
`\b` (word boundary / حد الكلمة) in JavaScript only knows English letters — "é", "ğ", "ж" look like spaces to it. `\p{L}` (any letter / أي حرف) with the `u` flag knows every alphabet.
**Safety.** Money mistakes are the worst kind: a debt saved as a spending, or an expense with the wrong name. Each fix is in the ONE module that decides it, so every screen gets it at once.
**Practice.** In a browser console try `/\bé/.test("José")` and `/(?<!\p{L})é/u.test("José")`. Why are the answers different?

## Lesson 30 — Defaults that follow the country, choices that stay yours (default vs. user choice / الافتراضي واختيار المستخدم)
**What we built and why.** Ali: "for Muslim-majority countries it is opened automatically and for non-majority countries closed". Prayer times, Ramadan mode, Zakāt and the Hijri date now switch on by themselves in Egypt, Saudi Arabia, Indonesia…, and stay off (folded under "Faith ▸") in Germany or the US. But once you touch a switch, your choice wins forever — like a thermostat with a factory setting that you can override.
**Key code**
```js
// dayset.js — `own` remembers which switches the person touched
for (const k of ["prayers", "ramadan"])
  if (!c.own.includes(k) && !(v && v[k] === true)) c[k] = faithDefault(k, myCountry(s));   // not touched → the country decides
// faith.js — the Hijri date in the app's language, from the phone's own calendar
new Intl.DateTimeFormat(locale + "-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(now);
```
**Safety.** Faith is personal: nothing is forced on anyone, nothing is hidden from anyone — the switch is always there. Without `own`, changing any other setting would have "frozen" the prayers to whatever the default was that day.
**How it looks.** Egypt Home: "Friday, December 4 · 24 Jumada II 1448 AH" + prayer times. Germany Settings: a closed "Faith ▸ Prayer times · Ramadan · Zakāt".
**Practice.** What does `faithDefault("hijri", "my")` return (Malaysia)? And for `"gb"`? Check your answer in `web-src/faith.js`.

## Lesson 31 — Updating the screens without a new APK ("over-the-air" updates / تحديث من غير ما تنزّل التطبيق تاني)
**What we built and why.** Attune is two parts: the Android shell (Kotlin — the engine, SMS, notifications) and the screens (a web page inside it). Like a TV that stays the same while the channels change, the new **live tester build** keeps the shell and fetches the newest screens from GitHub each time it opens. Expo Go does this for React Native apps; Attune isn't React Native, so we built the same idea in.
**Key code**
```kotlin
// LivePlan.kt — decide what to fetch: the APK already has it? the phone already has it? else download
for ((p, s) in remote) when {
    bundled[p] == s -> apk += p      // same fingerprint as inside the APK → serve from the APK
    have[p] == s -> cp += p          // the phone's last copy has it → copy
    else -> dl += p                  // changed → download
}
// LiveWeb.kt — never trust what arrives: every file must match its fingerprint
if (sha1(bytes) != remote[path]) throw IOException("$path: fingerprint does not match")
```
A fingerprint (hash / بصمة) is a short code computed from a file's bytes: change one letter and the fingerprint changes.
**Safety.** (1) Only the tester build has it — the Play Store build can't load code from the internet (Google forbids that, and it would be a risk). (2) Files come from a commit's fixed address and each is checked by its fingerprint, so a broken or changed download is thrown away. (3) Paths like `../` are refused, so nothing is written outside its folder. (4) If a new version can't draw its first screen twice, the phone goes back to the screens inside the APK by itself. (5) The offline lock blocks it, and the network log shows it.
**How it looks.** GitHub `live-preview` → live.txt (list + fingerprints) → only changed files → new folder → page reloads ("Tester: newest screens…").
**Practice.** Open `app/src/main/assets/www/live.txt`. Pick a line and explain what the two parts are. Then: why does `LivePlan.safePath("../x.js")` return false?

## Lesson 32 — v10.9.20: reviewing the app like a customer (4 Dec 2026)
**What we built and why.** Like a restaurant critic who orders as a normal guest, we opened every page the way a customer sees it
(no developer switches), at phone and computer size, in English and Arabic, and read every line. We found 18 mistakes — the same
amount said three times, dates written like a computer ("12-10"), an old internal name ("Yusr") on the Zakāt card, a dot with
nothing before it — and fixed each one in the ONE place that decides it (when.js for dates, timeline-ui for the Follow-ups lines).
**Key code** (`web-src/timeline-ui.jsx`):
```js
export const iso = (t) => (t ? "⁨" + t + "⁩" : t);      // keep a name's own direction (عزل الاتجاه)
export function comingLine(items) {                                 // the day FIRST, then what happens that day
  const g = [];
  for (const x of items) { const d = dayLabel(x.date), w = iso(x.what) + (x.amount ? " " + fmt(x.amount) : "");
    const last = g[g.length - 1];
    if (last && last.d === d) last.w.push(w); else g.push({ d, w: [w] }); }   // same day → same group
  return g.map((y) => y.d + ": " + y.w.join(", ")).join(" · ");
}
```
- `iso` wraps a name in two invisible Unicode marks (FSI / PDI) so "Car wash" stays in its place inside an Arabic sentence.
- the loop groups (تجميع) items by day, so the reader never wonders which date belongs to which item.
**Safety.** Wording mistakes cost trust in a money app: a line that says "2,000" four times, or "next 3 Dec" on 4 Dec, makes people
doubt the numbers. Now one module decides each date and each amount, and a test (tests/unit/v10920review.test.mjs, 282 checks) keeps it.
**How it looks.** Before: "Coming: Maid 600 · Tomorrow — call the bank · Tomorrow — …" → After: "Coming: Tomorrow: Maid 600, call the bank · Mon, Dec 7: dentist appointment".
**Practice.** In `comingLine`, what would the line say if three items were all "Tomorrow"? Write the expected text, then check it in the app.
**Terms.** isolate / عزل · group / تجميع · shared module / ملف مشترك · regression test / اختبار يمنع رجوع الغلط.

## Lesson 33 — v10.9.21: one helper for money text, one name for the AI place (5 Dec 2026)
**What we built and why.** Like a shop that prints every price tag from the same machine, Attune now writes every "amount + currency"
through ONE function (`withCur` in curshow.js). That made Ali's pick R7A — Arabic shows "600 ج.م", number first — a change in one
place instead of fifty. The same idea gave the AI page one name (`aiName()` in showtext.js): "AI on this phone" on a phone,
"AI on this computer" on a computer — never "Engine" in one message and another name in the next.
**Key code** (`web-src/curshow.js`):
```js
const AR = { EGP: "ج.م", SAR: "ر.س", AED: "د.إ" /* … */ };
export const curLabel = (c, lang = getLang()) => (arabicUI(lang) && AR[c]) || c;   // the label for this language
export const withCur = (numText, c, lang = getLang()) => {
  const l = curLabel(c, lang); if (!l) return String(numText);
  return arabicUI(lang) && l !== c ? "⁧" + numText + " " + l + "⁩"   // Arabic: kept right-to-left
                                   : numText + " " + l;                         // others: "600 EGP"
};
```
- `AR` is a lookup table (جدول بحث): code → Arabic short form.
- `⁧ … ⁩` is an invisible right-to-left "isolate" (عزل): the pair reads correctly even inside a left-to-right number box.
**Safety.** Money text that changes order between pages makes people misread amounts. One helper = one rule everywhere; the test
(tests/unit/v10921picks.test.mjs, 689 checks) fails if a page writes "EGP 600" again or if any message says "Engine".
**How it looks.** Follow-ups in Arabic: «جه يوم السبت؟ · 600 ج.م» with buttons «أيوه ✓» / «لأ».
**Practice.** Add Iraq's dinar to the `AR` table (code IQD) — it is already there; find which line, and what `withCur("50", "IQD", "ar")` returns.
**Terms.** helper function / دالة مساعدة · lookup table / جدول بحث · isolate / عزل · placeholder {ai} / خانة بتتملي.

## Lesson 34 — v10.9.22: remembering answers so the phone starts faster (5 Dec 2026)
**What we built and why.** Imagine a waiter asked "what's in the soup?" fifty times in one evening: the first time they go to the
kitchen, then they remember. When Attune opens on a full phone it asked the same questions hundreds of times — "is this word a
person's name?", "which month is this payment in?", "what time zone is the phone in?" — and worked each answer out again. Now each
answer is worked out once and kept (memoize / نحفظ الإجابة), in the ONE shared module that decides it (entities.js, insights.js,
suggest.js, money-calm.js, country.js). On a heavy phone (CPU ×6) the start freeze went from about 3.3 s to about 2.8 s; the answers are the same.
**Key code** (`web-src/entities.js`):
```js
const NEWMEMO = new WeakMap();                                // one notebook per list of people
export function newNames(text, dir) {
  const index = peopleIndex(dir);                             // the same object until the people change
  const key = skipList(dir) + "\u0000" + String(text || "");  // the key = everything the answer depends on
  let memo = NEWMEMO.get(index); if (!memo) NEWMEMO.set(index, (memo = new Map()));
  const had = memo.get(key); if (had) return [...had];        // a COPY: a caller can't spoil the kept answer
  const v = newNames0(text, dir);                             // the old function, unchanged
  if (memo.size >= 20000) memo.clear(); memo.set(key, v); return [...v];
}
```
- `WeakMap` (خريطة ضعيفة): when the old list of people is thrown away, its notebook goes with it — no memory left behind.
- the cache key (مفتاح الحفظ) holds every input the answer reads: add a person or skip a name → a new key → a fresh answer.
- `[...had]` returns a copy (نسخة), so a page that changes the list can't change the next answer.
- `memo.clear()` at 20,000: a ceiling so the notebook can't grow forever.
**Safety.** A remembered answer is dangerous if it goes stale: a new contact still shown as "a new name", or a new bill missed on Money.
Every cache here is keyed on exactly what the answer reads (and the day, for Money), and tests/unit/v10922speed.test.mjs compares the kept
answer with a fresh one on hundreds of random households (3,000 texts, 150 + 300 + 100 households) — plus "a new card is seen at once",
"a new bill is seen at once", "another day is worked out again", "your payments are never changed".
**How it looks.** Nothing changes on screen — that is the point. Before → after on a heavy phone: Home appears with ~0.5 s less frozen time.
**Practice.** In `moneyOverview` the key includes today's date. What would go wrong if it didn't? (Hint: a bill due "tomorrow" at 11 pm.)
**Terms.** memoize / نحفظ الإجابة · cache key / مفتاح الحفظ · stale / قديمة ومش محدثة · copy / نسخة · WeakMap / خريطة ضعيفة · profile / قياس الوقت.
