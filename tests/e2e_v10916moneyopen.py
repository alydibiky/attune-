"""v10.9.16 (Ali, 2 Dec 2026: "opening Money page also glitches") — Money opens without the stutter, at a phone (390) and a computer (1366):
  1. data saved elsewhere while Money was away (a payment written by another page) → Money shows it AT ONCE when opened again, and its
     hidden money engine (the ledger frame) is NOT started again (before: the whole page was rebuilt and the engine reloaded on every
     open after any save — and the first open after starting built both at once: ~1.2–1.5 s of frozen frames at phone speed)
  2. at phone speed (CPU ×6) that open has little frozen time
  3. the first open builds Money's screen before the engine frame (the engine waits until the screen is drawn)
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v10916moneyopen.py
"""
import json
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
src = open(__file__.replace("e2e_v10916moneyopen.py", "e2e_v10914pages.py"), encoding="utf-8").read()
ns = {}; exec("import datetime\nNOW = datetime.datetime(2026, 11, 26, 15, 0, 0); NOW_MS = int(NOW.timestamp() * 1000); D = 864e5\n" + src[src.index("LEDGER ="):src.index("def init(lang)")], ns)
INIT = ("try{localStorage.setItem('attune:start','home');localStorage.setItem('attune:onboarded','1');localStorage.setItem('attune:coach:v1',JSON.stringify({seen:['*']}));"
        "const S=%s;for(const k in S)localStorage.setItem(k,JSON.stringify(S[k]))}catch(e){}") % json.dumps(ns["SEED"])
OPEN = r"""([m, ms]) => new Promise((done) => { const out = []; const t0 = performance.now(); let lf = t0, frameFirst = null;
  const f = () => { const n = performance.now(); if (n - lf > 50) out.push(Math.round(n - lf)); lf = n;
    if (frameFirst === null && document.querySelector('[data-testid=money-calm]')) frameFirst = !!document.querySelector('[data-testid=money-yusr]');
    if (n - t0 < ms) requestAnimationFrame(f); else done({ frozen: out, frameFirst }); };
  window.dispatchEvent(new CustomEvent('attune-open', { detail: { mode: m } })); requestAnimationFrame(f); })"""
env = Env(); errors = []
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (390, 1366):
        ctx, page = new_page(br, env, errors, legacy_nav=False, desktop=(w, 900) if w > 500 else None, extra_init=INIT)
        if w <= 500: page.set_viewport_size({"width": w, "height": 844})
        page.goto(env.url); page.wait_for_timeout(2500)
        r1 = page.evaluate(OPEN, ["money", 2500])
        check(r1["frameFirst"] is False, "%d px: the first open draws Money's screen before its engine frame starts" % w)
        page.wait_for_function("() => { const f = document.querySelector('[data-testid=money-yusr]'); return f && f.contentWindow && f.contentDocument && f.contentDocument.readyState === 'complete'; }", timeout=15000)
        page.wait_for_timeout(1500)
        page.evaluate("() => { document.querySelector('[data-testid=money-yusr]').contentWindow.__kept = 1; }")
        page.evaluate(OPEN, ["home", 800])
        # another page saves a payment while Money is away
        page.evaluate("""() => { const L = JSON.parse(localStorage.getItem('ledger.v3')); L.txns.push({ id: 'zz1', type: 'expense', amount: 7777, cat: 'food', note: 'Zizo shawarma', date: new Date().toISOString().slice(0, 10), account: 'a1' });
          localStorage.setItem('ledger.v3', JSON.stringify(L)); localStorage.setItem('attune:reminders:v1', JSON.stringify([{ id: 'x', at: Date.now() + 864e5, title: 'pay rent' }])); }""")
        cdp = ctx.new_cdp_session(page); cdp.send("Emulation.setCPUThrottlingRate", {"rate": 6})
        r2 = page.evaluate(OPEN, ["money", 2000])
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})
        kept = page.evaluate("() => { const f = document.querySelector('[data-testid=money-yusr]'); return !!(f && f.contentWindow && f.contentWindow.__kept); }")
        txt = page.evaluate("() => (document.querySelector('[data-testid=money-calm]') || document.body).innerText")
        check(kept, "%d px: Money opened again after a save — its engine frame is not started again" % w)
        check("7,777" in txt or "7777" in txt or "Zizo" in txt, "%d px: ...and the payment saved meanwhile is on Money at once" % w)
        tot = sum(r2["frozen"])
        print("   %d px: frozen frames at phone speed, first open %s (%d ms), after a save %s (%d ms)" % (w, r1["frozen"], sum(r1["frozen"]), r2["frozen"], tot))
        check(tot < 250, "%d px: opening Money again after a save at phone speed — %d ms frozen (before: ~300 and the engine restarted)" % (w, tot))
        ctx.close()
    check(not real_errors(errors), "no page errors: %s" % real_errors(errors)[:3])
finish()
