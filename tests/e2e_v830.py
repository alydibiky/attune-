"""v8.2/8.3 — Ali's three picks (26 Oct 2026): 1A Follow-ups = one list by day (People & plans, reminders, dates, Guardian) with chips,
an Add box and a tick for payments; 2A the hotel agent shows its plan and the best 3 offers; 3A the Library — several books, one
question, passages from each book, citations that open the book's own words, follow-ups.
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v830.py     (SHOTS=dir for screenshots)
"""
import json, os, re
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
env = Env(); errors = []
SHOTS = os.environ.get("SHOTS")
def shot(page, name):
    if SHOTS: page.screenshot(path=os.path.join(SHOTS, name + ".png"), full_page=True)
def go(page, mode, sel):
    page.evaluate("m => window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:m}}))", mode); page.wait_for_selector(sel, timeout=8000); page.wait_for_timeout(300)
AGENT = """(() => { const N = window.AttuneNative; N.agentWatchPlan = () => 'ok'; N.agentWatchTake = () => '{}'; N.appsList = () => '[]';
  let k = 0;
  window.__win = null; window.open = (u) => { window.__win = u; return null; };
  N.agentOpen = (id, arg) => { const a = JSON.parse(arg);
    // v10.2 L1: check mode (resolve) = Attune's browser reads ONE offer's own page and closes — like AgentBrowser.kt, it answers with
    // what the page says (a hotel page here), never a list of offers; a results page it can't read → no product
    if (a.resolve) { window.__checks = (window.__checks || []).concat([a]);
      const m = /booking\\.com\\/hotel\\/sa\\/([a-z-]+)\\.html/.exec(a.url || ''), names = { 'pullman-zamzam-makkah': ['Pullman ZamZam Makkah', 47200], 'fairmont-makkah': ['Fairmont Makkah Clock Royal Tower', 52300], 'hilton-suites-makkah': ['Hilton Suites Makkah', 43900], 'al-safwah-royale-orchid': ['Al Safwah Royale Orchid', 44600] };
      const hit = m && names[m[1]];
      setTimeout(() => window.__attuneNative.resolve(id, JSON.stringify(hit ? { reason: 'done', landed: a.url, product: { name: hit[0], price: hit[1], currency: 'EGP', canonical: a.url.split('?')[0] } } : { reason: 'done', landed: a.url })), 20); return; }
    window.__opens = (window.__opens || []).concat([a]); const i = k++;
    const top = [{ price: 41800 + i * 900, currency: 'EGP', name: 'Swissotel Makkah', text: 'Swissotel Makkah 150 m from Masjid al-Haram 9.1', photo: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' },
                 { price: 47200, currency: 'EGP', name: 'Pullman ZamZam Makkah', href: 'https://www.booking.com/hotel/sa/pullman-zamzam-makkah.html', text: 'Pullman ZamZam Makkah 200 m' },
                 { price: 52300, currency: 'EGP', name: 'Fairmont Makkah Clock Royal Tower', href: 'https://www.booking.com/hotel/sa/fairmont-makkah.html', text: 'Fairmont Makkah Clock Royal Tower 100 m 9.0' },
                 { price: 43900 + i * 300, currency: 'EGP', name: 'Hilton Suites Makkah', href: 'https://www.booking.com/hotel/sa/hilton-suites-makkah.html', text: 'Hilton Suites Makkah 300 m' },
                 { price: 44600 - i * 10, currency: 'EGP', name: 'Al Safwah Royale Orchid', href: 'https://www.booking.com/hotel/sa/al-safwah-royale-orchid.html', text: 'Al Safwah Royale Orchid 450 m' }];
    // v8.7: one window reads every start day in turn (rounds) — each offer says which days it was for
    const rs = a.rounds && a.rounds.length ? a.rounds : null;
    const all = rs ? rs.flatMap((r, j) => top.map((o) => ({ ...o, price: o.price + j * 900, checkin: r.checkin, checkout: r.checkout, url: r.url }))) : top;
    setTimeout(() => window.__attuneNative.resolve(id, JSON.stringify({ reason: 'done', offers: 14 * (rs ? rs.length : 1), price: all[0].price, checkin: rs ? rs[0].checkin : undefined, checkout: rs ? rs[0].checkout : undefined, currency: 'EGP', top: all })), 20); };
})();"""
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx, page = new_page(br, env, errors, legacy_nav=False)
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(env.url); page.wait_for_timeout(1500)
    page.locator("header button:has-text('AI not downloaded')").click()
    page.locator("text=Recommended for this device").locator("xpath=..").get_by_role("button", name="Install").first.click()
    page.wait_for_selector("text=Running now", timeout=10000)
    page.evaluate("window.__attuneBack()"); page.wait_for_timeout(250)
    page.evaluate(AGENT)

    # ---- 1A Follow-ups: one list by day ----
    page.evaluate("""() => { localStorage.setItem('attune:life:v1', JSON.stringify({ items: [] })); }""")
    go(page, "life", "[data-testid=part-back]")
    page.click("[data-testid=part-back]"); page.wait_for_selector("[data-testid=timeline-page]")
    page.wait_for_selector("[data-testid=fu-pages]")   # v9.8 FU1: the parts' pages are a "Manage" row under the feed
    check(all(page.locator("[data-testid=fu-open-%s]" % x).count() == 1 for x in ["life", "reminders", "radar", "xray", "guardian"]), "Follow-ups (v8.5): its one list opens People & plans · Reminders · Dates · Chat X-Ray · Guardian")
    page.fill("[data-testid=fu-add]", "sheikh owes me 22,000 to be paid in installments monthly for 9 months"); page.click("[data-testid=fu-add-go]"); page.wait_for_timeout(500)
    check("Sheikh" in page.locator("[data-testid=fu-coming]").inner_text() and "Sheikh" in page.locator("[data-testid=fu-result]").last.inner_text(), "one sentence in the box → Sheikh's plan is saved (said in the thread) and in Coming")
    check("2,444" in page.locator("[data-testid=timeline-page]").inner_text(), "each payment is 2,444.44 (22,000 over 9 months)")
    # v9.8 FU1: no kind chips (one feed); a payment that is not due yet has no box on Follow-ups (money by a tap: today and the 7
    # days before) — paying early is done in People & plans' schedule
    check(page.locator("[data-testid=fu-chips]").count() == 0 and page.locator("[data-testid=fu-thread]").count() == 1 and page.locator("[data-testid=fu-q][data-act=pay]").count() == 0, "FU6: the questions thread; a payment not due yet isn't asked")
    n0 = 1
    page.click("[data-testid=fu-open-life]"); page.wait_for_selector("[data-testid=life-item]")
    page.click("[data-testid=life-open]"); page.wait_for_timeout(150)
    page.locator("[data-testid=life-row]").first.click(); page.wait_for_selector("[data-testid=life-paybox]")
    check(page.locator("[data-testid=life-pay-amount]").input_value().startswith("2444"), "a tick asks how much Sheikh paid, filled with what was due")
    page.fill("[data-testid=life-pay-amount]", "5000"); page.click("[data-testid=life-pay-go]"); page.wait_for_timeout(300)
    it0 = page.evaluate("JSON.parse(localStorage.getItem('attune:life:v1')).items[0]")
    check(n0 >= 1 and it0["paid"] == [0] and it0.get("got", {}).get("0") == 5000, "paid 5,000 instead of 2,444.44 is kept (%s, %s)" % (it0["paid"], it0.get("got")))
    # People & plans: the entry opens into its schedule, the rest spread again (17,000 over 8 = 2,125)
    # paying records it in Money (the add sheet opens filled) — back to People & plans to see the schedule
    if page.locator("[data-testid=money-add-close]").count(): page.click("[data-testid=money-add-close]")
    go(page, "timeline", "[data-testid=fu-pages]")
    page.click("[data-testid=fu-open-life]"); page.wait_for_selector("[data-testid=life-item]")
    page.click("[data-testid=life-open]"); page.wait_for_timeout(150)
    rows = page.locator("[data-testid=life-row]")
    check(rows.count() == 9 and "5,000" in rows.nth(0).inner_text() and "2,125" in rows.nth(1).inner_text() and "17,000" in page.locator("[data-testid=life-item]").inner_text(), "the schedule: payment 1 = 5,000 paid, the 8 left are 2,125 each, 17,000 left")
    check(page.locator("[data-testid=life-moved]").count() == 1, "it says the rest was spread again")
    shot(page, "v830-schedule")
    shot(page, "v830-followups")

    # ---- 2A the hotel agent: its plan, then the best 3 ----
    go(page, "agents", "[data-testid=agents-page]")
    page.fill("[data-testid=agents-input]", "hotel near masjid el haram under 45k for 4 nights from 10 december to january 29, 4 or 5 stars"); page.click("[data-testid=agents-go]"); page.wait_for_timeout(200); (page.locator("[data-testid=agent-plan-start]").count() and page.click("[data-testid=agent-plan-start]"))  # v9.9.13 AH1: the plan first, then Start; page.wait_for_timeout(300)
    card = page.locator("[data-testid=agent-watch]")
    clean = lambda t: t.replace("\u2066", "").replace("\u2069", "")
    check(card.count() == 1 and "4 nights between 2026-12-10 and 2027-01-29" in clean(card.inner_text()) and "only 4–5★, within 1 km" in clean(card.inner_text()), "the card says 4 nights between 10 Dec and 29 Jan, only 4–5★ within 1 km: " + card.inner_text()[:160].replace("\n", " · "))
    check("6 start days checked" in clean(page.locator("[data-testid=agent-plan]").inner_text()), "its plan, step by step")
    page.click("[data-testid=agent-check]"); page.wait_for_selector("[data-testid=agent-best3]", timeout=8000)
    page.wait_for_function("(window.__checks || []).length >= 3", timeout=8000); page.wait_for_timeout(200)
    opens = page.evaluate("window.__opens")
    rounds = (opens[0].get("rounds") or []) if len(opens) == 1 else []
    check(len(opens) == 1 and len(rounds) == 6 and all("nflt=class%3D4%3Bclass%3D5" in r["url"] for r in rounds) and all(r.get("checkin") for r in rounds), "Check now reads each of the 6 start days with the stars filter, in one window (no flicker)")
    # v10.2 L1 (Ali's "OK-L1"): after the round, the best 3 are checked one by one on their own page (check mode, each closes itself)
    chk = page.evaluate("window.__checks") or []
    check(len(chk) == 3 and all(c.get("resolve") and c.get("autoClose") for c in chk), "L1: after the round the best 3 offers are each checked on their own page (%d checks)" % len(chk))
    vs = page.evaluate("JSON.parse(localStorage.getItem('attune:agents:v1')).agents[0].best3.map(o => [o.name, !!o.verified, !!o.unverified])")
    check(all(v[1] or v[2] for v in vs[:3]) and [v[0] for v in vs if v[1]] == ["Hilton Suites Makkah", "Al Safwah Royale Orchid"] and not any(v[1] for v in vs if v[0] == "Swissotel Makkah"), "…a hotel page that IS the offer is kept as checked; Swissotel (no page of its own) is not: %s" % vs)
    best = page.locator("[data-testid=agent-best]")
    check(best.count() == 1 and "Swissotel" in best.nth(0).inner_text() and "41,800" in best.nth(0).inner_text() and page.locator("[data-testid=agent-more]").count() == 4, "v9.1 option 4: the cheapest big, the other 4 hotels as cards (one per hotel, with its days): " + best.nth(0).inner_text()[:100].replace("\n", " · "))
    check("offers compared" in page.locator("[data-testid=agent-plan]").inner_text(), "the plan says how many offers were compared")
    # v8.7 (Ali picked "A and B in a smart way"): the winner with why, the others with what they trade, a table on a tap
    check("Cheapest" in page.inner_text("[data-testid=agent-why]") and "150 m" in best.nth(0).inner_text(), "the winner says why it wins (Cheapest) and how far it is")
    check(page.locator("[data-testid=agent-trade]").count() == 4 and "+" in page.locator("[data-testid=agent-trade]").first.inner_text(), "each other one says what it costs more: " + page.locator("[data-testid=agent-trade]").first.inner_text())
    page.click("[data-testid=agent-compare]"); page.wait_for_timeout(150)
    tb = page.locator("[data-testid=agent-compare-table]")
    check(tb.count() == 1 and "Swissotel" in tb.inner_text() and "Walk" in tb.inner_text() and "Rating" in tb.inner_text(), "Compare side by side: total, a night, days, walk, rating")
    page.click("[data-testid=agent-compare]"); page.wait_for_timeout(150)
    # v9.1 (Ali picked B, 3 Nov: "display the best offer without opening Booking … let me press Next"): podium + list + one offer big
    check("Hilton" in page.locator("[data-testid=agent-more]").nth(0).inner_text() and "Pullman" in page.locator("[data-testid=agent-more]").nth(2).inner_text(), "Next best: the 2nd, 3rd, 4th… in order, scrolling sideways")
    check("🥇" not in page.inner_text("[data-testid=agent-podium]"), "no medals / emojis (Ali: it looked like a cartoon)")
    check(best.nth(0).locator("img").count() == 1 and best.nth(0).locator("img").get_attribute("src").startswith("data:image/png"), "the winner shows its hotel photo (kept on the phone, as data)")
    check("data:image" not in page.evaluate("localStorage.getItem('attune:agents:v1')") and "data:image" in (page.evaluate("localStorage.getItem('attune:agent-photos:v1')") or ""), "the photos are kept apart from the agent (and never synced: SYNC_SKIP)")
    n_open = len(page.evaluate("window.__opens"))
    best.nth(0).locator("[data-testid=agent-podium-open]").click(); page.wait_for_selector("[data-testid=agent-sheet]", timeout=3000)
    check("Swissotel" in page.inner_text("[data-testid=agent-sheet-name]") and "1 of 5" in clean(page.inner_text("[data-testid=agent-sheet]")), "a tap opens the offer big: Offer 1 of 5")
    check(len(page.evaluate("window.__opens")) == n_open, "…without opening Booking")
    page.click("[data-testid=agent-sheet-next]"); page.wait_for_timeout(100)
    check("Hilton" in page.inner_text("[data-testid=agent-sheet-name]") and "2 of 5" in clean(page.inner_text("[data-testid=agent-sheet]")), "Next shows the 2nd best, only when pressed")
    page.click("[data-testid=agent-sheet-next]"); page.click("[data-testid=agent-sheet-next]"); page.wait_for_timeout(100)
    check("Pullman" in page.inner_text("[data-testid=agent-sheet-name]"), "…and on to the list's offers")
    page.click("[data-testid=agent-sheet-prev]"); page.wait_for_timeout(100)
    check("3 of 5" in clean(page.inner_text("[data-testid=agent-sheet]")), "Previous goes back")
    n_chk = len(page.evaluate("window.__checks"))
    page.click("[data-testid=agent-sheet-book]"); page.wait_for_timeout(300)
    w = page.evaluate("window.__win") or ""
    check(len(page.evaluate("window.__opens")) == n_open and len(page.evaluate("window.__checks")) == n_chk and "/hotel/sa/al-safwah-royale-orchid.html" in w and "checkin=" in w,
          "Book this offer opens only that one: its CHECKED page with the dates, straight away (no new search, no second check): " + w[:110])
    # v9.5 (Ali: "if you can't do it in the app make it browser like the old"): the exact listing opens in the phone's own browser
    page.evaluate("() => { window.AttuneNative.openInBrowser = (u) => { window.__browser = u; return true; }; }")
    page.click("[data-testid=agent-sheet-book]"); page.wait_for_timeout(200)
    bw = page.evaluate("window.__browser") or ""
    check("/hotel/sa/al-safwah-royale-orchid.html" in bw and len(page.evaluate("window.__opens")) == n_open, "Book opens the checked listing in the phone's own browser (not Attune's browser): " + bw[:110])
    page.evaluate("() => { window.AttuneNative.openInBrowser = () => false; }")
    # …on any site: Android itself says which installed app owns the link (openInApp) — no list of apps
    page.evaluate("() => { const N = window.AttuneNative; window.__inapp = null; N.openInApp = (u) => { window.__inapp = u; return JSON.stringify({ ok: true, how: 'app' }); }; }")
    page.click("[data-testid=agent-sheet-book]"); page.wait_for_timeout(200)
    check(bool(page.evaluate("window.__inapp")) and len(page.evaluate("window.__opens")) == n_open, "any site: no browser answers → Android opens the offer in the app that owns the link (e.g. Booking)")
    check("/hotel/sa/al-safwah-royale-orchid.html" in (page.evaluate("window.__inapp") or ""), "v9.8: …and it is the hotel's OWN page, never the search")
    # v9.8 (Ali: "the agents still don't open the specific listing — fix it for good"): an offer with NO page of its own (Swissotel here)
    # never opens the search: Attune's browser opens the results and finds THAT hotel by name (goto)
    page.click("[data-testid=agent-sheet-prev]"); page.click("[data-testid=agent-sheet-prev]"); page.wait_for_timeout(100)
    n1 = len(page.evaluate("window.__opens")); page.click("[data-testid=agent-sheet-book]"); page.wait_for_timeout(200)
    last = (page.evaluate("window.__opens") or [{}])[-1]
    check(len(page.evaluate("window.__opens")) == n1 + 1 and (last.get("goto") or {}).get("name") == "Swissotel Makkah", "v9.8: no own page → Attune finds Swissotel on the results and opens it: %s" % last.get("goto"))
    page.click("[data-testid=agent-sheet-next]"); page.click("[data-testid=agent-sheet-next]"); page.wait_for_timeout(100)
    # …and when no app owns the link, Attune's own browser opens it (never Chrome or the store) — Book and "Open Booking.com" alike
    page.click("[data-testid=agent-sheet-close]"); page.wait_for_timeout(100)
    page.evaluate("() => { window.AttuneNative.openInApp = (u) => JSON.stringify({ ok: false, how: 'none' }); window.AttuneNative.openAnyApp = () => { window.__outside = 1; return JSON.stringify({ ok: true, how: 'link' }); }; }")
    n0 = len(page.evaluate("window.__opens"))
    # v10.2 L1: "Open the best offer" opens that offer's page in Attune first; "Open this listing" goes on from there
    page.click("[data-testid=agent-open]"); page.wait_for_selector("[data-testid=offer-page]", timeout=3000)
    check("Swissotel" in page.inner_text("[data-testid=offer-name]") and page.locator("[data-testid=offer-unverified]").count() == 1, "L1: the best offer's own page in Attune, saying its page isn't confirmed yet")
    page.click("[data-testid=offer-open]"); page.wait_for_timeout(400)
    last = (page.evaluate("window.__opens") or [{}])[-1]
    check(len(page.evaluate("window.__opens")) == n0 + 1 and not page.evaluate("window.__outside") and (last.get("goto") or {}).get("name") == "Swissotel Makkah", "no own page and no app → 'Open this listing' opens Attune's own browser, which finds Swissotel on the results (never a search page left to you)")
    page.click("[data-testid=offer-back]"); page.wait_for_timeout(200)
    best.nth(0).locator("[data-testid=agent-podium-open]").click(); page.wait_for_selector("[data-testid=agent-sheet]", timeout=3000)
    page.evaluate("() => { delete window.AttuneNative.openInApp; }")
    shot(page, "v910-sheet")
    page.click("[data-testid=agent-sheet-close]"); page.wait_for_timeout(100)
    shot(page, "v910-podium")
    best.nth(0).locator("[data-testid=agent-podium-open]").click(); page.wait_for_selector("[data-testid=agent-sheet]", timeout=3000)
    page.click("[data-testid=agent-sheet-skip]"); page.wait_for_timeout(200)
    check(page.locator("[data-testid=agent-more]").count() == 3 and "Hilton" in best.nth(0).inner_text() and "Swissotel" not in page.locator("[data-testid=agent-best3]").inner_text(), "Not this one takes it off (the next one moves up to the top)")
    shot(page, "v830-agent")

    # ---- 3A the Library ----
    go(page, "booklib", "[data-testid=booklib-page]")
    check("stays" in page.locator("[data-testid=booklib-private]").inner_text() or "never leave" in page.locator("[data-testid=booklib-private]").inner_text(), "it says the books stay on the phone")
    filler = "\n\n".join("The caliphate collected taxes and built roads in the provinces, part %d." % i for i in range(30))
    b1 = filler + "\n\nIn 1260 the Mamluks under Qutuz and Baybars defeated the Mongols at Ain Jalut in Palestine. The Mongol army was about 10,000 men.\n\n" + filler
    b2 = "At Ain Jalut in 1260 the Mamluk sultan Qutuz stopped the Mongol advance; the Mongol force numbered some 20,000.\n\n" + filler
    page.set_input_files("[data-testid=booklib-file]", files=[{"name": "hourani.txt", "mimeType": "text/plain", "buffer": b1.encode()}, {"name": "lapidus.txt", "mimeType": "text/plain", "buffer": b2.encode()}])
    page.wait_for_function("document.querySelectorAll('[data-testid=booklib-book]').length === 2", timeout=10000)
    check(page.locator("[data-testid=booklib-book]").count() == 2, "two books on the shelf, added at once")
    page.evaluate("(a) => { const M = window.__mock; M.bodies = []; M.fakeQueue = a; }", ["The Mamluks beat the Mongols at Ain Jalut in 1260 [hourani, p. 2] [lapidus, p. 1].\n\n### Where the books disagree\nhourani: about 10,000 Mongols [hourani, p. 2]; lapidus: about 20,000 [lapidus, p. 1]."])
    page.fill("[data-testid=booklib-input]", "What happened at the Battle of Ain Jalut?"); page.click("[data-testid=booklib-send]")
    page.wait_for_selector("[data-testid=booklib-a]", timeout=20000)
    sent = page.evaluate("window.__mock.bodies.filter((b) => b.max_tokens > 2).map((b) => b.messages[b.messages.length - 1].content).join('\\n')")
    pg = re.findall(r"\[(hourani|lapidus), p\. (\d+)\]\n[^\[]*Ain Jalut", sent)
    check({x[0] for x in pg} == {"hourani", "lapidus"}, "the model reads the Ain Jalut page of BOTH books, each labelled [Book, p. N]: %s" % pg)
    check(page.locator("[data-testid=booklib-differ]").count() == 1, "'Where the books disagree' has its own box")
    page.locator("[data-testid=booklib-cite]").nth(1).click(); page.wait_for_timeout(150)
    check("20,000" in page.locator("[data-testid=booklib-quote]").inner_text(), "a citation opens the book's own words")
    page.evaluate("(a) => { const M = window.__mock; M.bodies = []; M.fakeQueue = a; }", ["Because Qutuz attacked first [lapidus, p. 1]."])
    page.fill("[data-testid=booklib-input]", "and why did they lose?"); page.click("[data-testid=booklib-send]")
    page.wait_for_function("document.querySelectorAll('[data-testid=booklib-a]').length === 2", timeout=20000)
    sent2 = page.evaluate("window.__mock.bodies.filter((b) => b.max_tokens > 2).map((b) => JSON.stringify(b.messages)).join('\\n')")
    check("Ain Jalut" in sent2 and "lapidus" in sent2, "a follow-up keeps the topic (the earlier question and the books' passages go with it)")
    # Read deeper: more pages per book in rounds (notes with citations), then one compared answer
    page.click("[data-testid=booklib-deep]")
    page.evaluate("(a) => { const M = window.__mock; M.bodies = []; M.fakeQueue = a; }", ["- 10,000 Mongols [hourani, p. 2]", "- 20,000 Mongols [lapidus, p. 1]", "The books give 10,000 and 20,000 [hourani, p. 2] [lapidus, p. 1]."])
    page.fill("[data-testid=booklib-input]", "How big was the Mongol army at Ain Jalut?"); page.click("[data-testid=booklib-send]")
    page.wait_for_function("document.querySelectorAll('[data-testid=booklib-a]').length === 3", timeout=30000)
    calls = page.evaluate("window.__mock.bodies.filter((b) => b.max_tokens > 2).map((b) => b.messages[0].content.slice(0, 40))")
    check(len(calls) >= 2 and any("take notes" in c for c in calls), "Read deeper reads in rounds (notes), then answers: %d calls" % len(calls))
    shot(page, "v830-library")
    check(not real_errors(errors), "no page errors: %s" % real_errors(errors)[:3])
    ctx.close(); br.close()
env.close()
finish()
