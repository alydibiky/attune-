"""v10.9.13 REPAIR P0 · D4A (Ali OK'd 28 Nov): Settings › Make a test pack, at a phone (390) and a computer (1366):
  1. Settings has "Make a test pack"; it opens a solid panel with the counts (money · adverts · typed) and the "hidden" line
  2. Preview lists every message as it will be sent: names → Person N, card digits / phone numbers → ••••, emails → a1@x, no code
  3. Share the file: the phone's share sheet gets ONE .json (name, mime); the computer downloads it — and its content is anonymised
  4. Arabic: the panel reads in Arabic
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v10913pack.py
"""
import json, base64
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
env = Env(); errors = []
NOW = "Date.now()"
INIT = ("try{localStorage.setItem('attune:dev','1');localStorage.setItem('attune:start','home');localStorage.setItem('attune:onboarded','1');localStorage.setItem('attune:coach:v1',JSON.stringify({seen:['*']}));"
        "localStorage.setItem('attune:chats:v1',JSON.stringify([{id:'c1',title:'x',updated:Date.now(),messages:[{role:'user',text:'lunch with Ahmed 450, he owes me half',at:Date.now()},{role:'assistant',text:'ok'}]}]));}catch(e){}")
NOTES = """() => { const now = Date.now(); const N = window.AttuneNative || (window.AttuneNative = {});
  const q = [{id:'a',app:'CIB',pkg:'com.cib',title:'CIB',text:'Purchase EGP 250.00 at SEOUDI MARKET, card **1234',ts:now},
             {id:'b',app:'InstaPay',pkg:'instapay',title:'InstaPay',text:'You sent EGP 500.00 to MONA ALI. Ref 123456789012',ts:now},
             {id:'c',app:'Talabat',pkg:'talabat',title:'Talabat',text:'EGP 800 off your first order',ts:now},
             {id:'d',app:'CIB',pkg:'com.cib',title:'CIB',text:'Your OTP is 123456',ts:now},
             {id:'e',app:'Gmail',pkg:'gmail',title:'Your receipt from Anthropic',text:'Charged $20.00 to work.ali@gmail.com',ts:now,acct:'work.ali@gmail.com'}];
  N.payQueue = () => JSON.stringify(q); N.recallNotes = () => '[]'; window.__shared = null;
  if (N.shareFile) { window.__keepSF = N.shareFile; } }"""
def open_settings(page):
    page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'settings'}}))"); page.wait_for_timeout(700)
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (390, 1366):
        wide = w > 500
        ctx, page = new_page(br, env, errors, legacy_nav=False, extra_init=INIT, desktop=(w, 860) if wide else None)
        if not wide: page.set_viewport_size({"width": w, "height": 860})
        page.goto(env.url); page.wait_for_timeout(1500)
        page.evaluate(NOTES)
        open_settings(page)
        row = page.locator("[data-testid=settings-test-pack]")
        check(row.count() > 0 and row.first.is_visible(), "%d: Settings has 'Make a test pack'" % w)
        row.first.click(); page.wait_for_timeout(500)
        panel = page.locator("[data-testid=pack-panel]")
        check(panel.count() == 1 and panel.is_visible(), "%d: the panel opens" % w)
        bg = page.evaluate("() => getComputedStyle(document.querySelector('[data-testid=pack-panel]')).backgroundColor")
        check("rgba" not in bg or bg.endswith(", 1)"), "%d: the panel is solid (%s)" % (w, bg))
        cnt = lambda k: page.locator("[data-testid=pack-count-%s]" % k).inner_text()
        check(cnt("money").strip().endswith("3") and cnt("advert").strip().endswith("1") and cnt("typed").strip().endswith("1"), "%d: the counts (money 3 · adverts 1 · typed 1): %s / %s / %s" % (w, cnt("money").replace("\n", " "), cnt("advert").replace("\n", " "), cnt("typed").replace("\n", " ")))
        check("Person 1" in page.locator("[data-testid=pack-hidden]").inner_text(), "%d: it says what is hidden" % w)
        sw = page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")
        check(sw, "%d: no sideways scroll" % w)
        page.click("[data-testid=pack-preview]"); page.wait_for_timeout(300)
        lst = page.locator("[data-testid=pack-list]").inner_text()
        check("SEOUDI MARKET" in lst and "Person" in lst and "MONA" not in lst and "1234" not in lst and "123456789012" not in lst and "work.ali" not in lst and "a1@x" in lst and "OTP" not in lst,
              "%d: the preview shows them anonymised (shops kept, names / digits / emails hidden, no code)" % w)
        check(page.locator("[data-testid=pack-item]").count() == 5, "%d: 5 messages in the preview (4 + what was typed)" % w)
        if wide:
            page.evaluate("() => { if (window.AttuneNative) window.AttuneNative.shareFile = undefined; }")
            with page.expect_download(timeout=8000) as dl:
                page.click("[data-testid=pack-share2]")
            body = open(dl.value.path(), encoding="utf-8").read(); name = dl.value.suggested_filename
        else:
            page.evaluate("""() => { const N = window.AttuneNative; N.shareFile = (id, arg) => { window.__shared = JSON.parse(arg); setTimeout(() => window.__attuneNative.resolve(id, JSON.stringify({ok:true})), 10); }; }""")
            page.click("[data-testid=pack-share2]"); page.wait_for_timeout(800)
            sh = page.evaluate("() => window.__shared")
            body = base64.b64decode(sh["b64"]).decode("utf-8") if sh else ""; name = sh["name"] if sh else ""
            check(bool(sh) and sh.get("mime") == "application/json", "390: the phone's share sheet gets the file (%s)" % (sh and sh.get("mime")))
        try: pack = json.loads(body)
        except Exception: pack = {}
        check(name.startswith("attune-test-pack-") and name.endswith(".json") and pack.get("kind") == "attune-test-pack" and len(pack.get("items", [])) == 5, "%d: one .json pack (%s, %d messages)" % (w, name, len(pack.get("items", []))))
        check("MONA" not in body and "work.ali" not in body and "123456" not in body and "Ahmed" not in body, "%d: the file itself is anonymised" % w)
        page.click("[data-testid=pack-close]") if page.locator("[data-testid=pack-close]").count() else None
        # Arabic
        page.evaluate("() => { try { localStorage.setItem('attune:ui:lang','ar'); } catch(e){} }"); page.reload(); page.wait_for_timeout(1500); page.evaluate(NOTES)
        open_settings(page); page.locator("[data-testid=settings-test-pack]").first.click(); page.wait_for_timeout(500)
        t = page.locator("[data-testid=pack-panel]").inner_text()
        check("باكدج" in t and "رسايل الفلوس" in t and "Money messages" not in t, "%d: in Arabic the panel is Arabic" % w)
        ctx.close()
    check(not real_errors(errors), "no page errors")
    br.close()
finish()
