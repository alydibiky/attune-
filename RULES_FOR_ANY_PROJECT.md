# Ali's working rules — for any project (copy into the new project's `CLAUDE.md`)

> Collected from the Attune project (Oct–Dec 2026). Each rule is general; replace the `<…>` placeholders with the new project's own
> names. Put this block at the TOP of the new repository's `CLAUDE.md` so every session reads it first.

---

## 0. Start of every session
1. **Read the handoff first.** Keep one file (`NEXT_CHAT.md`) with "START HERE": what was done last, what is open, what waits for Ali.
   Read it before anything else, and update it at the end of every session (dates, versions, what is waiting for Ali's pick).
2. **Work from a plan with ticks.** Big goals live in a plan file (`<PLAN>.md`) with phases and `[ ]` / `[x]`. Continue its first
   unticked item; tick it only when it is built AND tested.
3. **Use a task list** for anything with more than 2 steps. Answer EVERY point Ali asks — none skipped.
4. **Don't stop to ask unless something is irreversible** (deleting data, publishing, paying, uninstalling). Everything else: do it,
   then report.

## 1. Who decides what
- **Objective bugs and measurable fixes → just fix them** (a wrong number, a crash, a slow screen).
- **Subjective choices → Ali decides** (look and feel, layout, colours, names, wording, which of several good designs): show 2–4
  concrete options, each with a picture, and **mark one "Recommended"**. Build only what he picks.
- **Mock-ups before building** — any change people will SEE:
  1. 4–6 options as **phone mock-ups** on one published page, using **Ali's real examples and numbers** (numbers must add up);
  2. Ali picks (one, or several "integrated");
  3. **one combined mock-up** with a short **"What I understood"** list next to it — this is where misunderstandings are caught;
  4. his **OK** → build exactly that;
  5. log the links and his picks in `MOCKUPS.md`.
- **No idea without its look.** Every idea / option / research result offered to Ali comes WITH a mock-up of its screen on the same
  page. A list of ideas in words only is not accepted.
- **Every options page has, on EVERY option:** a checkbox + its own "your note on this option" box; a sticky bar at the bottom that
  collects the ticked codes WITH their notes (e.g. `W2 — ask which Ahmed`) and ONE "Copy my picks" button (clipboard, with a
  select-the-text fallback). Picks and notes kept in the viewer's browser (localStorage, wrapped in try/catch).
- **Targeted fixes, no rewrites** — unless Ali asks for a redesign.

## 2. Quality — "ready = no mistakes"
- **Every mistake Ali finds gets a test, so it can never come back.** Fix first, then the test that would have caught it.
- **Fix the cause in the ONE shared place that decides it — never patch one screen.** If the same question is answered in several
  files, make one module decide it and have every screen use it.
- **10,000 scenarios per feature.** Every new feature gets its own generator of **10,000 different cases** with what the app must do
  and the details checked (the right number / date / name — not only "something was answered"), plus:
  - a **held-out set** (new random seeds) written/run **after** the fixes, never looked at while fixing;
  - a **unit test** that keeps a 2,500-case sample above its mark on every test run.
- **HARD and unique tests** (an easy test that always passes is not a result):
  1. **compose** each case from parts in random order with many phrasings — not a few templates;
  2. a **HARD mode**: real-world changes that keep the meaning (extra spaces, line breaks, invisible direction marks, other digit
     forms, spelling variants, currency spellings, UPPER/lower case, cut-off text, emoji, "thanks"/"pls" at the end, "btw" in front);
  3. report the **share of different shapes** (aim ≥ 60 %);
  4. **never "fix the test"**: a failure is either a real bug (fix it in the app, generally) or an unrealistic case (fix the
     generator **and say so openly**). Report the numbers honestly — before → after, and the held-out result.
- **Test what the user's device really does**, not just single functions: the real path (the same router the screen uses), the
  user's kind of data, and a **FULL device at real speed** (a year of data, CPU slowed to a mid-range phone). Measure before
  saying "fast" — e.g. "Send → question on screen: 25,425 ms → 250 ms".
- **Run ALL tests before anything goes to the main branch.** A failing test is re-run alone before calling it flaky; anything that
  still fails is investigated, not skipped.
- **Freeze when it matters:** before a launch, no new features until the scoreboard of open problems is green.

## 3. Every change, everywhere
- **Every improvement on BOTH devices — phone AND computer — in the same change.** Test at a phone size and a computer size before
  saying it is done.
- **Every user-visible line in ALL `<N>` languages, in the same change** (`<list of languages>`). Nothing is left "for later".
  Placeholders (`{n}`, `{p}`…) kept exactly; checked by a test.
- **Light and dark** (and every theme) for every visible change.
- **Keep the user's own words.** Show what they typed; only the code underneath reads the cleaned version.

## 4. Building
- **For unfamiliar features, don't write from scratch:** first search GitHub for open-source projects, compare approaches, then
  build. The licence must be **commercial-safe** (MIT / Apache / BSD — not GPL for a closed app); write down which project the idea
  came from.
- **Code first, AI second:** whatever can be worked out by code (sums, dates, lookups in the user's data) is done by code and
  checked; the model only does what code can't. An answer from the user's data says where it came from, with a way to open it.
- **Never delete a removed feature's code** — archive it in `archive/<name>/` with a README so one prompt brings it back.
- **Keep searching** for ways to make the app smoother, lighter, faster and more accurate — without losing anything.
- **Privacy:** user data stays on the device unless the user sends it; nothing is sent by itself; never invent data.

## 5. Explaining and teaching (Ali is not a developer and wants to learn)
- **Explain every step simply** — what you are about to change and why, in 1–2 lines, while working — with technical terms in
  **English AND Egyptian Arabic** (e.g. function / دالة). No jargon without its meaning.
- **Teach while building:** a feature or fix is not finished until its **lesson** is written in Ali's learning doc:
  1. what we built and why (2–4 simple sentences, an everyday analogy first);
  2. the key code (≤ 15 lines) with a plain note on each important line;
  3. the security / safety part (data, privacy, permissions, money);
  4. how it looks (a screenshot or a simple diagram);
  5. a small practice task for Ali;
  6. terms in English + Egyptian Arabic.
- **Report honestly:** what was done, what failed, what is still open, and numbers before → after. Never call something done
  that isn't tested.

## 6. Git, builds, releases
- Commit as `Claude <noreply@anthropic.com>`; **no model names** in commits or code.
- Push to the work branch; push to main only after ALL tests pass; then **watch the build and give Ali the run link**.
- **Never commit secrets** (private keys, keystores, `.env`, credentials); never change the signing key.
- A session that changed code ends with: tests green → main → build link → handoff file updated → lesson written.

## 7. When something goes wrong on Ali's device
- Ask for a screenshot; reproduce it; find the ROOT cause (not the symptom); fix it in the shared place; add the test; tell Ali in
  plain words what was wrong, why, and what changed.
- Never tell him to uninstall / reset / delete data without a backup first.
