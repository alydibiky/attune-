"""v10.9.13 REPAIR D3A (Ali OK'd 28 Nov): "Nothing about X in Money yet." with two buttons, in the real Chat, phone (390) and computer (1366):
  1. "how much did I spend on the dentist?" → the plain line (never the Health total) + "+ Add a payment" + "Search Mind"
  2. "+ Add a payment" → Money opens with its Add box, the note "dentist" filled in
  3. "Search Mind" → Mind opens with its search box holding "dentist"
  4. a thing that IS there ("the barber") → its own sum (150), no buttons
  5. Arabic: «صرفت كام على الدكتور؟» → «مفيش حاجة عن الدكتور في الفلوس لسه.» with «+ ضيف دفعة»
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v10913nothing.py
"""
import json, datetime
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
env = Env(); errors = []
NOW = datetime.datetime(2026, 11, 26, 13, 0, 0)
LEDGER = {"currency": "EGP", "accounts": [{"id": "a1", "name": "Cash", "currency": "EGP"}], "recurring": [], "customCats": [],
          "txns": [{"id": "t1", "type": "expense", "amount": 600, "cat": "health", "note": "gym membership", "date": "2026-11-03", "account": "a1"},
                   {"id": "t2", "type": "expense", "amount": 150, "cat": "other", "note": "haircut barber Hany", "date": "2026-11-14", "account": "a1"}]}
INIT = ("try{localStorage.setItem('attune:start','home');localStorage.setItem('attune:onboarded','1');localStorage.setItem('attune:coach:v1',JSON.stringify({seen:['*']}));localStorage.setItem('ledger.v3',%s)}catch(e){}") % json.dumps(json.dumps(LEDGER))
def ask(page, text, wait=1800):
    page.locator("textarea:visible").fill(text); page.locator("button[title='Send']:visible, button[title='ابعت']:visible").first.click(); page.wait_for_timeout(wait)
def to_chat(page):
    page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'chat'}}))"); page.wait_for_selector("textarea:visible", timeout=15000); page.wait_for_timeout(300)
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (390, 1366):
        ctx, page = new_page(br, env, errors, legacy_nav=False, desktop=(w, 900) if w > 500 else None, extra_init=INIT)
        ctx.clock.set_fixed_time(NOW)
        if w < 500: page.set_viewport_size({"width": w, "height": 844})
        page.goto(env.url); page.wait_for_timeout(1500); to_chat(page)
        ask(page, "how much did I spend on the dentist?")
        t = page.locator("body").inner_text()
        check("Nothing about dentist in Money yet." in t and "600" not in t.split("dentist?")[-1], "%d: the plain line, never Health's 600" % w)
        add = page.locator("button:has-text('+ Add a payment')").last; mind = page.locator("button:has-text('Search Mind')").last
        check(add.count() == 1 and add.is_visible() and mind.count() == 1 and mind.is_visible(), "%d: the two buttons" % w)
        add.click(); page.wait_for_timeout(1200)
        note = page.evaluate("() => [...document.querySelectorAll('input, textarea')].filter(e => e.offsetParent !== null).map(e => e.value).join(' | ')")
        check("dentist" in note, "%d: Add a payment → Money's Add box with “dentist” (%s)" % (w, note[:80]))
        page.keyboard.press("Escape"); page.wait_for_timeout(300)
        page.evaluate("() => { document.querySelectorAll('[aria-label=Close], [data-testid=sheet-close]').forEach(b => { try { b.click() } catch(e){} }) }"); page.wait_for_timeout(300)
        to_chat(page)
        page.locator("button:has-text('Search Mind')").last.click(); page.wait_for_timeout(1200)
        vals = page.evaluate("() => [...document.querySelectorAll('input')].filter(e => e.offsetParent !== null).map(e => e.value).join(' | ')")
        check("dentist" in vals, "%d: Search Mind → Mind's search holds “dentist” (%s)" % (w, vals[:80]))
        to_chat(page)
        ask(page, "how much did I spend on the barber?")
        t = page.locator("body").inner_text().split("barber?")[-1]
        check("150" in t and "Nothing about" not in t, "%d: a thing that is there → its own sum (150)" % w)
        sw = page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")
        check(sw, "%d: no sideways scroll" % w)
        # Arabic
        page.evaluate("() => { localStorage.setItem('attune:ui:lang', 'ar'); }"); page.reload(); page.wait_for_timeout(1800); to_chat(page)
        ask(page, "صرفت كام على الدكتور؟")
        t = page.locator("body").inner_text()
        check("مفيش حاجة عن الدكتور في الفلوس لسه." in t and "+ ضيف دفعة" in t and "دوّر في Mind" in t, "%d: Arabic — «مفيش حاجة عن الدكتور…» with «+ ضيف دفعة» · «دوّر في Mind»" % w)
        ctx.close()
    check(not real_errors(errors), "no page errors: %s" % real_errors(errors)[:2])
    br.close()
finish()
