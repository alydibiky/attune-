# Launch recheck — 4 Dec 2026 (v10.9.18)

Ali: "I want no mistakes … in the next days I want to launch the app … a very very thorough recheck".

## What was checked
1. **Every page × every width × every language** — `tests/launch_recheck.py` (PART=sweep): 31 pages; English and Egyptian Arabic at
   320 / 360 / 390 / 412 / 760 (foldable) / 1024 / 1366 / 1920 px, the other 18 languages at 360 (phone) and 1366 (computer), a brand-new
   user (empty app) in English and Arabic, dark mode and the Glass look. Per page: a problem box, sideways scroll, anything wider than the
   screen, a blank page, raw code words ("undefined", "NaN", "[object Object]"), English left in a translated page.
2. **Every button** — PART=crawl: each visible button on each page pressed at a phone and a computer width; a problem box, a blank screen or
   a console error after the press is a finding.
3. **All 83 generators of 10,000 HARD cases** (every feature's own test), then a held-out seed for every one a fix touched.
4. **All tests** — `bash tests/run_all.sh` (unit + browser + screen audit).
5. **Zakah** against trusted sources — `ZAKAH_CHECK.md`.
6. **Android side** (code review): notifications, alarms, background work, the WebView (loads only the app's own files, no eval /
   innerHTML), memory when Attune rests.

## Found and fixed (each in the ONE shared module that decides it, each with a test)
| # | What | Where it showed | Fix | Test |
|---|---|---|---|---|
| 1 | People & plans cards ran 17 px off a 320 px phone | sweep, en + ar 320 | `life-ui.jsx` grid `minmax(min(100%, 320px), 1fr)` | tests/unit/v10918grids |
| 2 | Money Guardian "Check on the 1st of every month" ran off a 360 px phone in Russian | sweep, ru 360 | new shared `chipWrap` in `ui-kit.jsx` (a chip holding a sentence wraps); the Ask examples use it too | v10918fast |
| 3 | A real receipt with an upsell line ("Invoice · Total: EGP 99 · Discover new offers") was taken for an advert — the subscription was missing from the list (38 of 10,000 people) | tests/subs/gen.mjs 99.62 % | `adverts.js`: an invoice with its total that asks for nothing is proof of payment (unpaid / due / failed invoices still are not) | subs 100 %, v10918fast |
| 4 | A subscription screenshot with your own next payment date in French / German / Spanish / Arabic, or a VAT receipt, plus "Save 44%" → Attune asked instead of saving | tests/scan/gen.mjs 99.67 % | `subread.js`: a renewal word with a real date, or subtotal + VAT + total, proves it is yours in any language (plans pages / price news still ask) | scan 99.95 %, held-out 99.99 %, v10918fast |
| 5 | Three zakah source links could not be confirmed | ZAKAH_CHECK | replaced by confirmed pages | — |

## Checked, not a mistake (said honestly)
- **News at 760 px "blank"** — the page with no topics yet shows only its "Follow a topic" button; the checker counted text only. Checker
  fixed (a page with its own action button is not blank).
- **Passport / ID numbers (tests/mrz 97.04 %)** — the 296 not passed are 276 photos where Attune says "check this" (safe) and 20 where TWO
  characters of the number were misread and cancel out in the check digit (1 chance in 10; on ID cards the whole-line check uses the same
  weights, so it cannot catch it either). No code can tell these from a right reading; the person sees the number to confirm.
- **Notifications in Indonesian / Spanish / German / Portuguese / Arabic 98.1 %** (tests/notifmind) — that is code alone; when code is not
  sure it hands the message to the model, and when it IS sure it is right 100.00 % of the time. By design.
- **Sentences (tests/scenarios 99.6 %)** — unchanged from the last measured level; the 0.4 % are hard composed sentences.
- **Screenshot reader, 5 of 10,000** — a screen with only the card's last digits and "Save 14%", no date: Attune asks. Safe.

## Numbers
(filled in below when every run has finished)
