package com.aldibiki.attune

import android.content.Context
import java.io.File
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.ServerSocket
import java.net.URL
import java.security.SecureRandom
import java.util.concurrent.Executors

/**
 * Owns the on-device model server: picks the settings for this phone, starts
 * it, waits until it is really serving, and switches models safely.
 *
 * The server only listens on 127.0.0.1 and requires a per-launch API key, so
 * no other app on the phone can use the model or read what is sent to it.
 */
object Engine {

    enum class State { IDLE, STARTING, READY, ERROR }

    @Volatile var state: State = State.IDLE
        private set
    /** v10.9.10: background AI jobs (MindBg, AiNight) using the model right now — MainActivity's 4-minute release waits for them. */
    val inUse = java.util.concurrent.atomic.AtomicInteger(0)
    /** REPAIR P4 — the background lease: ONE background AI job at a time (AiNight, MindBg each took the model alone; both at once on a
     *  phone was two jobs fighting for memory). A job that cannot take it does nothing now — its next run comes. */
    private val bgLease = java.util.concurrent.atomic.AtomicBoolean(false)
    fun tryLeaseBg(): Boolean = bgLease.compareAndSet(false, true)
    fun releaseBg() { bgLease.set(false) }
    @Volatile var error: String? = null
        private set
    @Volatile var modelId: String? = null
        private set
    @Volatile var settingsNote: String = ""
        private set

    /** e.g. "ARM · dotprod · int8 matmul · SVE2 · KleidiAI" — what this chip is using. */
    @Volatile var cpuFeatures: String = ""
        private set

    @Volatile private var preloaded = false

    /** The GPU in use ("" = CPU), and whether a draft model is speeding up this model. */
    @Volatile var gpuName: String = ""
        private set
    @Volatile var draftId: String? = null
        private set

    /** Which engine serves the active model: "llama" (llama.cpp, .gguf) or "litert" (the fast engine, .litertlm). */
    @Volatile var kind: String = "llama"
        private set

    /** True when this APK contains the GPU backend at all (the CI built it). */
    fun gpuBuilt(ctx: Context): Boolean = File(ctx.applicationInfo.nativeLibraryDir, "libattune-gpu.so").exists()
    /** v6.34: this APK carries the NPU backend (built only for arm64 in CI; a Snapdragon with a Hexagon NPU can use it). */
    fun npuBuilt(ctx: Context): Boolean = File(ctx.applicationInfo.nativeLibraryDir, "libattune-npu.so").exists()
    /** The NPU device the engine runs on now ("HTP0"), or "" (CPU / GPU). */
    @Volatile var npuDev: String = ""

    private const val RETIRED_DRAFT = true

    /** Only Qwen 3.5 models share the 0.8B draft's vocabulary. */
    fun isQwen35(m: ModelStore.Installed): Boolean = Regex("qwen\\W?3\\.?5", RegexOption.IGNORE_CASE).containsMatchIn(m.source + " " + m.label)

    /** True when this file is an MTP build (it carries the model's own next-words predictor). */
    fun hasMtp(m: ModelStore.Installed): Boolean = m.source.contains("-MTP-", ignoreCase = true) || m.modelFile.name.contains("MTP", ignoreCase = true)

    /** Whether the engine should start with multi-token prediction: the model has it, the setting allows it, and it has not failed before. */
    fun mtpFor(ctx: Context, model: ModelStore.Installed): Boolean {
        if (Prefs.safeMode(ctx, model.id)) return false
        val mode = Prefs.mtpMode(ctx)
        return mode != "off" && hasMtp(model) && !Prefs.mtpBad(ctx, model.id)
    }

    /** The draft model to use with `model`, or null (off, missing, not Qwen 3.5, or not enough memory). */
    fun draftFor(ctx: Context, model: ModelStore.Installed): ModelStore.Installed? {
        // v6.13: the helper model is retired. It was slower in every measurement (HANDOFF §5.39) and
        // Ali's phone wrote "0000…" with it (Core+ + 0.8B helper, 4 Oct 2026). An old setting is cleared.
        if (Prefs.draft(ctx)) Prefs.setDraft(ctx, false)
        if (RETIRED_DRAFT) return null
        if (!Prefs.draft(ctx)) return null
        if (mtpFor(ctx, model)) return null  // the built-in predictor is better than a helper model
        val d = Prefs.draftModel(ctx)?.let { ModelStore.get(ctx, it) } ?: return null
        if (d.id == model.id || !d.modelFile.exists() || !isQwen35(model)) return null
        if (model.sizeBytes + d.sizeBytes > allowedBytes(ctx)) return null
        return d
    }

    /**
     * Whoever is showing the app right now. The engine outlives any one
     * screen: if the app was closed and reopened while a model loaded, the
     * screen that asked for it is gone, and the "ready" news must reach the
     * new one — otherwise the new screen says "Loading the model…" forever.
     */
    @Volatile var onChange: (() -> Unit)? = null
    private fun changed() { try { onChange?.invoke() } catch (e: Exception) {} }

    /** Load the fastest CPU backend for this chip. Once per process. */
    fun preload(ctx: Context) {
        if (preloaded) return
        EngineNative.nPreload(ctx.applicationInfo.nativeLibraryDir)
        preloaded = true
        cpuFeatures = summarizeFeatures(EngineNative.nSystemInfo())
    }

    private fun summarizeFeatures(info: String): String {
        fun on(k: String) = Regex("\\b$k = 1\\b").containsMatchIn(info)
        val parts = ArrayList<String>()
        if (on("NEON")) parts += "NEON"
        if (on("DOTPROD")) parts += "dotprod"
        if (on("MATMUL_INT8")) parts += "int8 matmul"
        if (on("FP16_VA")) parts += "fp16"
        if (on("SVE2")) parts += "SVE2" else if (on("SVE")) parts += "SVE"
        if (on("SME")) parts += "SME"
        if (on("KLEIDIAI")) parts += "KleidiAI"
        if (on("AVX2")) parts += "AVX2"
        return if (parts.isEmpty()) info.take(160) else parts.joinToString(" · ")
    }

    /** Chosen once per launch: a free port, so nothing else can collide with it. */
    val port: Int by lazy { try { ServerSocket(0).use { it.localPort } } catch (e: Exception) { 18080 } }

    /** Random per launch. Handed only to our own page. */
    val apiKey: String by lazy {
        val b = ByteArray(24); SecureRandom().nextBytes(b)
        b.joinToString("") { "%02x".format(it) }
    }

    val baseUrl: String get() = "http://127.0.0.1:$port"

    private val exec = Executors.newSingleThreadExecutor()
    private var appCtx: Context? = null

    fun logFile(ctx: Context) = File(ctx.filesDir, "engine.log")

    /** Last few KB of the engine log, for the "Engine log" view and bug reports. */
    fun logTail(ctx: Context, maxBytes: Int = 12000): String {
        val f = logFile(ctx)
        if (!f.exists()) return ""
        return try {
            RandomAccessFile(f, "r").use { raf ->
                val len = raf.length()
                val start = (len - maxBytes).coerceAtLeast(0)
                raf.seek(start)
                val buf = ByteArray((len - start).toInt())
                raf.readFully(buf)
                String(buf, Charsets.UTF_8)
            }
        } catch (e: Exception) { "" }
    }

    /** Start (or switch to) a model. onDone runs on the engine thread. */
    fun start(ctx: Context, model: ModelStore.Installed, onDone: (Boolean, String?) -> Unit) {
        appCtx = ctx.applicationContext
        exec.execute {
            // v6.29: an error inside the native engine or LiteRT while starting is reported as a failed start (not a crash)
            val ok = try { startBlocking(ctx.applicationContext, model) } catch (e: Throwable) { false.also { try { error = "The model couldn't start: ${e.message ?: e.javaClass.simpleName}" } catch (x: Exception) {} } }
            try { changed() } catch (e: Exception) {}
            // (ExitWatch: if the app ends unexpectedly, the log says which model was running)
            try { ctx.applicationContext.getSharedPreferences("attune", Context.MODE_PRIVATE).edit().putString("model_at_exit", if (ok) model.label.ifEmpty { model.id } else null).apply() } catch (e: Exception) {}
            onDone(ok, error)
        }
    }

    fun stop(onDone: (() -> Unit)? = null) {
        exec.execute { stopBlocking(); changed(); try { appCtx?.getSharedPreferences("attune", Context.MODE_PRIVATE)?.edit()?.remove("model_at_exit")?.apply() } catch (e: Exception) {}; onDone?.invoke() }
    }

    private fun health(): Int = try {
        val c = URL("$baseUrl/health").openConnection() as HttpURLConnection
        c.connectTimeout = 1500; c.readTimeout = 3000
        val code = c.responseCode
        c.disconnect(); code
    } catch (e: Exception) { -1 }

    /** Wait while a model is still loading (the shutdown hook only exists after load). */
    private fun waitWhileLoading(maxMs: Long): Boolean {
        val deadline = System.currentTimeMillis() + maxMs
        while (System.currentTimeMillis() < deadline) {
            if (EngineNative.nState() != 1) return true
            if (health() == 200) return true
            Thread.sleep(250)
        }
        return false
    }

    private fun stopBlocking() {
        if (FastEngine.loaded()) FastEngine.close()
        if (EngineNative.nState() == 1) {
            waitWhileLoading(4 * 60_000L)
            Thread.sleep(700)  // upstream installs its shutdown hook right after /health turns ready
            EngineNative.nStop(60_000)
        } else {
            EngineNative.nStop(1000)  // reap a thread that already exited
        }
        if (EngineNative.nState() == 1) {
            state = State.ERROR
            error = "The model is still busy and could not be stopped. Close and reopen the app."
        } else {
            state = State.IDLE
            modelId = null
        }
    }

    /**
     * How many tokens of conversation the model can hold. Every token of
     * context costs memory up front, and a phone that runs short of memory
     * does not fail cleanly: it starts swapping, heats up and freezes. So the
     * window is sized for comfort, not for the maximum the model supports.
     * 8K tokens is roughly 12 pages of text, which covers everything the app
     * does on a phone.
     */
    private fun contextFor(ctx: Context, model: ModelStore.Installed): Int {
        val ram = DeviceInfo.ramGB(ctx)
        // flash mode: the file is bigger than the memory, so the file's share says nothing — the context comes out of what
        // stays in RAM (these models keep a growing memory in only some layers, so 8K is cheap)
        if (flashMode) return if (ram >= 16) 8192 else 4096
        val share = model.sizeBytes.toDouble() / DeviceInfo.totalRamBytes(ctx).coerceAtLeast(1)
        var c = when {
            ram >= 12 && share < 0.25 -> 16384
            ram >= 8 -> 8192
            ram >= 6 -> 6144
            else -> 4096
        }
        if (isQwen35(model)) {
            // Qwen 3.5 keeps a growing memory in only 1 layer of every 4 (the others hold a small
            // fixed state), so each token of context costs ~4× less: the 9B at 8-bit KV needs about
            // 17 KB a token — 8K of context is ~140 MB. A 12 GB phone can give Zenith 8K, not 4K.
            if (share > 0.50) c = 4096
            else if (share > 0.33) c = minOf(c, 8192)
            return c
        }
        if (share > 0.40) c = 4096
        else if (share > 0.25) c = minOf(c, 8192)
        return c
    }

    /**
     * v6.8 (Ali: "every model one phone size lower, same quality"): how many bytes of model this phone
     * can take. The old fixed rule — 55 % of the memory — stays as the floor. Above it, up to 62 %, a
     * model is allowed only when the phone REALLY has that memory free right now (Android's availMem,
     * which already counts what it can reclaim) with 0.6 GB to spare for the context and the app.
     * So a 12 GB phone with memory free takes the 12B Zenith+ (6.4 GB), and a busy one is protected.
     */
    /** True when the weights are mapped from storage instead of copied (see start). */
    @Volatile var mappedWeights: Boolean = false
        private set
    /** Over the copy budget by at most 12 % → run mapped from storage; within budget → copied (false). */
    fun mappedFallback(size: Long, allowed: Long): Boolean = size > allowed && size <= allowed + allowed * 12 / 100

    /**
     * v6.29 Flash-MoE (Ali: "make Everest run on a phone — use the storage instead of RAM"). A mixture-of-experts model
     * (…35B-A3B, 26B-A4B…) uses only a few of its experts for each word, so its file can stay on storage and the system
     * keeps the experts in use in RAM. Measured (flash-moe.yml, ARM, 4 cores, a runner whose storage reads ~0.4 GB/s —
     * a flagship phone's reads ~3–4 GB/s): Everest 35B-A3B (17.7 GB) writes 6.0 words/s under an 8 GB cap, 3.0 under 6 GB,
     * 1.0 under 4 GB, reads prompts at ~13 tokens/s, and answered 6/6 checks right even under 4 GB. So such a model is
     * started mapped from storage whenever it is bigger than the memory budget, as long as the budget holds the part that
     * is always in use (FLASH_MIN_BUDGET).
     */
    fun isMoe(m: ModelStore.Installed): Boolean =
        Regex("(?i)\\d+(?:\\.\\d+)?B[-_ ]?A\\d+(?:\\.\\d+)?B").containsMatchIn(m.modelFile.name + " " + m.source + " " + m.label)
    private const val FLASH_MIN_BUDGET = 4_500L * 1024 * 1024
    fun flashMoe(m: ModelStore.Installed, allowed: Long): Boolean = isMoe(m) && m.sizeBytes > allowed && allowed >= FLASH_MIN_BUDGET
    @Volatile var flashMode: Boolean = false

    fun allowedBytes(ctx: Context): Long {
        val total = DeviceInfo.totalRamBytes(ctx)
        val floor = (total * 0.55).toLong()
        val free = DeviceInfo.availRamBytes(ctx) - 600L * 1024 * 1024
        return maxOf(floor, minOf((total * 0.62).toLong(), free))
    }

    /**
     * The photo reader (mmproj, 0.2–1.2 GB) is loaded with the model only when memory is comfortable.
     * Otherwise the model starts without it, and the first photo restarts the engine with it
     * (ensurePhotos, a few seconds once) — so the memory goes to the model until a photo needs it.
     */
    @Volatile var photosLoaded: Boolean = false
        private set
    @Volatile private var photosWantedFor: String? = null   // the model a photo asked the reader for
    private fun photosAtStart(ctx: Context, model: ModelStore.Installed): Boolean {
        val mm = model.mmproj ?: return false
        if (!mm.exists()) return false
        // (v6.34: and only with 2.5 GB still free after both — otherwise the first photo loads it)
        return photosWantedFor == model.id || (model.sizeBytes + mm.length() <= (DeviceInfo.totalRamBytes(ctx) * 0.50).toLong() &&
            DeviceInfo.availRamBytes(ctx) - model.sizeBytes - mm.length() > 2_500L * 1024 * 1024)
    }
    /** Called before a request with a photo: loads the photo reader if the model started without it. */
    fun ensurePhotos(ctx: Context): Boolean {
        if (kind != "llama" || photosLoaded) return true
        val m = modelId?.let { ModelStore.get(ctx, it) } ?: return false
        val mm = m.mmproj ?: return false
        if (!mm.exists()) return false
        photosWantedFor = m.id
        val done = java.util.concurrent.CountDownLatch(1); var ok = false
        exec.execute { ok = startBlocking(ctx.applicationContext, m); changed(); done.countDown() }
        done.await(5, java.util.concurrent.TimeUnit.MINUTES)
        return ok && photosLoaded
    }

    /** True when the model is large for this phone: it works, but slowly and warmly.
     *  v6.10: 40 % of the phone's memory (was 30 %): a "16 GB" phone reports about 15–16 GB, so the old line warned about a
     *  5.4 GB model (33 %) on a phone that runs it comfortably. A 12 GB phone still gets the warning for it (48 %). */
    fun isHeavy(ctx: Context, model: ModelStore.Installed): Boolean =
        model.sizeBytes > DeviceInfo.totalRamBytes(ctx) * 0.40

    /** When loading began, for the "loading for 40 s" readout. 0 when not loading. */
    @Volatile var loadStartedAt: Long = 0L
        private set

    /** What the engine is doing right now while it loads, from its own log. */
    fun loadPhase(ctx: Context): String {
        if (state != State.STARTING) return ""
        if (kind == "litert") return "Preparing the fast engine (the first start on the GPU takes longest)"
        val tail = logTail(ctx, 4000).lines().filter { it.isNotBlank() }
        val joined = tail.joinToString("\n")
        return when {
            joined.contains("warming up", true) || joined.contains("warmup", true) -> "Warming up"
            joined.contains("clip", true) || joined.contains("mmproj", true) -> "Loading the photo reader"
            joined.contains("llama_context", true) || joined.contains("kv", true) -> "Preparing memory"
            joined.contains("load_tensors", true) || joined.contains("loading model", true) -> "Reading the model file"
            else -> "Starting"
        }
    }

    private fun buildArgs(ctx: Context, model: ModelStore.Installed, useGpu: Boolean, draft: ModelStore.Installed?, mtp: Boolean): Array<String> {
        val nCtx = contextFor(ctx, model)
        val safe = Prefs.safeMode(ctx, model.id)
        val tuned = Prefs.tunedThreads(ctx, model.id)   // v6.41 (X2): measured on this phone by the tuner
        val gen = DeviceInfo.generationThreads(ctx, tuned?.first)
        val batch = DeviceInfo.batchThreads(ctx, tuned?.second)
        val ram = DeviceInfo.ramGB(ctx)
        settingsNote = (if (useGpu) "GPU: $gpuName · context $nCtx" else "context $nCtx · $gen threads (prompt $batch)" + (if (tuned != null) " (tuned)" else "") + " · flash attention · " + (if (safe) "16-bit KV cache" else "8-bit KV cache")) + (if (flashMode) " · flash mode: experts read from storage as needed" else if (mappedWeights) " · weights read from storage (memory is short)" else " · weights in RAM") +
            (if (cpuFeatures.isNotEmpty() && !useGpu) " · CPU: $cpuFeatures" else "")

        val a = arrayListOf(
            "-m", model.modelFile.absolutePath,
            "--host", "127.0.0.1",
            "--port", port.toString(),
            "--api-key", apiKey,
            "-c", nCtx.toString(),
            "-t", gen.toString(),
            "-tb", batch.toString(),
            "-np", "1",                       // one user, one conversation at a time
            // The whole model is read into RAM once instead of being mapped
            // from storage. Mapped pages can be thrown away by the system when
            // memory gets tight (MagicOS does this eagerly) and then EVERY word
            // re-reads gigabytes from flash: that is how 20 words/s becomes <1.
            // The memory guard below already refuses models that don't fit.
            // (At this llama.cpp the switch is --load-mode; --no-mmap is gone.)
            // Exception: a model just over the memory budget is mapped (mappedFallback) — slower
            // than copied on some phones, but it runs instead of being refused.
            "--load-mode", if (mappedWeights) "mmap" else "none",
            "--cache-reuse", "256",           // reuse the shared prompt prefix between requests
            "--cache-ram", if (ram >= 8) "256" else "0",
            "--jinja",                        // the model's own chat template, incl. thinking switch
            "--no-ui",                        // Attune has its own interface
            "--no-slots",                     // no endpoint that could show recent prompts
            "--threads-http", "2",            // one user; leave the cores for the model
            // Browsers never let "*" stand for the Authorization header, so
            // name it — otherwise the page cannot send its key at all. And only
            // our own page's origin may call the engine.
            "--cors-headers", "Authorization,Content-Type",
            "--cors-origins", "https://appassets.androidplatform.net",
            "--log-file", logFile(ctx).absolutePath,
        )
        if (useGpu) {
            // Every layer on the GPU. Flash attention and the KV-cache type
            // are left to llama.cpp, which knows what the OpenCL backend
            // supports; forcing them could push work back to the CPU.
            a += listOf("-ngl", "99", "-fa", "auto")
            if (npuDev.isNotEmpty()) a += listOf("--device", npuDev)   // v6.34: the NPU, not the GPU
        } else {
            // CPU only — said explicitly, because llama.cpp's default is to
            // offload to any GPU it finds.
            a += listOf("-ngl", "0", "-fa", "on")   // flash attention: faster and less memory
            // 8-bit KV cache: ~half the memory of f16, same answers — except in safe mode (a model that
            // wrote nonsense on this phone gets the plain f16 cache).
            if (!safe) a += listOf("-ctk", "q8_0", "-ctv", "q8_0")
        }
        if (draft != null) {
            // Speculative decoding: the 0.8B model guesses the next few words,
            // the big one checks them all in one pass and keeps the ones it
            // agrees with. The answer is exactly what the big model would
            // write alone — only faster when the guesses are good.
            a += listOf("-md", draft.modelFile.absolutePath,
                // draft-simple: without it, -md alone does nothing at this llama.cpp.
                // ngram-mod: see below — both guessers can work together.
                "--spec-type", "draft-simple,ngram-mod",
                "--spec-draft-n-max", "12",
                "-td", gen.toString(),
                "-ngld", if (useGpu) "99" else "0")
            settingsNote += " · draft: " + draft.label
        }
        if (mtp && draft == null) {
            // Multi-token prediction: the model's own built-in predictor guesses
            // the next few words and the model checks them in one pass. Same
            // answer, faster for code, tables, JSON, emails and summaries.
            a += listOf("--spec-type", "draft-mtp", "--spec-draft-n-max", "3", "--spec-draft-p-min", "0.5")
            settingsNote += " · MTP"
        } else if (draft == null && safe) {
            settingsNote += " · safe mode"
        } else if (draft == null) {
            // Copy-ahead: when the answer repeats text that is already in the
            // conversation — editing code, quoting a document, rewriting a
            // table — the engine proposes the next stretch straight from that
            // text and the model checks it in one pass. Free (no second
            // model), same answer, and several times faster on such parts.
            a += listOf("--spec-type", "ngram-mod")
            settingsNote += " · copy-ahead"
        }
        val mm = model.mmproj
        photosLoaded = false
        if (mm != null && mm.exists() && photosAtStart(ctx, model)) {
            a += listOf("--mmproj", mm.absolutePath)
            settingsNote += " · reads photos"
            photosLoaded = true
        } else if (mm != null && mm.exists()) settingsNote += " · photo reader loads with the first photo"
        // Smaller work batches: 50–70 MB less memory on the 2B/4B models with the same reading and writing
        // speed (±2 %, storage-boost lab, 4-core ARM, Oct 2026). Not with the photo reader: a photo's
        // tokens must fit in one work batch.
        if (!useGpu && !photosLoaded) a += listOf("-ub", "128", "-b", "512")
        return a.toTypedArray()
    }

    private fun startBlocking(ctx: Context, model: ModelStore.Installed, forceCpu: Boolean = false, noMtp: Boolean = false): Boolean {
        if (EngineNative.nState() == 1) stopBlocking()
        if (state == State.ERROR && EngineNative.nState() == 1) return false
        // v9.9.8 M2: the small meaning model gives its memory back while the chat model loads (it reloads in ~1 s when asked)
        try { Embedder.release() } catch (e: Throwable) {}
        if (FastEngine.isFast(model)) return startFast(ctx, model)
        if (FastEngine.loaded()) FastEngine.close()
        kind = "llama"

        try { preload(ctx) } catch (e: Throwable) {
            state = State.ERROR
            error = "The engine could not start on this processor: ${e.message}"
            return false
        }
        if (!model.modelFile.exists()) {
            state = State.ERROR; error = "The model file is missing. Install it again from Engine."
            return false
        }
        // Android keeps roughly half of a phone's memory for itself and the
        // other apps. A model bigger than that does load — and then swaps,
        // overheats and freezes the phone, which is worse than refusing.
        // Storage lab (Oct 2026, ARM, hard memory cap like a small phone): a model whose copy does not fit
        // still runs when its weights stay MAPPED from storage — Gemma E4B (4.6 GB) under a 5 GB cap at the
        // same speed (10.8 vs 11.1 words/s), Qwen 3.5 4B (2.7 GB) under 3 GB at 63 % speed, where the copy was
        // killed. So a model up to 12 % over the budget is started mapped instead of being refused.
        flashMode = flashMoe(model, allowedBytes(ctx))
        // v6.34 (Ali's 6.33 log: "the phone ran out of memory (Core Max)" while in use, 16 GB phone): a copy also needs 2 GB left
        // free RIGHT NOW for the context, the page and the other apps; when it isn't, the weights stay mapped from storage —
        // the system can then take pages back instead of killing Attune (storage lab: about the same speed).
        val freeAfter = DeviceInfo.availRamBytes(ctx) - model.sizeBytes - 2_000L * 1024 * 1024
        mappedWeights = flashMode || mappedFallback(model.sizeBytes, allowedBytes(ctx)) || freeAfter < 0
        // notes for the Engine log, written after the log is cleared for this start (v6.35: they used to be wiped)
        val startNotes = mutableListOf<String>()
        if (freeAfter < 0 && !flashMode) startNotes += "Memory: ${DeviceInfo.availRamBytes(ctx) / 1048576} MB free for a ${model.sizeBytes / 1048576} MB model — its weights are read from storage this time, so Android won't have to close Attune."
        if (model.sizeBytes > allowedBytes(ctx) && !mappedWeights) {  // (the draft model is only added when both fit: draftFor)
            state = State.ERROR
            error = "This model is too big for this phone's memory — it would freeze the phone. Pick a smaller one in Engine (Qwen 3.5 4B is the fast choice)."
            return false
        }

        // GPU only when asked for, built in, and the phone really has one.
        var useGpu = false
        // v6.34: the NPU first when the person turned it on (it is an accelerator like the GPU: every layer goes there)
        npuDev = ""
        if (!forceCpu && !flashMode && Prefs.npu(ctx) && npuBuilt(ctx)) {
            val got = try { EngineNative.nLoadNpu(ctx.applicationInfo.nativeLibraryDir) } catch (e: Throwable) { "ERR:" + (e.message ?: e.javaClass.simpleName) }
            npuDev = if (got.startsWith("ERR:")) "" else got
            if (npuDev.isNotEmpty()) { useGpu = true; gpuName = "NPU (Hexagon) $npuDev"; startNotes += "NPU: running on $npuDev." }
            else {
                val why = got.removePrefix("ERR:").replace(Regex("\\s+"), " ").trim().take(400)
                startNotes += "NPU: could not be used — $why"
                Prefs.setNpu(ctx, false); Prefs.setNpuNote(ctx, "This phone's NPU could not be used by the engine — Attune stays on the CPU.")
            }
        }
        // (flash mode stays on the CPU: the GPU would need every expert copied into its own memory)
        if (!useGpu && !forceCpu && !flashMode && Prefs.gpu(ctx)) {
            gpuName = try { EngineNative.nLoadGpu(ctx.applicationInfo.nativeLibraryDir) } catch (e: Throwable) { "" }
            if (gpuName.isNotEmpty()) useGpu = true
            else {
                Prefs.setGpu(ctx, false)
                Prefs.setGpuNote(ctx, "This phone has no GPU the engine can use (no OpenCL driver) — it stays on the CPU.")
            }
        }
        if (!useGpu) gpuName = ""
        val draft = draftFor(ctx, model)
        draftId = draft?.id
        val useMtp = !noMtp && mtpFor(ctx, model)

        state = State.STARTING
        loadStartedAt = System.currentTimeMillis()
        error = null
        modelId = model.id
        changed()
        try { logFile(ctx).writeText(if (startNotes.isEmpty()) "" else startNotes.joinToString("\n", postfix = "\n")) } catch (e: Exception) {}

        // Crash guard: if the graphics driver takes the whole app down while
        // loading, this flag is still set at the next launch, and the app
        // starts on the CPU instead (MainActivity → Engine.checkGpuCrash).
        if (useGpu) { if (npuDev.isNotEmpty()) Prefs.setNpuTrial(ctx, true) else Prefs.setGpuTrial(ctx, true) }
        if (!EngineNative.nStart(buildArgs(ctx, model, useGpu, draft, useMtp))) {
            state = State.ERROR; error = "The engine is already running."
            return false
        }

        // A model that fits loads in well under a minute from phone storage.
        // Four minutes without an answer means something is wrong (usually
        // memory), and saying so beats a spinner that never ends.
        val deadline = System.currentTimeMillis() + 4 * 60_000L
        while (System.currentTimeMillis() < deadline) {
            if (EngineNative.nState() == 2) {
                loadStartedAt = 0L
                // Safety net: the engine quit while starting with MTP (e.g. "model doesn't contain MTP layers").
                // Remember it for this model and start again once without MTP.
                if (useMtp) {
                    // remember it only when the log really blames MTP (not for a memory kill); either way this start retries without it
                    val blamed = try { Regex("(doesn't contain MTP|failed to create MTP)", RegexOption.IGNORE_CASE).containsMatchIn(logFile(ctx).readText()) } catch (e: Exception) { false }
                    if (blamed) Prefs.setMtpBad(ctx, model.id)
                    return startBlocking(ctx, model, forceCpu, true)
                }
                if (useGpu) return gpuFallback(ctx, model, "The model would not load on the GPU")
                state = State.ERROR
                error = "The model failed to load. " + lastErrorLine(ctx)
                modelId = null
                return false
            }
            if (health() == 200) {
                Thread.sleep(700)
                // v6.10 — the GPU can half-fail: its buffer does not fit ("failed to allocate … err=-61"), the engine
                // carries on with most layers on the CPU but with GPU-mode settings (no flash attention, a bigger
                // KV cache) — slower and hotter than a plain CPU start. Say so and start on the CPU properly.
                if (useGpu) {
                    val lg = logTail(ctx, 60000)
                    if (Regex("opencl[^\\n]*failed to allocate|failed to allocate[^\\n]*err=-61", RegexOption.IGNORE_CASE).containsMatchIn(lg)) {
                        try { EngineNative.nStop(5000) } catch (e: Throwable) {}
                        return gpuFallback(ctx, model, "The phone's GPU could not hold this model")
                    }
                }
                if (useGpu) { Prefs.setGpuTrial(ctx, false); Prefs.setNpuTrial(ctx, false) }
                state = State.READY
                loadStartedAt = 0L
                return true
            }
            Thread.sleep(300)
        }
        loadStartedAt = 0L
        // Give the memory back rather than leave a half-loaded model behind.
        try { EngineNative.nStop(5000) } catch (e: Throwable) {}
        if (useGpu) return gpuFallback(ctx, model, "Loading on the GPU took too long")
        state = State.ERROR
        error = "The model took too long to load — the phone is probably short of memory. Close other apps, or pick a smaller model in Engine."
        return false
    }

    /**
     * A .litertlm model: the fast engine (LiteRT-LM, GPU first). No server, no
     * port — NativeBridge.chat talks to it directly.
     */
    private fun startFast(ctx: Context, model: ModelStore.Installed): Boolean {
        if (!model.modelFile.exists()) {
            state = State.ERROR; error = "The model file is missing. Install it again from Engine."
            return false
        }
        if (model.sizeBytes > allowedBytes(ctx)) {
            state = State.ERROR
            error = "This model is too big for this phone's memory — pick Gemma 4 E2B (fast) in Engine."
            return false
        }
        kind = "litert"
        gpuName = ""; draftId = null
        state = State.STARTING
        loadStartedAt = System.currentTimeMillis()
        error = null
        modelId = model.id
        changed()
        val err = FastEngine.load(ctx, model)
        loadStartedAt = 0L
        if (err != null) {
            state = State.ERROR; error = err; modelId = null; kind = "llama"
            return false
        }
        settingsNote = FastEngine.settingsNote()
        state = State.READY
        return true
    }

    /** GPU failed: switch it off, say why, and start again on the CPU. */
    private fun gpuFallback(ctx: Context, model: ModelStore.Installed, why: String): Boolean {
        if (npuDev.isNotEmpty()) {   // v6.34: the NPU failed → off, and the CPU
            Prefs.setNpuTrial(ctx, false); Prefs.setNpu(ctx, false); npuDev = ""
            Prefs.setNpuNote(ctx, why.replace("GPU", "NPU") + ", so Attune switched back to the CPU. " + lastErrorLine(ctx))
            return startBlocking(ctx, model, forceCpu = true)
        }
        Prefs.setGpuTrial(ctx, false)
        Prefs.setGpu(ctx, false)
        Prefs.setGpuNote(ctx, "$why, so Attune switched back to the CPU. " + lastErrorLine(ctx))
        return startBlocking(ctx, model, forceCpu = true)
    }

    /** At launch: a GPU start that never finished means the driver crashed the app. */
    fun checkGpuCrash(ctx: Context) {
        if (Prefs.npuTrial(ctx)) {
            Prefs.setNpuTrial(ctx, false); Prefs.setNpu(ctx, false)
            Prefs.setNpuNote(ctx, "Last time, starting on the NPU closed the app. Attune is back on the CPU; you can try it again in Engine → Speed.")
        }
        if (Prefs.gpuTrial(ctx)) {
            Prefs.setGpuTrial(ctx, false)
            Prefs.setGpu(ctx, false)
            Prefs.setGpuNote(ctx, "Last time, starting on the GPU closed the app. Attune is back on the CPU; you can try the GPU again in Engine → Speed.")
        }
    }

    private fun lastErrorLine(ctx: Context): String {
        val lines = logTail(ctx, 6000).lines().filter { it.isNotBlank() }
        val bad = lines.lastOrNull { it.contains("error", true) || it.contains("failed", true) }
        return (bad ?: lines.lastOrNull() ?: "").take(300)
    }
}
