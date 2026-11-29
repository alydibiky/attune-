"""REPAIR P6 (29 Nov) — ONE checklist for every page of the first release (D2A: the 9 core pages + More (early)), at a phone (390), an
open foldable (760) and a computer (1366), in English and in Egyptian Arabic, with a filled household:
  1. it opens (its own page, not a blank one), with no page error
  2. no sideways scroll, nothing wider than the screen
  3. no "undefined" / "NaN" / "[object" / "{p}"-style placeholders on the screen
  4. in Arabic: the page is right-to-left
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v10914pages.py
"""
import json, re, datetime
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
env = Env(); errors = []
NOW = datetime.datetime(2026, 11, 26, 15, 0, 0); NOW_MS = int(NOW.timestamp() * 1000); D = 864e5
LEDGER = {"currency": "EGP", "accounts": [{"id": "a1", "name": "Cash", "currency": "EGP"}, {"id": "a2", "name": "CIB •• 4417", "currency": "EGP"}], "recurring": [], "customCats": [], "txns": [
    {"id": "t%d" % i, "type": "expense", "amount": a, "cat": c, "note": n, "date": "2026-11-%02d" % d, "account": "a1"} for i, (a, c, n, d) in enumerate([
        (9000, "rent", "rent November", 1), (850, "transport", "Total Energies fuel", 22), (535, "groceries", "Carrefour", 18), (300, "food", "Talabat koshary", 24),
        (420, "food", "lunch with Omar", 19), (600, "health", "gym membership", 3), (150, "personal", "haircut Hany", 14), (240, "bills", "NETFLIX.COM", 10)])] +
    [{"id": "s1", "type": "income", "amount": 25000, "cat": "salary", "note": "salary", "date": "2026-11-25", "account": "a2"}]}
LIFE = {"v": 1, "items": [
    {"id": "l1", "kind": "debt", "dir": "in", "person": "Laila", "amount": 2000, "currency": "EGP", "start": "2026-11-05", "count": 1, "total": 2000, "paid": []},
    {"id": "l2", "kind": "debt", "dir": "out", "person": "Sara", "amount": 1500, "currency": "EGP", "start": "2026-11-02", "count": 1, "total": 1500, "paid": []},
    {"id": "l3", "kind": "subscription", "title": "Netflix", "amount": 240, "currency": "EGP", "every": "month", "start": "2026-01-10", "paid": []},
    {"id": "l5", "kind": "regular", "title": "Maid", "amount": 600, "currency": "EGP", "every": "week", "days": [6], "start": "2026-11-07", "dir": "out", "paid": []}]}
RADAR = {"items": [{"id": "r1", "title": "Passport", "date": "2027-03-03", "kind": "paper"}, {"id": "r2", "title": "Car licence", "date": "2026-12-10", "kind": "paper"}]}
REM = [{"id": "m1", "at": NOW_MS + D, "title": "call the bank"}, {"id": "m2", "at": NOW_MS + 3 * D, "title": "dentist appointment"}]
MEM = [{"id": "n2", "kind": "note", "title": "car", "text": "my car is a Kia Cerato 2019, plate 123 ABC", "ts": NOW_MS - 40 * D, "tags": []}]
LISTS = {"lists": [{"id": "L1", "name": "Shopping", "items": [{"id": "i1", "text": "Milk", "done": False}, {"id": "i2", "text": "Eggs", "done": True}], "repeat": {"every": "once"}}]}
SEED = {"ledger.v3": LEDGER, "attune:life:v1": LIFE, "attune:radar:v1": RADAR, "attune:reminders:v1": REM, "attune:memory:v1": MEM, "attune:lists:v1": LISTS}
def init(lang):
    return ("try{localStorage.setItem('attune:start','home');localStorage.setItem('attune:onboarded','1');localStorage.setItem('attune:coach:v1',JSON.stringify({seen:['*']}));"
            "localStorage.setItem('attune:ui:lang',%s);const S=%s;for(const k in S)localStorage.setItem(k,JSON.stringify(S[k]))}catch(e){}") % (json.dumps(lang), json.dumps(SEED))
PAGES = ["home", "money", "timeline", "lists", "radar", "life", "memory", "passwords", "early", "chat"]
BAD = re.compile(r"\bundefined\b|\bNaN\b|\[object |\{(?:p|n|a|w|d|t|who|amount|name)\}")
with sync_playwright() as p:
    br = p.chromium.launch()
    for lang in ("en", "ar"):
        for w in (390, 760, 1366):
            ctx, page = new_page(br, env, errors, legacy_nav=False, desktop=(w, 900) if w > 500 else None, extra_init=init(lang))
            ctx.clock.set_fixed_time(NOW)
            if w <= 500: page.set_viewport_size({"width": w, "height": 844})
            page.goto(env.url); page.wait_for_timeout(2000)
            bad = []
            for m in PAGES:
                page.evaluate("(m) => window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:m}}))", m); page.wait_for_timeout(900)
                r = page.evaluate("""() => { const W = window.innerWidth, txt = document.body.innerText;
                  const wide = [...document.querySelectorAll('body *')].filter(e => { if (!e.offsetParent || e.closest('[data-kept]') || getComputedStyle(e).position === 'fixed') return false;
                    const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > W + 2 || b.left < -2) && !e.closest('[style*="overflow"], .overflow-x-auto, .overflow-x-scroll, .overflow-hidden, [class*="overflow-x"]'); }).slice(0, 3).map(e => (e.dataset.testid || e.tagName) + ':' + Math.round(e.getBoundingClientRect().right));
                  return { sw: document.documentElement.scrollWidth, W, len: txt.trim().length, wide, txt: txt.slice(0, 20000), dir: getComputedStyle(document.body).direction }; }""")
                why = []
                if r["sw"] > r["W"] + 1: why.append("sideways scroll (%d > %d)" % (r["sw"], r["W"]))
                if r["wide"]: why.append("wider than the screen: " + ", ".join(r["wide"]))
                if r["len"] < 40: why.append("a blank page")
                mm = BAD.search(r["txt"])
                if mm: why.append("on screen: «%s»" % r["txt"][max(0, mm.start() - 30): mm.end() + 30].replace("\n", " "))
                if lang == "ar" and r["dir"] != "rtl": why.append("not right-to-left")
                if why: bad.append("%s — %s" % (m, "; ".join(why)))
            for b in bad: print("  WRONG %s %d: %s" % (lang, w, b))
            check(not bad, "%s %d px: every page opens clean (%d pages) %s" % (lang, w, len(PAGES), bad[:2]))
            ctx.close()
    check(not real_errors(errors), "no page errors: %s" % real_errors(errors)[:3])
    br.close()
finish()
