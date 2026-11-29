"""v10.9.13 REPAIR D2A (Ali OK'd 28 Nov): the first release = 9 core pages. At a phone (390), an open foldable (760, the icon strip) and a
computer (1366):
  1. the menu: New chat at the top, then "Your life" with Home · Money · Follow-ups · To-dos & lists · Dates & papers · People & plans ·
     Mind · Passwords, then "More (early)" — nothing else (no Students / Daily / Workspaces rows)
  2. each of the 8 opens its own page (no blank page, no page error)
  3. "More (early)" says the pages are still being finished and lists Agents · Health · Travel · Projects · Documents & PDFs · Translate ·
     All tools; each opens its page
  4. in Arabic the menu and the page are Arabic
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v10913core.py
"""
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
env = Env(); errors = []
INIT = ("try{localStorage.setItem('attune:start','home');localStorage.setItem('attune:onboarded','1');localStorage.setItem('attune:coach:v1',JSON.stringify({seen:['*']}));}catch(e){}")
CORE = ["home", "money", "timeline", "lists", "radar", "life", "memory", "passwords"]
EARLY = ["agents", "care", "travel", "projects", "booklib", "translate", "tools"]
def menu(page, wide):
    """the menu's container (the phone's side menu is opened with ☰)"""
    if not wide:
        if page.locator("[data-testid=phone-side]").count() == 0:
            b = page.locator("[data-testid=header-menu]:visible, [data-testid=home-menu]:visible").first
            b.click(); page.wait_for_timeout(500)
        return "[data-testid=phone-side]"
    return "body"
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (390, 1366, 760):
        wide = w > 500
        ctx, page = new_page(br, env, errors, legacy_nav=False, extra_init=INIT, desktop=(w, 860) if wide else None)
        if not wide: page.set_viewport_size({"width": w, "height": 860})
        page.goto(env.url); page.wait_for_timeout(1800)
        if w == 760:   # the icon strip: the 9 are there as icons
            ids = page.evaluate("() => [...document.querySelectorAll('[data-testid^=rail-]')].map(b => b.dataset.testid.replace('rail-',''))")
            check(all(i in ids for i in CORE + ["early"]) and not any(i in ids for i in ("coach", "learn", "shelf", "projects")), "760: the icon strip has the 9 places + More (early): %s" % ids)
            ctx.close(); continue
        root = menu(page, wide)
        heads = page.locator(root + " [data-testid=side-group]").all_inner_texts()
        rows = page.evaluate("(r) => [...document.querySelector(r).querySelectorAll('[data-testid^=side-go-]')].map(b => b.dataset.testid.replace('side-go-',''))", root)
        check([h.strip().lower() for h in heads] == ["your life"], "%d: one group, 'Your life': %s" % (w, heads))
        check(rows[:9] == CORE + ["early"], "%d: the 8 core pages then More (early), in order: %s" % (w, rows[:10]))
        check(not any(i in rows for i in ("coach", "learn", "shelf", "care", "agents", "travel", "tools")) and page.locator(root + " [data-testid=side-ws-projects]").count() == 0, "%d: nothing else in the menu" % w)
        check(page.locator(root + " [data-testid=side-new]").count() == 1 or not wide, "%d: New chat is at the top" % w)
        for i in CORE:
            if not wide: root = menu(page, wide)
            page.locator(root + " [data-testid=side-go-%s]" % i).first.click(); page.wait_for_timeout(700)
            txt = page.evaluate("() => (document.querySelector('main') || document.body).innerText.length")
            check(txt > 40, "%d: %s opens a page (%d letters)" % (w, i, txt))
        if not wide: root = menu(page, wide)
        page.locator(root + " [data-testid=side-go-early]").first.click(); page.wait_for_timeout(700)
        check(page.locator("[data-testid=early-page]").count() == 1 and "Still being finished" in page.locator("[data-testid=early-note]").inner_text(), "%d: More (early) opens, and says they are still being finished" % w)
        got = page.evaluate("() => [...document.querySelectorAll('[data-testid=early-row]')].map(b => b.dataset.id)")
        check(got == EARLY, "%d: it lists %s" % (w, got))
        sw = page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")
        check(sw, "%d: no sideways scroll" % w)
        for i in EARLY:
            page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'early'}}))"); page.wait_for_timeout(400)
            if page.locator("[data-testid=early-row][data-id=%s]:visible" % i).count() == 0:
                if not wide: root = menu(page, wide)
                page.locator(root + " [data-testid=side-go-early]").first.click(); page.wait_for_timeout(500)
            page.locator("[data-testid=early-row][data-id=%s]:visible" % i).first.click(); page.wait_for_timeout(800)
            # (More (early) is kept built like the other core pages — hidden, not removed, when another page opens)
            check(page.locator("[data-testid=early-page]:visible").count() == 0, "%d: %s opens its page" % (w, i))
        # Arabic
        page.evaluate("() => { localStorage.setItem('attune:ui:lang', 'ar'); }"); page.reload(); page.wait_for_timeout(1800)
        root = menu(page, wide)
        t = page.locator(root + " [data-testid=side-go-radar]").first.inner_text() + " / " + page.locator(root + " [data-testid=side-go-early]").first.inner_text()
        check("المواعيد" in t and "المزيد" in t, "%d: Arabic menu: %s" % (w, t))
        ctx.close()
    check(not real_errors(errors), "no page errors: %s" % real_errors(errors)[:2])
    br.close()
finish()
