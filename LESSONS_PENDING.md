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
