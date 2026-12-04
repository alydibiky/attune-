"""What a USER sees (Ali, 4 Dec 2026: "the app I am using now is the developer app, I want something that a user sees — review wordings
and options that the user sees"). Opens the app as a customer would: release mode, developer mode OFF, the Free plan, Pro testing off —
once as a brand-new user (the first-run screens, nothing typed yet) and once as a person with a month of real use — and writes, for every
page a person can reach (side menu, Tools, Settings and its panels): a picture of the whole page and every line, button, field hint and
choice on it, in order. Not a pass / fail test: the material for the wording review.
  PYTHONPATH=tests/pwshim:tests python3 tests/user_view.py        (LANG=en|ar, W=390, OUT=dir)
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
import launch_recheck as L
from playwright.sync_api import sync_playwright

LANG = os.environ.get("LANG_UI", "en"); W = int(os.environ.get("W", "390"))
OUT = os.environ.get("OUT", "/tmp/user_view"); os.makedirs(OUT, exist_ok=True)
TEXTS = """() => {
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0; };
  const out = [];
  for (const e of document.querySelectorAll('h1,h2,h3,h4,button,a,label,[role=tab],[role=switch],[role=checkbox],summary,option,select,input,textarea,p,li,div,span')) {
    if (!vis(e) && e.tagName !== 'OPTION') continue;
    let t = '';
    if (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA') t = e.placeholder ? '[field] ' + e.placeholder : '';
    else if (e.tagName === 'SELECT') t = '';
    else if (e.tagName === 'OPTION') t = '[choice] ' + e.textContent.trim();
    else if (['BUTTON','A','SUMMARY'].includes(e.tagName) || ['tab','switch','checkbox'].includes(e.getAttribute('role'))) t = '[button] ' + (e.innerText || e.getAttribute('aria-label') || e.title || '').trim().replace(/\\s*\\n\\s*/g, ' · ');
    else if (/^H[1-4]$/.test(e.tagName)) t = '[title] ' + e.innerText.trim();
    else { if ([...e.children].some((c) => c.innerText && c.innerText.trim())) continue; t = (e.innerText || '').trim(); }
    if (t && t.length > 1 && !/^\\[(button|title|field|choice)\\]\\s*$/.test(t)) out.push(t.replace(/\\s+/g, ' ').slice(0, 300));
  }
  const seen = new Set(); return out.filter((x) => (seen.has(x) ? false : (seen.add(x), true)));
}"""

def shoot(page, name):
    page.wait_for_timeout(500)
    # the whole page: make the window as tall as what scrolls, take the picture, put it back
    h = page.evaluate("() => Math.max(...[...document.querySelectorAll('main, [data-testid$=-page], .overflow-y-auto, body')].map(e => e.scrollHeight || 0), 844)")
    page.set_viewport_size({"width": W, "height": min(int(h) + 40, 6000)}); page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(OUT, name + ".png"))
    lines = page.evaluate(TEXTS)
    page.set_viewport_size({"width": W, "height": 844}); page.wait_for_timeout(200)
    return lines

def run():
    res = {}
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        # 1. the brand-new user: the first-run screens, step by step (no "onboarded" flag)
        ctx, page, errs = L.boot(br, LANG, W, {})
        # (the test helper marks every page load "set up already": a later start-up script takes that back, so the first run shows)
        ctx.add_init_script("try{localStorage.removeItem('attune:onboarded');localStorage.removeItem('attune:coach:v1')}catch(e){}")
        page.reload(); page.wait_for_timeout(2500)
        for step in range(12):
            res["first-run-%02d" % step] = shoot(page, "first-run-%02d" % step)
            nxt = None   # forward first ("Next", "Continue"…); "Skip" / "Not now" only when nothing else moves on
            for words in (r"^(Next|Continue|Get started|Let's go|Start|Done|Finish)", r"^(Not now|Later|Maybe later|Skip)"):
                loc = page.locator("button:visible").filter(has_text=re.compile(words, re.I))
                if loc.count(): nxt = loc; break
            if nxt is None: break
            try: nxt.first.click(timeout=2000); page.wait_for_timeout(900)
            except Exception: break
        ctx.close()
        if os.environ.get("ONLY") == "first": br.close(); json.dump(res, open(os.path.join(OUT, "texts-first-%s.json" % LANG), "w"), ensure_ascii=False, indent=1); L.env.close(); return
        # 2. a brand-new user who skipped the first run, and 3. a person with a month of real use: every page + Settings
        for who, seed in (("new", {}), ("used", L.FULL)):
            ctx, page, errs = L.boot(br, LANG, W, seed)
            pages = L.all_pages(page)
            for m in pages:
                try: L.open_mode(page, m)
                except Exception: continue
                res["%s-%s" % (who, m)] = shoot(page, "%s-%s" % (who, m))
            # Settings: the sheet, then each panel it opens
            L.open_mode(page, "home")
            for sel in ("[data-testid=home-settings]", "[data-testid=header-settings]", "[data-testid=side-settings]", "[aria-label=Settings]"):
                loc = page.locator(sel).locator("visible=true")
                if loc.count():
                    try: loc.first.click(timeout=3000); page.wait_for_timeout(700)
                    except Exception: pass
                    break
            else:
                menu = page.locator("[data-testid=home-menu], [data-testid=header-menu]").locator("visible=true")
                try:
                    if menu.count(): menu.first.click(timeout=3000); page.wait_for_timeout(500)
                    b = page.get_by_text(re.compile(r"^Settings$")).locator("visible=true")
                    if b.count(): b.first.click(timeout=3000); page.wait_for_timeout(700)
                except Exception: pass
            res["%s-settings-sheet" % who] = shoot(page, "%s-settings-sheet" % who)
            ctx.close()
        br.close()
    json.dump(res, open(os.path.join(OUT, "texts-%s.json" % LANG), "w"), ensure_ascii=False, indent=1)
    print(len(res), "screens →", OUT)
    L.env.close()

if __name__ == "__main__": run()
