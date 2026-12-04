"""v6.48 Chat runs the app, the other screens: Chat's + menu has "Translate my messages" (the checked engine translates instead of
answering); Chat does to-dos by code (a card); Mind ticks a to-do; a recording kept with /remember plays in Mind; the Video page makes
subtitles for any video on the phone (a job on Home — in a browser it says it needs the Android app).
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v748chat.py
"""
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
env = Env(); errors = []
WAV = bytes.fromhex("52494646") + (36 + 8000).to_bytes(4, "little") + b"WAVEfmt " + (16).to_bytes(4, "little") + (1).to_bytes(2, "little") + (1).to_bytes(2, "little") + (8000).to_bytes(4, "little") + (16000).to_bytes(4, "little") + (2).to_bytes(2, "little") + (16).to_bytes(2, "little") + b"data" + (8000).to_bytes(4, "little") + bytes(8000)
def open_mode(page, m, sel):
    page.evaluate("(m) => window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:m}}))", m); page.wait_for_selector(sel, timeout=8000)
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx, page = new_page(br, env, errors, legacy_nav=False, extra_init="try{localStorage.setItem('attune:start','home')}catch(e){}")
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(env.url); page.wait_for_selector("[data-testid=phone-home] >> visible=true", timeout=15000)
    open_mode(page, "chat", "[data-testid=composer-plus]")
    page.locator("header button:has-text('AI not downloaded')").click()
    page.locator("text=Recommended for this device").locator("xpath=..").get_by_role("button", name="Install").first.click()
    page.wait_for_selector("text=Running now", timeout=10000)
    page.evaluate("window.__attuneBack()"); page.wait_for_timeout(200)
    open_mode(page, "chat", "[data-testid=composer-plus]")
    send = lambda t: (page.locator("textarea >> visible=true").first.fill(t), page.wait_for_timeout(150), page.evaluate("() => [...document.querySelectorAll('button[title=Send]')].find((b) => b.offsetParent).click()"), page.wait_for_timeout(400))
    # Translate mode
    page.click("[data-testid=composer-plus] >> visible=true"); page.click("[data-testid=menu-translate] >> visible=true"); page.wait_for_timeout(200)
    check(page.locator("[data-testid=chip-translate]").count() == 1, "Chat's + menu → Translate my messages (a chip shows it is on)")
    page.evaluate("() => { window.__mock.bodies = []; window.__mock.fakeQueue = ['صباح الخير يا جماعة']; }")
    send("good morning everyone")
    page.wait_for_function("() => document.body.innerText.includes('صباح الخير يا جماعة')", timeout=20000)
    sent = page.evaluate("JSON.stringify(window.__mock.bodies.map(b => b.messages))")
    check("good morning everyone" in sent and "Arabic" in sent, "the message was TRANSLATED into Arabic (not answered)")
    page.click("[data-testid=chip-translate] >> visible=true"); page.wait_for_timeout(150)
    check(page.locator("[data-testid=chip-translate]").count() == 0, "tap the chip → Translate off")
    # to-do in Chat, by code
    send("add buy bread to my to-do list")
    check("Added to your to-do list" in page.inner_text("body >> visible=true") and "buy bread" in page.inner_text("body >> visible=true"), "Chat: “add buy bread to my to-do list” → a card, done by code")
    # Mind: tick it
    open_mode(page, "memory", "[data-testid=mind-kind-todo]")
    page.click("[data-testid=mind-kind-todo] >> visible=true"); page.wait_for_selector("[data-testid=mind-todo-tick] >> visible=true", timeout=5000)   # v9.2 (4A): the To-dos folder
    page.locator("[data-testid=mind-todo-tick] >> visible=true").first.click(); page.wait_for_timeout(300)
    done = page.evaluate("() => { const m = JSON.parse(localStorage.getItem('attune:memory:v1') || localStorage.getItem('attune.memory') || 'null'); return m; }")
    check(page.locator("[data-testid=mind-todo-tick] .line-through").count() == 1, "Mind: the to-do ticks done")
    # a recording kept with /remember plays in Mind
    open_mode(page, "home", "[data-testid=phone-home]")
    page.set_input_files("[data-testid=box-file-input]", files=[{"name": "site-meeting.wav", "mimeType": "audio/wav", "buffer": WAV}])
    page.fill("[data-testid=home-ask] >> visible=true", "/remember as the site meeting with Hassan"); page.click("[data-testid=home-send] >> visible=true")
    page.wait_for_selector("[data-testid=job][data-status=done][data-kind=remember] >> visible=true", timeout=20000)
    check("site meeting with Hassan" in page.inner_text("[data-testid=job][data-kind=remember] >> visible=true"), "/remember + a recording → kept in Mind (a job on Home)")
    page.fill("[data-testid=home-ask] >> visible=true", "/find site meeting"); page.click("[data-testid=home-send] >> visible=true"); page.wait_for_timeout(300)
    check(page.locator("[data-testid=found-item]").count() >= 1, "/find site meeting → found")
    page.locator("[data-testid=found-item] >> visible=true").first.click()
    page.wait_for_selector("[data-testid=mind-media] >> visible=true", timeout=8000)
    page.wait_for_selector("[data-testid=mind-player] >> visible=true", timeout=8000)
    check(page.locator("[data-testid=mind-player]").count() == 1, "Mind opens it with the player")
    # (v9.1: the Video page check is archived — archive/video/tests/mixed/e2e_v748chat.py)
    check(not real_errors(errors), "no page errors: %s" % real_errors(errors)[:3])
    br.close()
env.close()
finish()
