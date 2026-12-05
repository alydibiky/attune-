"""v10.9.13 REPAIR D6A (Ali OK'd 28 Nov): ONE subscriptions list, in Money Guardian, at a phone (390) and a computer (1366):
  1. "All subscriptions (4) · 1,040 EGP + $40 a month" — Netflix (You told me + Money: one line), Claude work@ and home@ (Gmail receipt), Gym
  2. each line says where it came from; tapping one shows Where from · Paid in Money · Open in People & plans · I cancelled it
  3. "I cancelled it" → the line is gone, the total drops, People & plans' card is ended, Follow-ups no longer lists it
  4. Arabic: the source words are Arabic
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v10913subs.py
"""
import json, datetime
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
env = Env(); errors = []
NOW = datetime.datetime(2026, 11, 28, 12, 0, 0)
LEDGER = {"currency": "EGP", "accounts": [{"id": "a1", "name": "Cash", "currency": "EGP"}], "recurring": [], "customCats": [],
          "txns": [{"id": "t9", "type": "expense", "amount": 240, "cat": "bills", "note": "NETFLIX.COM", "date": "2026-11-10", "account": "a1"},
                   {"id": "t8", "type": "expense", "amount": 240, "cat": "bills", "note": "NETFLIX.COM", "date": "2026-10-10", "account": "a1"},
                   {"id": "g", "type": "expense", "amount": 800, "cat": "subscriptions", "note": "Gym", "date": "2026-11-02", "account": "a1"}]}
LIFE = {"v": 1, "items": [{"id": "l3", "kind": "subscription", "title": "Netflix", "amount": 240, "currency": "EGP", "every": "month", "start": "2026-01-10", "dir": "out"}]}
at = lambda h, m: int(datetime.datetime(2026, 11, 13, h, m).timestamp() * 1000)
OP = {"emails": [{"id": "e1", "kind": "email", "from": "Anthropic <billing@anthropic.com>", "to": "work@x.com", "title": "Your receipt from Anthropic", "text": "Claude Pro — Charged $20.00", "at": at(9, 0)},
                 {"id": "e2", "kind": "email", "from": "Anthropic <billing@anthropic.com>", "to": "home@y.com", "title": "Your receipt from Anthropic", "text": "Claude Pro — Charged $20.00", "at": at(9, 5)}], "snaps": {}, "done": []}
INIT = ("try{localStorage.setItem('attune:start','home');localStorage.setItem('attune:onboarded','1');localStorage.setItem('attune:coach:v1',JSON.stringify({seen:['*']}));"
        "localStorage.setItem('ledger.v3',%s);localStorage.setItem('attune:life:v1',%s);localStorage.setItem('attune:overpay:v1',%s);localStorage.setItem('attune:pro:v1',JSON.stringify({on:true}))}catch(e){}") % (json.dumps(json.dumps(LEDGER)), json.dumps(json.dumps(LIFE)), json.dumps(json.dumps(OP)))
def go(page, mode):
    page.evaluate("(m) => window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:m}}))", mode); page.wait_for_timeout(1200)
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (390, 1366):
        ctx, page = new_page(br, env, errors, legacy_nav=False, desktop=(w, 900) if w > 500 else None, extra_init=INIT)
        ctx.clock.set_fixed_time(NOW)
        if w < 500: page.set_viewport_size({"width": w, "height": 844})
        page.goto(env.url); page.wait_for_timeout(1500); go(page, "guardian")
        lst = page.locator("[data-testid=subs-list]")
        check(lst.count() == 1, "%d: Money Guardian shows the one list" % w)
        head = page.locator("[data-testid=overpay-all]").inner_text()
        check("(4)" in head and "subscriptions" in head.lower(), "%d: All subscriptions (4) (v10.9.21 R9A: the count only, the sums are on the rows): %s" % (w, head))
        rows = page.locator("[data-testid=overpay-sub]")
        names = rows.all_inner_texts()
        check(len(names) == 4 and sum("Netflix" in x for x in names) == 1 and sum("Claude" in x for x in names) == 2, "%d: one Netflix, two Claude lines" % w)
        froms = page.evaluate("() => [...document.querySelectorAll('[data-testid=overpay-sub]')].map(r => r.dataset.from + ':' + r.innerText.split('\\n')[0])")
        check(any(f.startswith("told:Netflix") for f in froms) and sum(f.startswith("receipt:Claude") for f in froms) == 2, "%d: each line says where it came from: %s" % (w, froms))
        check("You told me" in " ".join(names) and "Gmail receipt" in " ".join(names), "%d: the source words show" % w)
        nf = page.locator("[data-testid=overpay-sub]:has-text('Netflix') [data-testid=sub-row]")
        nf.click(); page.wait_for_timeout(300)
        d = page.locator("[data-testid=sub-detail]").inner_text()
        check("You told me" in d and "Money" in d and "Paid in Money" in d and page.locator("[data-testid=sub-open-life]").count() == 1, "%d: Netflix's detail: Where from (You told me · Money), Paid in Money, Open in People & plans" % w)
        page.click("[data-testid=sub-cancel]"); page.wait_for_timeout(500)
        head = page.locator("[data-testid=overpay-all]").inner_text()
        check("(3)" in head and "Netflix" not in page.locator("[data-testid=subs-list]").inner_text(), "%d: I cancelled it → gone (3 left): %s" % (w, head))
        ended = page.evaluate("() => JSON.parse(localStorage.getItem('attune:life:v1')).items[0].ended === true")
        check(ended, "%d: …the People & plans card is ended" % w)
        go(page, "timeline")
        t = page.locator("body").inner_text()
        check("Netflix" not in t and "Claude" in t, "%d: …Follow-ups lists Claude, not Netflix" % w)
        sw = page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")
        check(sw, "%d: no sideways scroll" % w)
        page.evaluate("() => { localStorage.setItem('attune:ui:lang', 'ar'); }"); page.reload(); page.wait_for_timeout(1800); go(page, "guardian")
        t = page.locator("[data-testid=subs-list]").inner_text()
        check("إيصال Gmail" in t, "%d: Arabic source words" % w)
        ctx.close()
    check(not real_errors(errors), "no page errors: %s" % real_errors(errors)[:2])
    br.close()
finish()
