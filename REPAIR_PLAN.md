# Attune repair plan (Ali, 28 Nov 2026: "I want a complete plan in everything in the app to make it better overall")
Page with the evidence, the scoreboard and Ali's decisions D1–D6: https://claude.ai/artifact/BkAo2My6XLuggJonNLnfeN

## Ali's decisions (28 Nov): D1A D2A D3A D4A D5A D6A — all OK'd (D2 D3 D4 D6 on 29 Nov, D1 D5 on 29 Nov later)
- D1A: the Play closed test starts when P6 is green; launch ~mid-January.
- D2A: first release = 9 core pages (Home, Chat, Money, Follow-ups, To-dos & lists, Dates & papers, People & plans, Mind, Passwords); the rest under "More (early)".
- D3A: nothing found → say it plainly + two buttons (Add a payment / Search Mind).
- D4A: Settings › Make a test pack (anonymised on the phone, shared once).
- D5A: keep Glass; drop card shadows on phones only if the health line shows stutters.
- D6A: one subscriptions list, each line says where it came from.
Visible ones (D2 D3 D4 D6): Ali OK'd all four on 29 Nov → BUILT in v10.9.13 (see below).

## The five root causes (measured 28 Nov by 4 code audits + a page-by-page walk-through)
1. The same question is answered in many places: advert 7 files, amount 8, merchant 7, dates 10, ~35 deciders per Chat sentence, Chat ≠ Home chain.
2. Tests don't test what the phone does: single functions, my own data, prewarm off under webdriver, the persona test's "EG" country ignored.
3. Parts don't share facts: a debt paid back isn't lowered, Guardian doesn't see People & plans subscriptions, repeats shown wrong.
4. Phone-only problems are invisible to desktop tests (kills, ANRs, scroll, Android rules — place reminders and the hidden agent browser never worked).
5. Wide app, one 13,400-line App component: any write re-mounts every kept page (660–1,670 ms opens).

## Phases (no new features until the scoreboard is green; fix the shared module, never the screen)
- [~] P0 freeze + real data: Ali's test pack (D4) — BUILT v10.9.13: Settings › Make a test pack (testpack.js: names → Person N, digits → ••••,
  emails → a1@x, codes left out, on the device, shared once), tests/pack/run.mjs checks every message against tests/pack/expect.json
  (Ali's marks) — WAITING for Ali's first pack. SENTENCE BANK BUILT 29 Nov: tests/e2e_v10913bank.py types tests/chatbank/sentences.mjs (46) into
  the REAL Chat at 390 + 1366 (orders: taps the card's button as a person would) → tests/chatbank/out-<w>.md. First honest result: 35 / 46 at
  both sizes. Wrong in the app (→ P2/P3): "how much money do I have left" (month spending, not the balance) · "when is my next salary"
  (what came in) · "how much do I owe in total" ("You owe in nothing") · "do I owe anyone" (lists Netflix) · "lunch 150 with omar", "add
  milk", "3atet Sara 1500", "cancel the dentist reminder" (go to the model — nothing done) · "lunch with Ahmed 450, he owes me half" (owes 450,
  no expense) · "car wash 700 on Tuesday" (every Tuesday). To check: "my passport expires on 1 March 2027" (Watch it → not in Dates & papers
  yet — the test's tap or the app). Bank mistakes fixed openly: food last week = 420 (the 24th is this week). Before: OPEN: the sentence bank through the real Chat / Home path (the D3 work showed why: Chat's
  old money table answered before the shared reader — fixed for named things; P2 makes one router), prewarm on at phone speed.
- [~] P1 one money core — PART 1 DONE (28 Nov, v10.9.12): adverts.js (one advert / "money moved" decision, 7 private lists merged; every
  reader imports it) · dedupe.js (samePayment / samePayee across scripts, family names, branches, accounts, currencies; txnCurrency) used by
  paylog inbox + alreadyIn, autopilot.inLedger, guardian "charged twice", overpay · paytext fixes the generators found (a time glued to the
  amount 1:23+120 = 23,120; a %, a promo code, a year as the amount; "order total" as an order number; payees after «إلى حساب» / «شراء من» /
  «لصالح» / «حسابك من»; "Transaction approved" / "renewed for" = out) · Autopilot cards carry currency; overpay uses Money's amount reader;
  notifmeaning "money in" restored; categories: food delivery first, Autopilot asks paylog.categorise; Guardian per currency; services: 5
  audit bugs fixed in place (Shahid ≠ «شاهد», Claude the app only, Gemini known, Steam not a subscription; Google One kept = Gemini, Ali's 9 Nov case).
  Tests: tests/adverts/gen.mjs, tests/dedupe/gen.mjs (10,000 HARD each, 100 %), tests/unit/v10912money.test.mjs.
  OPEN in P1: one services.js list (3 lists still, names differ — renaming touches saved subscriptions); a wallet top-up from your own bank is
  a transfer between your accounts (needs a transfer entry — P3); lifeask's money sums per currency (merged into myledger in P2);
  accounts.js (a bank SMS / card last4 → its Money account).
- [x] P1 (rest) DONE 29 Nov (v10.9.14): services.js — ONE list of services for the Overpaying check, the screenshot reader and Autopilot
  (one name per service; old names «Shahid VIP» / «Apple» / «Google One» matched by sameService, so a saved line is never duplicated;
  Google One = Gemini stays one line «Google Gemini», the name Autopilot saved on Ali's phone; domain shops never assumed a subscription) ·
  accounts.js — the card's digits / the bank / the wallet a message names → its Money account (paylog.appendToLedger and the inbox ask it;
  another currency's card or two accounts of one bank → no guess) · ownMove — a wallet topped up from your own bank is ONE transfer (the
  bank's SMS and the wallet's SMS of it once; airtime / a person never) · moneyread — notifmind.amountIn and gmail.isPaymentEmail ask
  paytext + adverts (firstmin already did). Tests: tests/accounts/gen.mjs + tests/moves/gen.mjs 10,000 HARD 100 % (70 % / 69 % shapes),
  tests/unit/v10914accounts.test.mjs, v10914services.test.mjs. (The old lists stay as re-exports of services.js, so nothing that imports them breaks.)
- [~] P2 — PART 1 DONE (29 Nov, v10.9.14): the sentence bank through the REAL Chat 46 / 46 at 390 + 1366 (tests/e2e_v10913bank.py,
  tests/chatbank/). Fixed in the shared readers, never on a screen: balance (myledger HAVE → the accounts' balance), next salary (NEXT_PAY),
  what I owe (lifeask owedOut: no subscription, «in» / "Right" / "Pls" no names, «مديون»), a shared spending (life.splitOf → Money + the share
  owed; Chat uses Home's doer), "on Tuesday" once + dated / "every Tuesday" a repeat for any thing (life.js, logtext.dateIn), cancel a
  reminder (actions.cancelAsk + matchReminders, cmdrun → Chat's cmdLocal), "add milk" / «ضيف» / "deef" (autolist), Franco letters / ordinals
  never the amount (paytext), "egp" never an egg (fitread), «الصيدليه» = «الصيدلية» (logtext.catOf, doit asks it), ONE clean-up of the words
  around an order (askwords.tidyOrder: cancel, split, doit) and around a question (frontOf: emoji, "Question:", «بسرعه»), the kept pages
  (Dates & papers, People & plans) hear Chat's "Watch it / Save it" while open. tests/bank10k/gen.mjs 10,000 HARD 100 % (seeds 1 4 7),
  62 % shapes, 2,500 held-out 100 % (tests/unit/v10914p2.test.mjs). Generator mistakes said openly: "?" on orders, punctuation inside
  words, stacked cash notes, English time words in Arabic sentences, a repeated extra.
- [x] P2 (rest) — ONE router DONE (29 Nov, on the branch): voice asks the shared reader (chatAsk) before the model (it never did — "what's my balance?" by voice missed every fix); Home's router (cmdrun) sends a question about your own data to Chat before guessing, and runs Chat's own cmdLocal for outcomes it has no card for; the computer Home had a THIRD router (lists → the doer → Chat; it answered "what's the best phone under 15000?" with "You spent 240 EGP on Bills") — it asks cmdRoute first now. The sentence bank: 46/46 through Chat AND Home's box at 390 + 1366 (tests/e2e_v10913bank.py, BANK_VIA=chat,home); voice's order checked in tests/unit/v10914router.test.mjs.
- [x] P3 one fact one place — DONE 29 Nov (v10.9.14): debts.js — ONE "is this debt still open, how much is left?" (stillOpen / leftOf /
  openDebts) for Chat, the month review, the brain, the Guardian and Follow-ups (Chat's "who owes me?" counted a closed and a deleted debt:
  2,800 instead of 2,000; the Guardian could call a closed debt late) · subscriptions — D6 subslist.js · "paid me back" lowers the debt
  (doit repay, tested) · "half" / "split it" / «عليه النص» = the whole spent + the share owed (life.splitOf) · "on Tuesday" once, "every
  Tuesday" / "on Tuesdays" a repeat for any thing. tests/unit/v10914debts.test.mjs; "who owes me" with closed + deleted debts added to
  tests/bank10k/gen.mjs (100 %, seeds 1 4 7) — it found «ليا فلوس عند مين» and "people" read as a name.
- [x] P4 phone reliability — DONE 29 Nov (v10.9.14; to check on Ali's phone): the background lease (Engine.tryLeaseBg — ONE background AI
  job at a time: AiNight and MindBg each took the model alone; the screen's own use and the 4-minute release were already counted by
  Engine.inUse) · PayListener: every notification handled on ONE worker thread (Recall, chats, auto-replies, rules, the money queue ran on
  the main thread) · RecallLog pruned: 90 days (as the app says) and at most 20,000 messages · services: BookIngestService not sticky +
  onTimeout (Android 14+ dataSync limit), WakeService not sticky (Android 14+ never lets the mic start from the background; MainActivity
  starts it again) · onRenderProcessGone on every WebView (HeadlessRead, NativeBridge's, QuickBox, AgentBrowser — returning false closed
  the whole app) · the daily health line in the Engine log (ExitWatch.daily: crashes · not responding · out of memory · background ends ·
  the notification reader · battery). Compiled by the APK build; needs Ali's phone to confirm.
- [~] P5 speed — PART 1 (29 Nov, v10.9.14): Agents and WhatsApp groups (in More (early)) load when they open — the first file is 2.22 MB → 1.97 MB; Arabic was already its own file (v10.2). OPEN: per-page stale keys (no re-mount on unrelated writes), the Mind index / mineTerms / brainFacts out of the first render, long lists windowed, attune.jsx split, the look tuned (D5, waits for Ali's OK).
  PART 2 (29 Nov, on the branch): pages that never show Money are not rebuilt when it changes (per-page stamp); Mind's index and the vocabulary suggestions are worked out on first use / only on their tab (Deferred); serviceOf / merchantOf remember per text and the one subscriptions list is kept until a store's fingerprint changes — a heavy phone (4,000 payments, 1,500 reminders, 3,000 notes, CPU 4×): Follow-ups first open 1,068 → ~450–700 ms, Money 387 → ~200–360 ms, Mind −99 ms; the daily health line counts the screen's freezes (D5A). OPEN: Mind's first open reads all notes once (~100 ms at 4×), attune.jsx split (a refactor — not before Ali's phone test).
  PART 3 (2 Dec, v10.9.16): Money refreshed in place (no re-mount, engine frame kept); the engine document decoded with a plain loop (first open at CPU ×6: biggest freeze 455–600 → 184–304 ms). Measured: the hidden Yusr frame is NOT the first-open stutter (blocking it changed nothing) — no Yusr rewrite needed for speed. Then the rest, traced task by task: a payment sent before the engine was ready was lost → one queue (toYusr); the engine document built when its frame starts; the hidden Home not redrawn behind Money; Mind's empty search at once (parseQuery). Cold open ~0.67 s frozen in 4 s, biggest ~0.14 s.
  PART 4 (4 Dec, v10.9.17, Ali: "I want the app much faster in every page"): measured (heavy phone: 3,000 payments, 80 plans, 500 reminders, 1,500 notes; CPU ×6) and fixed in the shared modules: fastfmt.js (date / number formatters built once and kept — the same words, 73,467 compared), entities.mentions (the name index kept per directory + the matching loop skips words no name starts with — the same answers, 49,440 compared), links.tagOf (tags kept per text — 40,000 compared), overpay (amount checked before the full "same payment?" — ~5× faster, the same lists), insightsCached (Home and the brain share answers), braindump / rules patterns built on first use, Home's freshApp no longer parses six stores per draw, People & plans' cards laid out only when scrolled to (content-visibility). Shadows / glass blur measured: no clear cost → Ali's look unchanged (D5A not triggered by measurement). OPEN: Android's background kills at 600–900 MB with the model let go (phone-only; watch the health line).
  PART 6 (5 Dec, v10.9.22, Ali: "do the speed work now"): profiled the heavy-phone start function by function and kept answers in their
  shared modules — entities.newNames / isFirstName per text, insights (each payment's month once; its cache key = only what it reads:
  reminders / dates out, the agents' finds in — an agent's new find shows at once), suggest.findIdeas (weekday / day start once per payment),
  money-calm.moneyOverview (same ledger lists + same day), country.phoneTimeZone (once a minute); "Attune noticed" waits for the first paint.
  Same answers (tests/unit/v10922speed.test.mjs; tests/suggest 10,000 100 %). Heavy phone (CPU ×6) start frozen 3.2–3.4 → 2.5–3.0 s;
  computer 1.0–1.2 s unchanged (already fast). OPEN: the biggest block left is loading the main file + React's first draw (the attune.jsx
  split — a refactor, after Ali's phone test); Mind's first open (~100 ms at 4×).
- [~] P6 — the checklist BUILT (29 Nov, v10.9.14): tests/e2e_v10914pages.py opens the 9 core pages + More (early) at 390 / 760 / 1366 in English and Egyptian Arabic with a filled household — opens, no page error, no sideways scroll, nothing wider than the screen, no undefined / NaN / {p}, right-to-left in Arabic: all pass; the English left on the Arabic pages is the person's own data only. A page in More (early) moves up when it passes the same list. OPEN: Ali's eye on the phone (P7).
  PART 5 (4 Dec later, v10.9.18): overpay amount buckets + prefix index (fingerprint-identical on 400 households), insights tags only for
  payments / debts, reminders scheduled in one batch — heavy phone start 4.1–4.2 → 3.1–3.4 s frozen, biggest freeze 1.1 → 0.6 s; computer
  0.82–0.99 → 0.52–0.72 s. Background: after the model is let go the search model goes too and free memory is handed back (nPurge), the
  log says how much is left. P6 RUN in full: LAUNCH_RECHECK.md (31 pages × 20 languages × 8 widths + new user / dark / glass, every button,
  all 83 generators) — 5 real mistakes fixed, each in its one shared module, with tests.
- [ ] P7 Ali's week of normal use with 0 wrong money entries / answers; the Play closed test (D1).

## Already fixed 28 Nov (v10.9.10)
Pop-up on every open · Guardian adverts + two Claude accounts · agents / Scout ANRs → BgRunJob · model released after 4 min in background · Glass ground layer · BgRunJob id clash with AiNightJob (0x5c0b1) · place reminders (mutable intent) · HeadlessRead (main Handler + resumeTimers) · country "EG" = "eg".

## Audit details (kept for P1–P5)
Money (10 bugs with real inputs), Chat (120 sentences, ~25 wrong), Android (13 issues ranked), speed (measured table) — summarised on the page above.
