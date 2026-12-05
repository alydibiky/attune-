"""Shared set-up for the v5 browser tests.

Starts the real desktop llama-server (tiny model), serves the built page, and
provides the stand-in for window.AttuneNative. The stand-in is the v4 one
(read straight out of e2e_v4.py, so the two can never drift apart) plus the
v5 bridge calls: saveFile, stash*, notify/alarms/calendar/intents, bench.
"""
import os, re, sys, time, signal, subprocess, threading, functools, http.server, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(HERE, "..", "app", "src", "main", "assets", "www")
ENGINE_PORT = int(os.environ.get("ATTUNE_ENGINE_PORT", "18791"))
PAGE_PORT = int(os.environ.get("ATTUNE_PAGE_PORT", "8766"))
fails = []

def check(ok, what):
    print(("PASS " if ok else "FAIL ") + what, flush=True)
    if not ok: fails.append(what)

def _v4_mock():
    src = open(os.path.join(HERE, "e2e_v4.py"), encoding="utf-8").read()
    m = re.search(r'MOCK = r"""(.*?)""" % ENGINE_PORT', src, re.S)
    return m.group(1) % ENGINE_PORT

V5_EXTRA = r"""
(() => {
  const N = window.AttuneNative, S = window.__mock;
  const R = (id, o) => setTimeout(() => window.__attuneNative.resolve(id, JSON.stringify(o)), 0);
  const J = (id, m) => setTimeout(() => window.__attuneNative.reject(id, m), 0);
  S.files = {}; S.stash = {}; S.intents = []; S.notes = [];
  N.saveFile = (id, arg) => { const a = JSON.parse(arg); if (S.cancelSave) return J(id, "Cancelled"); S.files[a.name] = a.text; S.lastSaved = a; R(id, { ok: true, name: a.name }); };
  // The real stash is a file in the app's private folder, so it survives a reload.
  N.stashPut = (n, t) => { sessionStorage.setItem("mockstash:" + n, t); return true; };
  N.stashGet = (n) => sessionStorage.getItem("mockstash:" + n) || "";
  N.stashDel = (n) => { sessionStorage.removeItem("mockstash:" + n); return true; };
  // reminders & phone actions
  N.schedule = (json) => { const a = JSON.parse(json); if (/^(trial-|daily-morning)/.test(a.id || "")) { (S.sys = S.sys || []).push(a); return JSON.stringify({ ok: true, id: a.id }); } S.notes.push(a); return JSON.stringify({ ok: true, id: a.id }); };   // v8.7: the app's own notes (trial, morning card) apart from the person's reminders
  N.unschedule = (id) => { S.notes = S.notes.filter((n) => n.id !== id); return true; };
  N.scheduled = () => JSON.stringify(S.notes);
  N.intent = (json) => { const a = JSON.parse(json); S.intents.push(a); return JSON.stringify({ ok: true }); };
  N.canExact = () => !S.inexact;
  N.notifyAllowed = () => true;
  N.askNotifications = () => { S.askedNotify = true; };
  N.askExact = () => { S.askedExact = true; };
  // Grammar-constrained requests (reminders & actions): recorded, and answered
  // with S.fakeJson when a test wants a fixed reading; otherwise the real engine.
  N.setTextZoom = (z) => { S.textZoom = z; };
  S.doctor = { model: "Qwen3.5 4B · Q4_K_M", modelGB: 2.7, ramGB: 12, availRamGB: 6.1, cores: 8, bigCores: 8, genThreads: 4, thermal: 0,
               powerSave: false, cpu: "NEON · dotprod · int8 matmul · KleidiAI", gpu: "", settings: "context 16384 · weights in RAM", buffers: "CPU model buffer size = 2700 MiB" };
  N.doctor = () => JSON.stringify(S.doctor);
  S.chatCancel = {};
  const c0 = N.cancel; N.cancel = (id) => { S.chatCancel[id] = true; S.cancelled = (S.cancelled || 0) + 1; if (c0) c0(id); };
  const realChat = N.chat;
  N.chat = (id, body) => {
    const b = JSON.parse(body);
    S.bodies = (S.bodies || []).concat([b]);
    // A queue of fixed answers (the Code workbench's write → fix rounds), streamed in pieces.
    if (S.fakeQueue && S.fakeQueue.length && S.fakeQueue[0] === "__STOPPED__" && !(b.max_tokens <= 2)) { S.fakeQueue.shift(); setTimeout(() => J(id, "Stopped"), 20); return; }
    if (S.fakeQueue && S.fakeQueue.length && !(b.max_tokens <= 2)) { const t = S.fakeQueue.shift(); let i = 0;
      const tick = () => { if (i < t.length) { if (S.chatCancel && S.chatCancel[id]) return J(id, "Stopped"); window.__attuneNative.delta(id, t.slice(i, i + 40), ""); i += 40; setTimeout(tick, S.slowQueue || 5); }
        else R(id, { content: t, reasoning: "", timings: { predicted_per_second: 42.0 }, usage: S.fakeTokens ? { completion_tokens: S.fakeTokens === "max" ? b.max_tokens : S.fakeTokens } : {} }); };
      setTimeout(tick, 20); return; }
    if (S.fakeTps && b.stream && S.fake) { const t = S.fake; setTimeout(() => { window.__attuneNative.delta(id, t, ""); R(id, { content: t, reasoning: "", timings: { predicted_per_second: S.fakeTps }, usage: {} }); }, 30); return; }
    if (b.grammar) { S.grammarBodies = (S.grammarBodies || []).concat([b]);
      if (S.fakeJson) { const t = JSON.stringify(S.fakeJson); setTimeout(() => { window.__attuneNative.delta(id, t, ""); R(id, { content: t }); }, 30); return; } }
    return realChat(id, body);
  };
  // engine speed (Engine → Speed)
  S.speed = { gpuBuilt: true, gpu: false, gpuName: "", gpuNote: "", draft: false, draftInstalled: false, draftLabel: null,
              draftActive: false, draftFits: true, activeLabel: "Qwen3.5 4B",
              mtpMode: "auto", mtpHas: true, mtpActive: true, mtpFailed: false };
  N.speed = () => JSON.stringify(S.speed);
  N.setSpeed = (id, arg) => { const a = JSON.parse(arg); S.setSpeedCalls = (S.setSpeedCalls || []).concat([a]);
    if ("gpu" in a) { if (a.gpu && S.gpuFails) { S.speed.gpu = false; S.speed.gpuName = ""; S.speed.gpuNote = "The model would not load on the GPU, so Attune switched back to the CPU."; }
                      else { S.speed.gpu = a.gpu; S.speed.gpuName = a.gpu ? "QUALCOMM Adreno(TM) 840" : ""; S.speed.gpuNote = ""; } }
    if ("draft" in a) S.speed.draft = a.draft;
    if ("mtp" in a) { S.speed.mtpMode = a.mtp; S.speed.mtpActive = S.speed.mtpHas && a.mtp !== "off"; }
    if ("fastCpu" in a) { S.speed.fastCpu = a.fastCpu; S.speed.fastBackend = a.fastCpu ? "CPU" : "GPU"; S.speed.fastNote = ""; }
    S.speed.draftActive = S.speed.draft && S.speed.draftInstalled;
    setTimeout(() => R(id, { ok: true, speed: S.speed }), 80); };
  const realInstall = N.install;
  N.install = (id, arg) => { const a = JSON.parse(arg);
    if (!a.draft) return realInstall(id, arg);
    S.draftInstall = a;
    setTimeout(() => { window.__attuneNative.progress(id, 50, "Downloading", ""); }, 20);
    setTimeout(() => { Object.assign(S.speed, { draftInstalled: true, draft: true, draftActive: true, draftLabel: a.label }); R(id, { ok: true }); }, 150); };
  S.accel = { gpu: "Adreno (TM) 830", opencl: true };
  N.accel = () => JSON.stringify(S.accel);
  N.bench = (id, arg) => { S.lastBench = JSON.parse(arg); setTimeout(() => R(id, { pp: 81.5, tg: 17.3, ms: 5200, backend: S.lastBench.backend || "cpu", draft: !!S.lastBench.draft }), 50); };
})();
"""

class Env:
    def __init__(self):
        env = dict(os.environ, LD_LIBRARY_PATH=HERE + "/build-dl/bin")
        # v6.8: ATTUNE_MODEL=<path to a real .gguf> runs the same tests / trials on a real model
        # (tests/trials/); normal runs keep the tiny random model.
        model = os.environ.get("ATTUNE_MODEL") or HERE + "/tiny-a.gguf"
        # v10.9.10: NO_ENGINE=1 (tests/trials/scroll.py) — page-only timing, no llama-server needed
        if os.environ.get("NO_ENGINE"): self.srv = subprocess.Popen(["sleep", "86400"])
        else: self.srv = subprocess.Popen([HERE + "/build-dl/bin/llama-server", "-m", model,
            "--host", "127.0.0.1", "--port", str(ENGINE_PORT), "-c", "16384", "-t", os.environ.get("ATTUNE_THREADS", "2"), "-np", "1",
            "--jinja", "--no-ui", "--no-slots", "--api-key", "testkey",
            "--cors-headers", "Authorization,Content-Type", "--cors-origins", f"http://127.0.0.1:{PAGE_PORT}",
            "--log-file", HERE + "/e2e5-engine.log"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIST)
        class Quiet(H.func):
            def log_message(self, *a): pass
        self.httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PAGE_PORT), functools.partial(Quiet, directory=DIST))
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        for _ in (range(0) if os.environ.get("NO_ENGINE") else range(150 if not os.environ.get("ATTUNE_MODEL") else 900)):   # a real model takes longer to load
            try:
                if urllib.request.urlopen(f"http://127.0.0.1:{ENGINE_PORT}/health", timeout=1).status == 200: break
            except Exception: time.sleep(0.2)
        import atexit
        atexit.register(lambda: (self.srv.poll() is None) and self.srv.kill())
        self.mock = _v4_mock().replace("18790", str(ENGINE_PORT)) + V5_EXTRA
        self.url = f"http://127.0.0.1:{PAGE_PORT}/index.html"

    def close(self):
        self.httpd.shutdown()
        self.srv.send_signal(signal.SIGINT)
        try: self.srv.wait(timeout=10)
        except Exception: self.srv.kill()

def new_page(br, env, errors, native=True, extra_init=None, release=False, desktop=None, legacy_nav=True):
    # desktop=(w, h): a computer window (mouse, no touch) — v6.24, the Claude/ChatGPT-style layout
    ctx = (br.new_context(viewport={"width": desktop[0], "height": desktop[1]}, device_scale_factor=1) if desktop
           else br.new_context(viewport={"width": 412, "height": 915}, device_scale_factor=2, is_mobile=True, has_touch=True))
    if native: ctx.add_init_script(env.mock)
    # v6.30: the app has no bottom bar any more (a sidebar like ChatGPT). The older tests drive the tools through the old bar, so
    # it comes back for them only (attune:legacy-nav); legacy_nav=False = exactly what people see (tests/e2e_v734sidebar.py)
    if legacy_nav: ctx.add_init_script("try{localStorage.setItem('attune:legacy-nav','1')}catch(e){}")
    ctx.add_init_script("try{localStorage.setItem('attune:onboarded','1')}catch(e){}")
    # v10.9.19 (Ali): Zakāt follows the country (off where most people are not Muslim); the test browser has no country, so the older
    # tests — written with Zakāt in Money — keep it switched on unless they set it themselves (tests/e2e_v10919faith.py checks the default)
    ctx.add_init_script("try{if(localStorage.getItem('attune:faith:zakat')===null&&localStorage.getItem('attune:test:faith-default')!=='1')localStorage.setItem('attune:faith:zakat','1')}catch(e){}")
    # v9.6: the Agents page opens on the board (Ali picked A3 + A4); the older tests read the cards in the list view — a test of the
    # board sets 'board' itself
    ctx.add_init_script("try{if(localStorage.getItem('attune:agents:view2')===null)localStorage.setItem('attune:agents:view2','list')}catch(e){}")
    # v9.9.21: Ali's one Agents list replaced Cards / List / Board; the older tests still drive the old views (tests that check the
    # new page set attune:agents:legacy to '0' themselves)
    ctx.add_init_script("try{if(localStorage.getItem('attune:agents:legacy')===null)localStorage.setItem('attune:agents:legacy','1')}catch(e){}")
    ctx.add_init_script("try{if(localStorage.getItem('attune:rem:open')===null)localStorage.setItem('attune:rem:open','all')}catch(e){}")   # v9.8 F1: older tests see every part of Reminders open
    # v6.34: lessons written ahead in the background would take canned answers meant for the test; a test turns it on itself
    ctx.add_init_script("try{if(localStorage.getItem('attune:learn:ahead')===null)localStorage.setItem('attune:learn:ahead','0')}catch(e){}")
    ctx.add_init_script("try{if(!localStorage.getItem('attune:testing-pro'))localStorage.setItem('attune:testing-pro','off')}catch(e){}")
    # v9.9.34–35: the new Home cards (Set up your life, the Pro line, the Friday card) and the one-time tips stay out of the older tests —
    # a test of them sets attune:test:quiet to '0' itself
    ctx.add_init_script("try{if(localStorage.getItem('attune:test:quiet')===null)localStorage.setItem('attune:test:quiet','1')}catch(e){}")
    if not release: ctx.add_init_script("try{if(localStorage.getItem('attune:dev')===null)localStorage.setItem('attune:dev','1')}catch(e){}")   # tests run in developer mode (the testing box in Plan etc.); release=True = a customer's phone
    # v6.12: the app adds the engineering skill once on a first start; tests start from no skills unless they ask (seed=…)
    ctx.add_init_script("try{if(!localStorage.getItem('attune:skills:seeded:v612'))localStorage.setItem('attune:skills:seeded:v612','1')}catch(e){}")
    # v6.12: Web starts on Auto in the app; tests start with it Off unless they set attune:web:auto themselves
    ctx.add_init_script("try{if(localStorage.getItem('attune:web:auto')===null)localStorage.setItem('attune:web:auto','0')}catch(e){}")
    # v6.27: the phone opens on Home now (design A "Calm"); the older tests were written for a Chat start — kept unless a
    # test sets attune:start itself (to "home")
    # v8.0: Studio is paused in the phone app (device.js); the Studio tests still run it (e2e_v1000fixes.py checks the pause itself)
    ctx.add_init_script("try{if(localStorage.getItem('attune:studio:try')===null)localStorage.setItem('attune:studio:try','1')}catch(e){}")
    ctx.add_init_script("try{if(localStorage.getItem('attune:start')===null)localStorage.setItem('attune:start','chat')}catch(e){}")
    # v6.43: design A (light, green) is the app's default now; the older tests were written for the dark look — kept unless a
    # test sets attune:theme:v1 itself (e2e_v743 checks the light default)
    ctx.add_init_script("try{if(localStorage.getItem('attune:theme:v1')===null)localStorage.setItem('attune:theme:v1',JSON.stringify({accent:'teal',bg:'slate',a43:1}))}catch(e){}")
    if extra_init: ctx.add_init_script(extra_init)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console." + m.type + ": " + m.text) if m.type == "error" else None)
    # v9.0: the tiny random test model cannot run a JSON-only request (response_format) — the local engine answers 400 "Failed to
    # initialize samplers"; real models can. Marked here so real_errors drops exactly that one browser message, nothing else.
    page.on("response", lambda r: errors.append("engine-400-tiny-model") if r.status == 400 and "/v1/chat/completions" in r.url else None)
    return ctx, page

def real_errors(errors):
    n400 = errors.count("engine-400-tiny-model")
    out = []
    for e in errors:
        if e == "engine-400-tiny-model": continue
        if n400 and "Failed to load resource: the server responded with a status of 400" in e: n400 -= 1; continue
        out.append(e)
    errors = out
    return [e for e in errors if "favicon" not in e and "sw.js" not in e.lower() and "/v1/chat/completions" not in e and "gold" not in e and "ERR_TUNNEL_CONNECTION_FAILED" not in e]

def finish():
    print("ALL PASSED" if not fails else "%d FAILED" % len(fails))
    sys.exit(0 if not fails else 1)


def set_web(page, state):
    """v10.9.19 W13A: the web button cycles Auto → Always → Never → Auto; tap it until it says `state`."""
    b = page.locator("[data-testid=web-toggle]").first
    for _ in range(3):
        if state in b.inner_text(): return
        b.click(); page.wait_for_timeout(80)
    assert state in b.inner_text(), "the web button never said " + state


def to_tables(page, timeout=8000):
    """v6.18: a Business system opens on its Home (the new shell); the tables' tools are in its Tables tab."""
    page.wait_for_selector("[data-testid=biz-system], [data-testid=erp-systemview]", timeout=timeout)
    if page.locator("[data-testid=erp-systemview]").count() == 0 and page.locator("[data-testid=biz-tab-tables]").count():
        page.click("[data-testid=biz-tab-tables]")


def leave_apps(page, tries=4):
    """v6.18: Business, Fit and Maps hide Attune's bars — leave them with their own back buttons first."""
    for _ in range(tries):
        if page.locator("nav button").last.is_visible(): return
        for sel in ("[data-testid=biz-back]", "[data-testid=fit-exit]", "[data-testid=map-exit]"):
            if page.locator(sel).count() and page.locator(sel).first.is_visible():
                page.locator(sel).first.click(); page.wait_for_timeout(200); break


def doc_png(page, path, blur=0, dark=False):
    """v9.9.23: a document photo the photo check accepts (1000×640, sharp printed lines) — or a blurred / dark one (Dates asks for another)."""
    import base64
    b64 = page.evaluate("""([blur, dark]) => { const c = document.createElement('canvas'); c.width = 1000; c.height = 640; const g = c.getContext('2d');
      g.fillStyle = dark ? '#151515' : '#f4f1ea'; g.fillRect(0, 0, 1000, 640); if (blur) g.filter = 'blur(' + blur + 'px)';
      g.fillStyle = dark ? '#000' : '#111'; g.font = '34px sans-serif';
      for (let i = 0; i < 12; i++) g.fillText('PASSPORT P<EGY ' + (123456789 + i * 7919) + ' ' + 'ABCDEFGHJK'.slice(i % 5), 30, 50 + i * 48);
      return c.toDataURL('image/png').split(',')[1]; }""", [blur, dark])
    open(path, "wb").write(base64.b64decode(b64))
    return path


def doc_bytes(page, blur=0, dark=False):
    """The same real-size document photo as doc_png, as PNG bytes (for set_input_files buffers)."""
    import tempfile
    f = os.path.join(tempfile.mkdtemp(), "doc.png"); doc_png(page, f, blur, dark); b = open(f, "rb").read(); os.remove(f); return b

def through_offer(page, wait=600):
    """v10.2 L1: a tap on an offer shows its own page in Attune first — tap "Open this listing" there, then come back."""
    try: page.wait_for_selector("[data-testid=offer-page]", timeout=4000)
    except Exception: return False
    page.click("[data-testid=offer-open]"); page.wait_for_timeout(wait)
    if page.locator("[data-testid=offer-back]").count(): page.click("[data-testid=offer-back]"); page.wait_for_timeout(300)
    return True
