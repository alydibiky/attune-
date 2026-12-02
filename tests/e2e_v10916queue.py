"""v10.9.16 (Ali: "the first open still stutters" → the rest of Money's first open, measured and cut) at a phone (390) and a computer (1366):
  1. a payment added in Money's first moment — before its hidden money engine has started — is NOT lost (before: it was posted to a
     frame that wasn't there yet and vanished, while the screen said "Expense added"); it waits, the engine starts, and it lands in the
     ledger. (The browser's idle callback is held back 8 s here, so the engine never starts on its own during the test.)
  2. the engine document is not built in Money's first draw (no frame until it is needed)
  (Home no longer drawn again behind Money, and Mind's empty search: measured with a render counter / the profiler — 2 → 0 Home draws;
   parseQuery's first call 37 ms → 0.4 ms, same answers on 8,000 queries: tests/unit/v10916mindq.test.mjs)
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v10916queue.py
"""
import json
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
L = {"accounts": [{"id": "c", "name": "Cash", "type": "cash", "currency": "EGP", "balance": 5000}], "txns": [], "recurring": [], "goals": [],
     "currency": "EGP", "lang": "en"}
INIT = ("try{localStorage.setItem('ledger.v3', %s);localStorage.setItem('attune:country','eg');localStorage.setItem('attune:start','home');"
        "localStorage.setItem('attune:onboarded','1');localStorage.setItem('attune:coach:v1',JSON.stringify({seen:['*']}))}catch(e){}" % json.dumps(json.dumps(L)))
SLOW_IDLE = "window.requestIdleCallback = (f, o) => setTimeout(() => f({ didTimeout: true, timeRemaining: () => 0 }), 8000);"
env = Env(); errors = []
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (390, 1366):
        tag = "[%d] " % w
        ctx, page = new_page(br, env, errors, legacy_nav=False, desktop=(w, 900) if w > 500 else None, extra_init=INIT + SLOW_IDLE)
        if w <= 500: page.set_viewport_size({"width": w, "height": 844})
        page.goto(env.url); page.wait_for_timeout(2500)
        page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'money'}}))")
        page.wait_for_selector("[data-testid=money-add]", timeout=10000)
        check(page.locator("[data-testid=money-yusr]").count() == 0, tag + "Money's first screen is up and its engine frame has not started yet")
        page.click("[data-testid=money-add]"); page.wait_for_selector("[data-testid=money-add-sheet]")
        page.fill("[data-testid=add-amount]", "321"); page.click("[data-testid=add-cat-food]")
        page.locator("[data-testid=add-account]").nth(0).click(); page.fill("[data-testid=add-note]", "Koshary before the engine")
        page.click("[data-testid=add-save]")
        try: page.wait_for_function("() => { try { return JSON.parse(localStorage.getItem('ledger.v3')).txns.some((t) => t.note === 'Koshary before the engine'); } catch (e) { return false; } }", timeout=15000)
        except Exception: pass   # (lost: the check below says so)
        t = [x for x in json.loads(page.evaluate("localStorage.getItem('ledger.v3')"))["txns"] if x.get("note") == "Koshary before the engine"]
        check(len(t) == 1 and t[0]["amount"] == 321 and t[0]["type"] == "expense" and t[0]["account"] == "c",
              tag + "the payment added before the engine started waited and landed in the ledger once: %s" % [{k: x.get(k) for k in ("amount", "type", "account")} for x in t])
        page.wait_for_timeout(1200)
        txt = page.evaluate("() => (document.querySelector('[data-testid=money-calm]') || document.body).innerText")
        check("321" in txt or "Koshary" in txt, tag + "...and Money shows it")
        ctx.close()
    check(not real_errors(errors), "no page errors: %s" % real_errors(errors)[:3])
finish()
