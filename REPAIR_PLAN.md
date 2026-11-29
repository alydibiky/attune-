# Attune repair plan (Ali, 28 Nov 2026: "I want a complete plan in everything in the app to make it better overall")
Page with the evidence, the scoreboard and Ali's decisions D1–D6: https://claude.ai/artifact/BkAo2My6XLuggJonNLnfeN

## Ali's decisions (28 Nov): D1A D2A D3A D4A D5A D6A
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
- [ ] P1 (rest): services.js (one list), accounts.js, moneyread.js (one record per message for the remaining readers: notifmind amountIn, gmail isPaymentEmail, firstmin SMS part), the old copies deleted.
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
- [ ] P2 (rest) one router for Chat / Home / voice (priority table), one "my data" parser, ("nothing about X" answers — D3 BUILT v10.9.13: lifeask.askedThing + nothingAbout, askwords.frontOf, tests/nothing/gen.mjs 10,000 HARD 100 %), one vocabulary per language, model picks kept only after confirmation; balance / next salary / cancel a reminder / "with Omar".
- [ ] P3 one fact one place: debts / repeats read by every page (subscriptions — D6 BUILT v10.9.13: subslist.js, read by the Guardian, Follow-ups / week, Chat; tests/subslist/gen.mjs 10,000 HARD 100 %); "paid me back" lowers the debt; "half"; "on Tuesday" = once.
- [ ] P4 phone reliability: Engine lease (one owner, background AI only charging + idle, one job at a time); PayListener off the main thread; RecallLog pruned; FGS rules (START_NOT_STICKY, onTimeout); onRenderProcessGone everywhere; a daily on-phone health line.
- [ ] P5 speed: per-page stale keys (no re-mount on unrelated writes), Mind index / mineTerms / brainFacts out of the first render and split, long lists windowed, attune.jsx split, Arabic file only in Arabic, look tuned (D5).
- [ ] P6 finish every page in the launch scope (D2 BUILT v10.9.13: the menu = the 9 core pages + More (early)) with one checklist at 390 / foldable / 1366, EN + Egyptian.
- [ ] P7 Ali's week of normal use with 0 wrong money entries / answers; the Play closed test (D1).

## Already fixed 28 Nov (v10.9.10)
Pop-up on every open · Guardian adverts + two Claude accounts · agents / Scout ANRs → BgRunJob · model released after 4 min in background · Glass ground layer · BgRunJob id clash with AiNightJob (0x5c0b1) · place reminders (mutable intent) · HeadlessRead (main Handler + resumeTimers) · country "EG" = "eg".

## Audit details (kept for P1–P5)
Money (10 bugs with real inputs), Chat (120 sentences, ~25 wrong), Android (13 issues ranked), speed (measured table) — summarised on the page above.
