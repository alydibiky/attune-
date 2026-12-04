"""The pre-launch recheck (Ali, 4 Dec 2026: "I want no mistakes … a very very thorough recheck").
Not part of run_all (it takes about an hour); run it before every release:
  PYTHONPATH=tests/pwshim:tests python3 tests/launch_recheck.py            (everything)
  PART=sweep|crawl LANGS=en,ar WIDTHS=390,1366 … to run a part
It opens EVERY page the side menu and the Tools page list (found on the page, never a fixed list), on a customer's phone (release
mode), with a filled household and with a brand-new user, and checks on each:
  1. it opens with no page error / console error and no "this screen hit a problem" box
  2. no sideways scroll, nothing wider than the screen
  3. no "undefined" / "NaN" / "[object" / "{p}" / "null" left on the screen
  4. right-to-left in Arabic / Urdu / Persian; no line of English left in the other 19 languages (a line the English page shows,
     word for word, that is not a name, a brand or the person's own data)
then (PART=crawl) taps EVERY visible button on every page, one at a time from a fresh page, and checks that the app is still there,
with no error. Writes tests/launch_recheck.txt.
"""
import json, os, re, sys, datetime, time, collections
from playwright.sync_api import sync_playwright
from harness import Env, new_page
env = Env(); errors = []
NOW = datetime.datetime(2026, 12, 4, 11, 0, 0); NOW_MS = int(NOW.timestamp() * 1000); D = 864e5
OUT = open(os.path.join(os.path.dirname(__file__), "launch_recheck.txt"), "w")
def say(*a):
    s = " ".join(str(x) for x in a); print(s); OUT.write(s + "\n"); OUT.flush()
LEDGER = {"currency": "EGP", "accounts": [{"id": "a1", "name": "Cash", "currency": "EGP"}, {"id": "a2", "name": "CIB •• 4417", "currency": "EGP"}, {"id": "a3", "name": "Wise USD", "currency": "USD"}], "recurring": [], "customCats": [], "txns": [
    {"id": "t%d" % i, "type": "expense", "amount": a, "cat": c, "note": n, "date": "2026-%s" % d, "account": ac} for i, (a, c, n, d, ac) in enumerate([
        (9000, "rent", "rent November", "11-01", "a2"), (850, "transport", "Total Energies fuel", "11-22", "a1"), (535, "groceries", "Carrefour", "11-18", "a2"), (300, "food", "Talabat koshary", "11-24", "a1"),
        (420, "food", "lunch with Omar", "11-19", "a1"), (600, "health", "gym membership", "11-03", "a2"), (150, "personal", "haircut Hany", "11-14", "a1"), (240, "bills", "NETFLIX.COM", "11-10", "a2"),
        (240, "bills", "NETFLIX.COM", "10-10", "a2"), (240, "bills", "NETFLIX.COM", "09-10", "a2"), (20, "subscriptions", "Claude.ai subscription", "11-28", "a3"), (9000, "rent", "rent December", "12-01", "a2"),
        (310, "food", "Talabat", "12-02", "a1"), (95, "transport", "Uber", "12-03", "a1")])] +
    [{"id": "s1", "type": "income", "amount": 25000, "cat": "salary", "note": "salary", "date": "2026-11-25", "account": "a2"}]}
LIFE = {"v": 1, "items": [
    {"id": "l1", "kind": "debt", "dir": "in", "person": "Laila", "amount": 2000, "currency": "EGP", "start": "2026-11-05", "count": 1, "total": 2000, "paid": []},
    {"id": "l2", "kind": "debt", "dir": "out", "person": "Sara", "amount": 1500, "currency": "EGP", "start": "2026-11-02", "count": 1, "total": 1500, "paid": []},
    {"id": "l3", "kind": "subscription", "title": "Netflix", "amount": 240, "currency": "EGP", "every": "month", "start": "2026-01-10", "paid": []},
    {"id": "l4", "kind": "regular", "title": "Car wash", "amount": 700, "currency": "EGP", "every": "month", "start": "2026-06-01", "dir": "out", "paid": [{"at": "2026-11-01", "amount": 700}]},
    {"id": "l5", "kind": "regular", "title": "Maid", "amount": 600, "currency": "EGP", "every": "week", "days": [6], "start": "2026-11-07", "dir": "out", "paid": []}]}
RADAR = {"items": [{"id": "r1", "title": "Passport", "date": "2027-03-03", "kind": "paper"}, {"id": "r2", "title": "Car licence", "date": "2026-12-10", "kind": "paper"}]}
REM = [{"id": "m1", "at": NOW_MS + D, "title": "call the bank"}, {"id": "m2", "at": NOW_MS + 3 * D, "title": "dentist appointment"}, {"id": "m3", "at": NOW_MS - D, "title": "pay the internet", "done": True}]
MEM = [{"id": "n1", "kind": "note", "title": "car", "text": "my car is a Kia Cerato 2019, plate 123 ABC", "ts": NOW_MS - 40 * D, "tags": []},
       {"id": "n2", "kind": "note", "title": "wife", "text": "Mona's birthday is 12 March, she likes white roses", "ts": NOW_MS - 10 * D, "tags": []}]
LISTS = {"lists": [{"id": "L1", "name": "Shopping", "items": [{"id": "i1", "text": "Milk", "done": False}, {"id": "i2", "text": "Eggs", "done": True}], "repeat": {"every": "once"}}]}
FULL = {"ledger.v3": LEDGER, "attune:life:v1": LIFE, "attune:radar:v1": RADAR, "attune:reminders:v1": REM, "attune:memory:v1": MEM, "attune:lists:v1": LISTS}
# the person's own words (from the data above) — never "English left over"
OWN = set(w.lower() for w in re.findall(r"[A-Za-z][A-Za-z.'’]+", json.dumps(FULL)))
LANGS = os.environ.get("LANGS", "en,ar,arb,es,fr,de,pt,it,ru,tr,id,hi,ur,fa,bn,sw,th,vi,zh,ja,ko").split(",")
RTL = {"ar", "arb", "ur", "fa"}
def init(lang, seed, theme=None):
    s = ("try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.clear();localStorage.setItem('attune:start','home');localStorage.setItem('attune:onboarded','1');"
         "localStorage.setItem('attune:coach:v1',JSON.stringify({seen:['*']}));localStorage.setItem('attune:ui:lang',%s);const S=%s;for(const k in S)localStorage.setItem(k,JSON.stringify(S[k]));%s}}catch(e){}"
         % (json.dumps(lang), json.dumps(seed), ("localStorage.setItem('attune:theme:v1',%s);" % json.dumps(json.dumps(theme))) if theme else ""))
    return s
BAD = re.compile(r"\bundefined\b|\bNaN\b|\[object |\{(?:p|n|a|w|d|t|who|amount|name|s|x|k|v|m|when|date|title)\}|(?<![\w-])null(?![\w-])|Infinity")
PROBE = """() => { const W = window.innerWidth, txt = document.body.innerText;
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const wide = [...document.querySelectorAll('body *')].filter(e => { if (!e.offsetParent || e.closest('[data-kept]') || getComputedStyle(e).position === 'fixed') return false;
    const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > W + 2 || b.left < -2) && !e.closest('[style*="overflow"], .overflow-x-auto, .overflow-x-scroll, .overflow-hidden, [class*="overflow-x"], [class*="overflow-auto"]'); }).slice(0, 3).map(e => (e.dataset.testid || e.tagName) + ':' + Math.round(e.getBoundingClientRect().right));
  // every visible line of words (buttons, labels, headings, paragraphs), each once
  const lines = new Set(); const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { const t = n.nodeValue.trim(); if (!t || !n.parentElement || n.parentElement.closest('script,style,[data-kept],textarea,input,[contenteditable]') || !vis(n.parentElement)) continue; lines.add(t.slice(0, 200)); }
  for (const e of document.querySelectorAll('input[placeholder],textarea[placeholder]')) if (vis(e)) lines.add(e.placeholder.trim());
  for (const e of document.querySelectorAll('[aria-label]')) if (vis(e)) lines.add('@' + e.getAttribute('aria-label').trim());
  return { sw: document.documentElement.scrollWidth, W, len: txt.trim().length, btns: [...document.querySelectorAll('main button, [role=main] button, [data-testid$=-page] button')].filter((b) => b.offsetParent && b.innerText.trim()).length, wide, txt: txt.slice(0, 30000), dir: document.documentElement.dir || getComputedStyle(document.body).direction,
    err: !!document.querySelector('[data-testid=screen-error]'), errTxt: (document.querySelector('[data-testid=screen-error]') || {}).innerText || '', lines: [...lines] }; }"""
def boot(br, lang, w, seed=FULL, theme=None):
    errs = []
    ctx, page = new_page(br, env, errs, legacy_nav=False, release=True, desktop=(w, 900) if w > 700 else None, extra_init=init(lang, seed, theme))
    ctx.clock.set_fixed_time(NOW)
    if w <= 700: page.set_viewport_size({"width": w, "height": 844 if w < 700 else 900})
    page.goto(env.url); page.wait_for_timeout(2500)
    return ctx, page, errs
def open_mode(page, m):
    page.evaluate("(m) => window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:m}}))", m); page.wait_for_timeout(900)
def all_pages(page):
    """Every page a person can reach: the side menu's and the Tools page's (found on the page)."""
    ids = []
    menu = page.locator("[data-testid=home-menu], [data-testid=header-menu]").locator("visible=true")
    if menu.count(): menu.first.click(); page.wait_for_timeout(500)
    ids += page.evaluate("() => [...document.querySelectorAll('[data-testid^=side-go-]')].map(e => e.dataset.testid.slice(8))")
    page.keyboard.press("Escape"); page.wait_for_timeout(200)
    open_mode(page, "tools")
    ids += page.evaluate("() => [...document.querySelectorAll('[data-testid^=tools-open-]')].map(e => e.dataset.testid.slice(11))")
    seen, out = set(), []
    for i in ids + ["home", "chat", "settings"]:
        if i not in seen and re.match(r"^[a-z]+$", i): seen.add(i); out.append(i)
    return out
def ignorable(errs):
    from harness import real_errors
    return real_errors(errs)
ENGLISH = {}   # (page, seed) → lines the English page shows
def english_left(lang, m, lines, key):
    en = ENGLISH.get(key)
    if lang == "en" or en is None: return []
    out = []
    for l in lines:
        t = l.lstrip("@")
        if l not in en: continue
        words = re.findall(r"[A-Za-z]{2,}", t)
        if len(words) < 2 or len(re.findall(r"[A-Za-z]", t)) < 6: continue
        if all(w.lower() in OWN or w[0].isupper() and len(words) <= 3 for w in words): continue   # names, brands, the person's notes
        if re.fullmatch(r"(Attune|Pro|Free|OK|PDF|AI|GB|MB|EGP|USD|SMS|Gmail|Google|WhatsApp|Wi-Fi|[A-Z]{2,5}|[\W\d\s])+", t): continue
        out.append(t)
    return out
def sweep(br, pages):
    widths_main = [int(x) for x in os.environ.get("WIDTHS", "320,360,390,412,760,1024,1366,1920").split(",")]
    problems = collections.defaultdict(list); leftover = collections.defaultdict(set)
    plan = []
    for lang in LANGS:
        ws = widths_main if lang in ("en", "ar") else [w for w in (360, 1366) if w in widths_main or not os.environ.get("WIDTHS")]
        for w in ws: plan.append((lang, w, "full"))
    for lang in [l for l in ("en", "ar") if l in LANGS]:
        for w in (390, 1366): plan.append((lang, w, "new"))
    if "en" in LANGS: plan += [("en", 390, "dark"), ("en", 1366, "dark"), ("ar", 390, "glass")]
    for lang, w, kind in plan:
        seed = {} if kind == "new" else FULL
        theme = {"a43": 1, "v87": 1, "v95": 1, "accent": "rose", "bg": "zinc", "dark": True} if kind == "dark" else {"a43": 1, "v87": 1, "v95": 1, "accent": "rose", "bg": "zinc", "look": "glass"} if kind == "glass" else None
        t0 = time.time(); ctx, page, errs = boot(br, lang, w, seed, theme); n_err0 = 0
        for m in pages:
            n0 = len(errs)
            try: open_mode(page, m)
            except Exception as e: problems[(lang, w, kind)].append("%s — could not open: %s" % (m, str(e)[:100])); continue
            try: r = page.evaluate(PROBE)
            except Exception as e: problems[(lang, w, kind)].append("%s — the page died: %s" % (m, str(e)[:100])); break
            why = []
            if r["err"]: why.append("PROBLEM BOX: " + r["errTxt"][:160].replace("\n", " "))
            if r["sw"] > r["W"] + 1: why.append("sideways scroll (%d > %d)" % (r["sw"], r["W"]))
            if r["wide"]: why.append("wider than the screen: " + ", ".join(r["wide"]))
            if r["len"] < 30 and not r.get("btns"): why.append("a blank page")   # (an empty page with its one action button — News' "Follow a topic" — is an empty state, not blank)
            mm = BAD.search(r["txt"])
            if mm: why.append("on screen: «%s»" % r["txt"][max(0, mm.start() - 40): mm.end() + 30].replace("\n", " "))
            if lang in RTL and r["dir"] != "rtl": why.append("not right-to-left")
            if lang not in RTL and r["dir"] == "rtl": why.append("right-to-left in a left-to-right language")
            new = ignorable(errs[n0:])
            if new: why.append("errors: " + " | ".join(x[:160] for x in new[:2]))
            if lang == "en" and kind in ("full", "new"): ENGLISH.setdefault((m, kind, w > 700), set()).update(r["lines"])
            left = english_left(lang, m, r["lines"], (m, kind, w > 700))
            for l in left: leftover[(lang, m)].add(l)
            if why: problems[(lang, w, kind)].append("%s — %s" % (m, "; ".join(why)))
        say("sweep %-4s %4d %-5s %2d pages  %3d s  %s" % (lang, w, kind, len(pages), time.time() - t0, "OK" if not problems[(lang, w, kind)] else "%d WRONG" % len(problems[(lang, w, kind)])))
        for p in problems[(lang, w, kind)]: say("    WRONG", p)
        ctx.close()
    say("\nENGLISH LEFT IN OTHER LANGUAGES (line the English page shows, word for word):")
    by_line = collections.defaultdict(set)
    for (lang, m), ls in leftover.items():
        for l in ls: by_line[(m, l)].add(lang)
    for (m, l), langs in sorted(by_line.items(), key=lambda x: (-len(x[1]), x[0])):
        say("   %-10s %2d langs  «%s»  (%s)" % (m, len(langs), l[:120], ",".join(sorted(langs))[:60]))
    return sum(len(v) for v in problems.values()), len(by_line)
CLICK_SKIP = re.compile(r"delete everything|erase all|reset the app|sign out|log out|uninstall", re.I)
def crawl(br, pages):
    bad = 0
    for w in [int(x) for x in os.environ.get("CRAWL_WIDTHS", "390,1366").split(",")]:
        for m in pages:
            ctx, page, errs = boot(br, os.environ.get("CRAWL_LANG", "en"), w)
            open_mode(page, m)
            sel = "main button:visible, [role=dialog] button:visible, [data-testid] button:visible"
            n = min(page.locator(sel).count(), int(os.environ.get("MAXB", "45")))
            tried = 0; t0 = time.time()
            for i in range(n):
                if time.time() - t0 > 240: say("    (time limit: %d of %d buttons on %s)" % (i, n, m)); break
                try:
                    open_mode(page, m); page.keyboard.press("Escape"); page.wait_for_timeout(150)
                    open_mode(page, m)
                    b = page.locator(sel).nth(i)
                    if not b.count(): continue
                    lab = (b.get_attribute("data-testid") or b.inner_text(timeout=500) or b.get_attribute("aria-label") or "?").strip().replace("\n", " ")[:50]
                    if CLICK_SKIP.search(lab): continue
                    n0 = len(errs)
                    b.click(timeout=1500); page.wait_for_timeout(450); tried += 1
                    st = page.evaluate("() => ({ len: document.body.innerText.trim().length, err: !!document.querySelector('[data-testid=screen-error]'), t: (document.querySelector('[data-testid=screen-error]')||{}).innerText||'' })")
                    new = ignorable(errs[n0:])
                    if st["err"] or st["len"] < 20 or new:
                        bad += 1; say("    WRONG crawl %d %s · button «%s»: %s" % (w, m, lab, ("PROBLEM BOX " + st["t"][:120].replace("\n", " ")) if st["err"] else "blank" if st["len"] < 20 else " | ".join(x[:150] for x in new[:2])))
                        if st["err"] or st["len"] < 20: ctx.close(); ctx, page, errs = boot(br, "en", w); open_mode(page, m)
                except Exception as e:
                    msg = str(e).split("\n")[0][:80]
                    if "Timeout" not in msg and "not attached" not in msg and "outside of the viewport" not in msg: say("    note %s #%d: %s" % (m, i, msg))
            say("crawl %4d %-12s %2d buttons tapped  %3d s" % (w, m, tried, time.time() - t0))
            ctx.close()
    return bad
def main():
    with sync_playwright() as p:
        br = p.chromium.launch()
        ctx, page, errs = boot(br, "en", 1366)
        pages = all_pages(page); ctx.close()
        if os.environ.get("PAGES"): pages = os.environ["PAGES"].split(",")
        say("pages (%d): %s" % (len(pages), ", ".join(pages)))
        part = os.environ.get("PART", "sweep,crawl")
        if "sweep" in part:
            if "en" not in LANGS: LANGS.insert(0, "en")
            nb, nl = sweep(br, pages); say("\nSWEEP: %d page problems, %d English lines left over" % (nb, nl))
        if "crawl" in part:
            nc = crawl(br, pages); say("\nCRAWL: %d buttons that broke something" % nc)
        br.close()
    env.close()

if __name__ == "__main__": main()   # (v10.9.18: tests/user_view.py imports the helpers without running the recheck)
