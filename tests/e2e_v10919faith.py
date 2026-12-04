"""v10.9.19 (Ali, 4 Dec 2026: "customized for each country — zakat should be closed in non-majority-Muslim countries unless opened in
settings"), at a phone (390) and a computer (1366):
  1. Germany, nothing chosen: Money has no Zakāt tab and no Zakāt card; Settings shows the switch off
  2. switch it on in Settings → Money's Zakāt tab and card are back
  3. Egypt, nothing chosen: the Zakāt tab is there
  C2A / C3A / C1A (4 Dec): Germany — the faith switches sit under "Faith ▸" (closed), no Hijri date on Home, switching it on shows it;
  Egypt — prayers on by themselves, no fold, the Hijri date under today's date; the examples use the country's amounts (Money's box)
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v10919faith.py
"""
import json
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
env = Env(); errors = []
L = {"currency": "EUR", "accounts": [{"id": "c", "name": "Cash", "currency": "EUR", "start": 900}], "txns": [], "recurring": [], "debts": [], "customCats": [], "goals": []}
def init(cc): return ("try{localStorage.setItem('attune:test:faith-default','1');if(!sessionStorage.getItem('fd')){sessionStorage.setItem('fd','1');localStorage.removeItem('attune:faith:zakat')}localStorage.setItem('attune:country','%s');localStorage.setItem('ledger.v3', %s);"
                      "localStorage.setItem('attune:start','home')}catch(e){}" % (cc, json.dumps(json.dumps(L))))
def money(page):
    page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'money'}}))")
    page.wait_for_selector("[data-testid=money-bar]", timeout=10000); page.wait_for_timeout(1200)
    return page.locator("[data-testid=money-bar-zakat]").count(), page.locator("[data-testid=money-zakat]").count()
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (390, 1366):
        wide = w > 500
        ctx, page = new_page(br, env, errors, legacy_nav=False, extra_init=init("de"), desktop=(w, 860) if wide else None)
        if not wide: page.set_viewport_size({"width": w, "height": 860})
        page.goto(env.url); page.wait_for_timeout(1500)
        tab, card = money(page)
        check(tab == 0 and card == 0, "%d: Germany — no Zakāt tab (%d) and no Zakāt card (%d)" % (w, tab, card))
        hint = page.locator("[data-testid=money-page] textarea, [data-testid=money-page] input, textarea, input").evaluate_all("els => els.map(e => e.placeholder || '').join(' | ')")
        check("lunch 12, taxi 18" in hint, "%d: Germany — Money's box shows Germany's amounts «lunch 12, taxi 18» (%s)" % (w, hint[:120]))
        page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'home'}}))"); page.wait_for_timeout(900)
        check("1448" not in page.locator("body").inner_text(), "%d: Germany — no Hijri date on Home" % w)
        page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'settings'}}))"); page.wait_for_timeout(800)
        fold = page.locator("[data-testid=faith-group]").locator("visible=true")
        check(fold.count() == 1 and fold.first.get_attribute("open") is None and "Prayer times · Ramadan · Zakāt" in fold.first.inner_text(), "%d: Germany — the faith switches are under a closed “Faith ▸”" % w)
        fold.first.locator("summary").click(); page.wait_for_timeout(300)
        pr = page.locator("[data-testid=set-prayers]").locator("visible=true")
        check(pr.count() == 1 and pr.first.get_attribute("aria-checked") == "false", "%d: Germany — prayer times off" % w)
        hj = page.locator("[data-testid=set-hijri]").locator("visible=true")
        check(hj.count() == 1 and hj.first.get_attribute("aria-checked") == "false", "%d: Germany — the Hijri switch is off" % w)
        hj.first.click(); page.wait_for_timeout(300)
        sw = page.locator("[data-testid=set-zakat]").locator("visible=true")
        check(sw.count() == 1 and sw.first.get_attribute("aria-checked") == "false" and "unless you turn it on" in sw.first.inner_text(), "%d: Settings — the Zakāt switch is off, and says why" % w)
        sw.first.click(); page.wait_for_timeout(300)
        check(page.evaluate("localStorage.getItem('attune:faith:zakat')") == "1", "%d: switched on and remembered" % w)
        page.keyboard.press("Escape"); page.wait_for_timeout(300)
        tab, card = money(page)
        check(tab == 1, "%d: after switching on, Money has the Zakāt tab" % w)
        page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'home'}}))"); page.wait_for_timeout(900)
        check("1448" in page.locator("body").inner_text() or "1449" in page.locator("body").inner_text(), "%d: Germany, Hijri switched on — the Hijri date is on Home" % w)
        page.screenshot(path="/tmp/v10919-hijri-de-%d.png" % w)
        ctx.close()
        ctx, page = new_page(br, env, errors, legacy_nav=False, extra_init=init("eg"), desktop=(w, 860) if wide else None)
        if not wide: page.set_viewport_size({"width": w, "height": 860})
        page.goto(env.url); page.wait_for_timeout(1500)
        tab, card = money(page)
        check(tab == 1, "%d: Egypt — the Zakāt tab is there by default" % w)
        page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'home'}}))"); page.wait_for_timeout(900)
        body = page.locator("body").inner_text()
        check("1448" in body or "1449" in body, "%d: Egypt — the Hijri date under today's date on Home" % w)
        page.screenshot(path="/tmp/v10919-hijri-eg-%d.png" % w)
        page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'settings'}}))"); page.wait_for_timeout(800)
        check(page.locator("[data-testid=faith-group]").count() == 0, "%d: Egypt — no fold, the faith switches are in the list" % w)
        pr = page.locator("[data-testid=set-prayers]").locator("visible=true")
        check(pr.count() == 1 and pr.first.get_attribute("aria-checked") == "true", "%d: Egypt — prayer times on by themselves" % w)
        page.screenshot(path="/tmp/v10919-faith-eg-%d.png" % w, full_page=True)
        ctx.close()
    check(real_errors(errors) == [], "no page errors: %s" % real_errors(errors)[:3])
    br.close()
finish()
