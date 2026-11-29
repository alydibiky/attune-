"""REPAIR P0 — the sentence bank through the REAL Chat (not the modules alone): the D3 work showed a sentence the shared reader answered
right while Chat's old money table answered first on the screen. Every sentence of tests/chatbank/bank.json (from tests/chatbank/sentences.mjs: node tests/chatbank/dump.mjs > tests/chatbank/bank.json) is typed into the Chat box of the
app at a phone (390) and a computer (1366) with the standard household below; the answer on the screen (or what changed in the stores, for
an order) is checked. Prints one line per wrong sentence and writes tests/chatbank/out-<w>.md.
  PYTHONPATH=tests/pwshim:tests python3 tests/e2e_v10913bank.py
"""
import json, os, re, datetime
from playwright.sync_api import sync_playwright
from harness import Env, new_page, check, real_errors, finish
HERE = os.path.dirname(os.path.abspath(__file__))
BANK = json.load(open(os.path.join(HERE, "chatbank", "bank.json"), encoding="utf-8"))
env = Env(); errors = []
NOW = datetime.datetime(2026, 11, 26, 15, 0, 0)
NOW_MS = int(NOW.timestamp() * 1000); D = 864e5
LEDGER = {"currency": "EGP", "accounts": [{"id": "a1", "name": "Cash", "currency": "EGP"}], "recurring": [], "customCats": [], "txns": [
    {"id": "t1", "type": "expense", "amount": 9000, "cat": "rent", "note": "rent November", "date": "2026-11-01", "account": "a1"},
    {"id": "t2", "type": "expense", "amount": 850, "cat": "transport", "note": "Total Energies fuel", "date": "2026-11-22", "account": "a1"},
    {"id": "t5", "type": "expense", "amount": 535, "cat": "groceries", "note": "Carrefour", "date": "2026-11-18", "account": "a1"},
    {"id": "t6", "type": "expense", "amount": 300, "cat": "food", "note": "Talabat koshary", "date": "2026-11-24", "account": "a1"},
    {"id": "t6b", "type": "expense", "amount": 420, "cat": "food", "note": "lunch with Omar", "date": "2026-11-19", "account": "a1"},
    {"id": "t7", "type": "expense", "amount": 600, "cat": "health", "note": "gym membership", "date": "2026-11-03", "account": "a1"},
    {"id": "t7b", "type": "expense", "amount": 150, "cat": "personal", "note": "haircut Hany", "date": "2026-11-14", "account": "a1"},
    {"id": "t8", "type": "income", "amount": 25000, "cat": "salary", "note": "salary", "date": "2026-11-25", "account": "a1"},
    {"id": "t9", "type": "expense", "amount": 240, "cat": "bills", "note": "NETFLIX.COM", "date": "2026-11-10", "account": "a1"}]}
LIFE = {"v": 1, "items": [
    {"id": "l1", "kind": "debt", "dir": "in", "person": "Laila", "amount": 2000, "currency": "EGP", "start": "2026-11-05", "created": NOW_MS - 21 * D},
    {"id": "l2", "kind": "debt", "dir": "out", "person": "Sara", "amount": 1500, "currency": "EGP", "start": "2026-11-02", "created": NOW_MS - 24 * D},
    {"id": "l4", "kind": "debt", "dir": "in", "person": "Ahmed", "amount": 700, "currency": "EGP", "start": "2026-11-12", "created": NOW_MS - 14 * D},
    {"id": "l3", "kind": "subscription", "title": "Netflix", "amount": 240, "currency": "EGP", "every": "month", "start": "2026-01-10"}]}
RADAR = {"items": [{"id": "r1", "title": "Passport", "date": "2027-03-03", "kind": "paper"}, {"id": "r2", "title": "Car licence", "date": "2026-12-10", "kind": "paper"}]}
REM = [{"id": "m1", "at": NOW_MS + D - 3 * 3600e3, "title": "call the bank"}, {"id": "m2", "at": NOW_MS + 3 * D, "title": "dentist appointment"}]
MEM = [{"id": "n2", "kind": "note", "text": "my car is a Kia Cerato 2019, plate 123 ABC", "ts": NOW_MS - 40 * D},
       {"id": "n4", "kind": "note", "text": "my barber is Hany, Street 9 Maadi", "ts": NOW_MS - 60 * D},
       {"id": "n6", "kind": "note", "text": "wife's size: M, shoes 38", "ts": NOW_MS - 20 * D}]
SEED = {"ledger.v3": LEDGER, "attune:life:v1": LIFE, "attune:radar:v1": RADAR, "attune:reminders:v1": REM, "attune:memory:v1": MEM}
INIT = ("try{localStorage.setItem('attune:start','home');localStorage.setItem('attune:onboarded','1');localStorage.setItem('attune:coach:v1',JSON.stringify({seen:['*']}));"
        "const S=%s;for(const k in S)localStorage.setItem(k,JSON.stringify(S[k]))}catch(e){}\n"
        "(() => { function w(){ const N = window.AttuneNative; if (!N || !window.__mock) return setTimeout(w, 5);"
        " window.__mock.engine = { ...window.__mock.engine, state: 'ready', modelId: 'test-model' };"
        " window.dispatchEvent(new CustomEvent('attune-engine', { detail: { ...window.__mock.engine } })); } w(); })();") % json.dumps(SEED)

def to_chat(page):
    page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'chat'}}))"); page.wait_for_selector("textarea:visible", timeout=15000); page.wait_for_timeout(250)

VIA = __import__("os").environ.get("BANK_VIA", "chat,home").split(",")   # REPAIR P2: the same sentences through Chat AND Home's box
def to_box(page, via):
    if via == "home":
        page.evaluate("window.dispatchEvent(new CustomEvent('attune-open',{detail:{mode:'home'}}))"); page.wait_for_timeout(500)
    else: to_chat(page)
def ask(page, text, wait=1600, via="chat"):
    if via == "home":
        page.evaluate("() => { window.__mock.bodies = []; window.__mock.fakeQueue = ['(the model)']; }")
        before = __import__("collections").Counter(page.locator("body").inner_text().split("\n"))   # (only what appears after sending is the answer — the computer Home shows its own month numbers beside it)
        box = page.locator("[data-testid=home-box] textarea:visible, [data-testid=home-ask]:visible, [data-testid=home-ask] textarea:visible").first   # (the computer Home: home-ask)
        box.fill(text); page.wait_for_timeout(120); page.locator("[data-testid=home-send]:visible").first.click(); page.wait_for_timeout(wait + 600)   # (Enter does not send on a phone)
        body = page.locator("body").inner_text(); i = body.rfind(text)
        t = body[i + len(text):] if i >= 0 else body[-1200:]
        seen = __import__("collections").Counter(); keep = []
        for l in t.split("\n"):
            seen[l] += 1
            if seen[l] > before.get(l, 0): keep.append(l)   # (a line is new when it shows more often than before — "Sara 1,500" on the People card AND in the answer)
        t = "\n".join(keep)
        return t.split("Attune is AI and can make mistakes")[0], page.evaluate("window.__mock.bodies.filter(x => x.max_tokens > 8).length")
    page.evaluate("() => { window.__mock.bodies = []; window.__mock.fakeQueue = ['(the model)']; }")
    n0 = page.locator("[data-testid=chat-answer]").count()
    page.locator("textarea:visible").fill(text); page.locator("button[title='Send']:visible, button[title='ابعت']:visible").first.click()
    page.wait_for_timeout(wait)
    # (Attune's own answers are cards, not the model's chat-answer bubble: the text after the question as it shows on the screen)
    body = page.locator("body").inner_text()
    i = body.rfind(text)
    t = body[i + len(text):] if i >= 0 else ""
    t = t.split("Attune is AI and can make mistakes")[0]
    return t, page.evaluate("window.__mock.bodies.filter(x => x.max_tokens > 8).length")

CONFIRM = r"^(Set reminder|Save it|Watch it|Save and remind me|Save|Add|Add to list|Log it|Yes|Confirm|OK|احفظ|ضيف|أيوه|تمام|سجّل|Remove|Delete|Cancel it|Cancel the reminder)$"
def confirm(page):
    """An order shows a card that waits for the person's tap (Set reminder / Save it / Watch it …): tap its main button, and when that
    opens a page with the item filled in (People & plans, Dates & papers), tap that page's save too — as a person would."""
    done = []
    for _ in range(2):
        btns = [b for b in page.locator("button:visible").all() if re.match(CONFIRM, (b.inner_text() or "").strip(), re.I) and (b.inner_text() or "").strip().lower() != "cancel"]
        if not btns: break
        b = btns[-1]; done.append(b.inner_text().strip()); b.click(); page.wait_for_timeout(900)
    if done and not re.match(r"^(Save|Set reminder|Save and remind me)$", done[-1], re.I):
        done.append("[then: %s]" % " / ".join((x.inner_text() or "").strip()[:20] for x in page.locator("main button:visible").all()[:14]))
    return " → ".join(done) or "(no main button)"

def has(text, pat):   # "a|b" = either; amounts with or without the comma
    return any(re.search(re.escape(p).replace(",", ",?"), text, re.I) for p in pat.split("|"))

def reg(x):
    return re.compile(x["re"], re.I if "i" in x.get("fl", "") else 0) if isinstance(x, dict) and "re" in x else None

def stores(page):
    return page.evaluate("() => { const j = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch (e) { return null } };"
                         " return { ledger: j('ledger.v3'), life: j('attune:life:v1'), rem: j('attune:reminders:v1'), lists: j('attune:lists:v1'), radar: j('attune:radar:v1') } }")

def did(before, after, does):
    why = []
    new_tx = [t for t in (after["ledger"] or {}).get("txns", []) if t["id"] not in {x["id"] for x in (before["ledger"] or {}).get("txns", [])}]
    rem_txt = json.dumps(after["rem"] or [], ensure_ascii=False); rem0 = json.dumps(before["rem"] or [], ensure_ascii=False)
    life_new = [c for c in (after["life"] or {}).get("items", []) if c.get("id") not in {x.get("id") for x in (before["life"] or {}).get("items", [])}]
    for k, v in does.items():
        if k == "money":
            ok = any(abs(t.get("amount", 0) - v["amount"]) < 0.01 and t.get("type", "expense") == v.get("type", "expense") for t in new_tx)
            if not ok: why.append("money %s %s not added (new: %s)" % (v.get("type", "expense"), v["amount"], [(t.get("type"), t.get("amount"), t.get("note")) for t in new_tx]))
        elif k == "reminder":
            if not reg(v).search(rem_txt) or rem_txt == rem0: why.append("no reminder matching /%s/" % v["re"])
        elif k == "reminderGone":
            if reg(v).search(rem_txt) and json.loads(rem_txt) and any(reg(v).search(json.dumps(r, ensure_ascii=False)) and not r.get("done") and not r.get("del") for r in json.loads(rem_txt)): why.append("the reminder is still there")
        elif k == "list":
            if not reg(v).search(json.dumps(after["lists"] or {}, ensure_ascii=False)): why.append("not on a list")
        elif k == "owed":
            ok = any(c.get("kind") == "debt" and reg(v["person"]).search(c.get("person", "")) and abs(c.get("amount", 0) - v["amount"]) < 0.01 for c in life_new)
            if not ok: why.append("no debt %s %s (new: %s)" % (v["person"]["re"], v["amount"], [(c.get("kind"), c.get("person"), c.get("amount")) for c in life_new]))
        elif k == "repeat":
            ok = any(reg(v["title"]).search(json.dumps(c, ensure_ascii=False)) and c.get("every") for c in life_new) or any(reg(v["title"]).search(json.dumps(r, ensure_ascii=False)) for r in ((after["ledger"] or {}).get("recurring") or []))
            if not ok: why.append("no repeat for /%s/" % v["title"]["re"])
        elif k == "noRepeat":
            if any(reg(v).search(json.dumps(c, ensure_ascii=False)) and c.get("every") for c in life_new): why.append("made a repeat of a one-off")
        elif k == "date":
            if not reg(v).search(json.dumps(after["radar"] or {}, ensure_ascii=False)) or json.dumps(after["radar"]) == json.dumps(before["radar"]): why.append("no date in Dates & papers")
    return why

with sync_playwright() as p:
    br = p.chromium.launch()
    for via, w in [(v, w) for v in VIA for w in (390, 1366)]:
        wrong = []
        ctx, page = new_page(br, env, errors, legacy_nav=False, desktop=(w, 900) if w > 500 else None, extra_init=INIT)
        ctx.clock.set_fixed_time(NOW)
        if w < 500: page.set_viewport_size({"width": w, "height": 844})
        page.goto(env.url); page.wait_for_timeout(1800); to_box(page, via)
        for c in BANK:
            q = c["q"]
            if c["kind"] == "do":
                page.reload(); page.wait_for_timeout(1500); to_box(page, via)   # (a clean page: never a button left from an earlier answer)
                b = stores(page); text, asked = ask(page, q, 2200, via); tapped = confirm(page); a = stores(page)
                why = did(b, a, c["does"])
                if why and tapped: why.append("tapped «%s»" % tapped)
            else:
                text, asked = ask(page, q, 1600, via)
                why = ["missing «%s»" % s for s in c.get("say", []) if not has(text, s)] + ["says «%s»" % s for s in c.get("not", []) if has(text, s)]
                if c["kind"] == "mine" and asked and not why: pass   # (the model may add words; the code's answer is what is checked)
            if why: wrong.append((q, why, text.replace("\n", " ")[:160]))
            page.keyboard.press("Escape"); to_box(page, via)
        out = os.path.join(HERE, "chatbank", "out-%s-%d.md" % (via, w))
        with open(out, "w", encoding="utf-8") as f:
            f.write("# The sentence bank through the real %s, %d px — %d of %d right\n\n" % (via, w, len(BANK) - len(wrong), len(BANK)))
            for q, why, t in wrong: f.write("- **%s** — %s\n  - on the screen: %s\n" % (q, "; ".join(why), t))
        for q, why, t in wrong: print("  WRONG %s %d: %s — %s | %s" % (via, w, q, "; ".join(why), t[:110]))
        check(not wrong, "%s %d: the sentence bank in the real %s — %d of %d right (%s)" % (via, w, via, len(BANK) - len(wrong), len(BANK), out))
        ctx.close()
    check(not real_errors(errors), "no page errors: %s" % real_errors(errors)[:2])
    br.close()
finish()
