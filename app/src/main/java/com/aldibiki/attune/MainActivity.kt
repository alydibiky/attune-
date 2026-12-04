package com.aldibiki.attune

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream

/**
 * Hosts the Attune page and connects it to the phone.
 *
 * 1. The page is served from a real origin (appassets), so its storage — the
 *    ledger, memory, corrections — persists between launches.
 * 2. window.AttuneNative (NativeBridge) lets the page install models, search
 *    the web natively, read device facts and toggle the offline lock.
 * 3. window.ATTUNE_BACKEND tells the page where the on-device model server is
 *    and the per-launch key it must present. Set before the page's scripts run.
 * 4. Every request the page makes to the internet passes through
 *    shouldInterceptRequest: logged, and refused outright when the offline
 *    lock is on.
 * 5. Back goes back inside the app; text shared or selected in any other app
 *    arrives in Attune.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var web: WebView
    private lateinit var bridge: NativeBridge
    private var pendingShare: JSONObject? = null

    // <input type="file"> in the page (photos to read, a backup to import).
    // A WebView shows no picker unless the app opens one itself.
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val cb = fileCallback
        fileCallback = null
        // v8.4 (Ali, 27 Oct: "Photos → PDF, I choose more than one photo and nothing happens"): several files come back in
        // clipData, which parseResult ignores (it only reads one) — so the page got nothing. Every picked file is handed over.
        val d = res.data
        val clip = d?.clipData
        val many = if (res.resultCode == RESULT_OK && clip != null && clip.itemCount > 0) Array(clip.itemCount) { clip.getItemAt(it).uri } else null
        cb?.onReceiveValue(many ?: WebChromeClient.FileChooserParams.parseResult(res.resultCode, d))
    }
    // v8.3 Library: books (or a whole folder of them) picked for a topic → BookShelf reads them in the background
    private var bookTopic = ""
    // v8.4: Android's own voice-typing popup — the last way to listen when the in-app recogniser is refused (Voice.usePopup)
    private var voicePopupCb: ((String?) -> Unit)? = null
    // v8.8 (Ali: "add his contact and refer to him as X"): Android's own contact picker — it hands back only the one contact picked,
    // so Attune needs no contacts permission (nothing for Play Protect to block)
    private var contactCb: ((org.json.JSONObject?) -> Unit)? = null
    private val pickContactL = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val cb = contactCb; contactCb = null
        val uri = if (res.resultCode == RESULT_OK) res.data?.data else null
        if (uri == null) { cb?.invoke(null); return@registerForActivityResult }
        var out: org.json.JSONObject? = null
        try {
            contentResolver.query(uri, arrayOf(android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER), null, null, null)?.use { c ->
                if (c.moveToFirst()) out = org.json.JSONObject().put("name", c.getString(0) ?: "").put("phone", c.getString(1) ?: "")
            }
        } catch (e: Exception) {}
        cb?.invoke(out)
    }
    private val voicePopup = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val t = if (res.resultCode == RESULT_OK) res.data?.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS)?.firstOrNull() else null
        val cb = voicePopupCb; voicePopupCb = null; cb?.invoke(t)
    }
    private val pickBooksDoc = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val uris = ArrayList<Uri>()
        val d = res.data
        if (res.resultCode == RESULT_OK && d != null) { val c = d.clipData; if (c != null) for (i in 0 until c.itemCount) uris.add(c.getItemAt(i).uri) else d.data?.let { uris.add(it) } }
        if (uris.isNotEmpty()) Thread { try { BookShelf.enqueue(this, uris, bookTopic) } catch (e: Exception) {} }.start()
    }
    // v7.9 (Ali: "take a photo still opens the gallery"): a WebView ignores capture="environment", so when the page asks
    // for the camera the app opens the camera itself; the photo is written to the app's cache and handed to the page.
    private var cameraFile: java.io.File? = null
    private var cameraUri: Uri? = null
    private val takePhoto = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val cb = fileCallback
        fileCallback = null
        val f = cameraFile; val u = cameraUri
        cameraFile = null; cameraUri = null
        cb?.onReceiveValue(if (res.resultCode == RESULT_OK && f != null && u != null && f.length() > 0) arrayOf(u) else null)
    }
    private fun cameraIntent(params: WebChromeClient.FileChooserParams): Intent? {
        if (!params.isCaptureEnabled) return null
        val types = params.acceptTypes.filter { it.isNotBlank() }
        if (types.isNotEmpty() && types.none { it.startsWith("image") }) return null
        return try {
            val dir = java.io.File(cacheDir, "camera").apply { mkdirs() }
            dir.listFiles()?.forEach { if (System.currentTimeMillis() - it.lastModified() > 86_400_000L) it.delete() }
            val f = java.io.File(dir, "photo-" + System.currentTimeMillis() + ".jpg")
            val u = androidx.core.content.FileProvider.getUriForFile(this, "$packageName.files", f)
            val i = Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE).putExtra(android.provider.MediaStore.EXTRA_OUTPUT, u)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            if (i.resolveActivity(packageManager) == null) return null
            cameraFile = f; cameraUri = u
            i
        } catch (e: Exception) { null }
    }

    // Android's "Save to…" picker, for backups. The MIME type is given per call
    // through a tiny contract subclass, because CreateDocument fixes it at registration.
    private var saveDone: ((Uri?) -> Unit)? = null
    private var saveMime = "application/octet-stream"
    private val createDoc = registerForActivityResult(object : ActivityResultContracts.CreateDocument("application/octet-stream") {
        override fun createIntent(context: android.content.Context, input: String): Intent =
            super.createIntent(context, input).setType(saveMime)
    }) { uri ->
        val cb = saveDone
        saveDone = null
        cb?.invoke(uri)
    }

    // Android 13+: showing reminder notifications needs a yes, asked once.
    private val askNotifyPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (::web.isInitialized) web.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('attune-notify-permission',{detail:{granted:$granted}}))", null)
    }

    // v6.3: Health Connect's own permission screen (steps, calories, workouts — read only)
    private val askHealthPermission = registerForActivityResult(androidx.health.connect.client.PermissionController.createRequestPermissionResultContract()) { granted ->
        if (::web.isInitialized) web.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('attune-health-permission',{detail:{granted:${granted.size}}}))", null)
    }

    // v6.5: Huawei's own sign-in + Health Kit permission screens
    private val askHuaweiPermission = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val ok = HuaweiHealth.onAuthResult(this, res.data)
        if (::web.isInitialized) web.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('attune-health-permission',{detail:{huawei:$ok}}))", null)
    }

    private lateinit var voice: Voice
    // v6.37 Google sync: Google's own sign-in / consent screen for the hidden Drive app folder (drive.appdata) → a token
    private var drivePending: ((String?, String?) -> Unit)? = null
    private val driveConsent = registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { r ->
        val cb = drivePending; drivePending = null
        try { val res = com.google.android.gms.auth.api.identity.Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(r.data); cb?.invoke(res.accessToken, null) }
        catch (e: Exception) { cb?.invoke(null, e.message ?: "Google sign-in was cancelled") }
    }
    fun authorizeDrive(cb: (String?, String?) -> Unit) = authorizeScopes(listOf("https://www.googleapis.com/auth/drive.appdata"), cb)
    // v8.7 (Ali: "can't the referral be linked to a Google account"): the same Google screen, asking only who you are (openid, email)
    fun authorizeScopes(scopes: List<String>, cb: (String?, String?) -> Unit) = authorizeScopes(scopes, false, cb)
    /** silent: never show Google's screen (the daily Gmail read) — no grant yet → an error instead. */
    fun authorizeScopes(scopes: List<String>, silent: Boolean, cb: (String?, String?) -> Unit) = runOnUiThread {
        try {
            val req = com.google.android.gms.auth.api.identity.AuthorizationRequest.builder()
                .setRequestedScopes(scopes.map { com.google.android.gms.common.api.Scope(it) }).build()
            com.google.android.gms.auth.api.identity.Identity.getAuthorizationClient(this).authorize(req)
                .addOnSuccessListener { res ->
                    val pi = res.pendingIntent
                    if (res.hasResolution() && pi != null && silent) cb(null, "Gmail isn't connected yet")
                    else if (res.hasResolution() && pi != null) { drivePending = cb; driveConsent.launch(androidx.activity.result.IntentSenderRequest.Builder(pi.intentSender).build()) }
                    else cb(res.accessToken, null)
                }
                .addOnFailureListener { e -> cb(null, e.message ?: "Google sign-in is not available on this phone") }
        } catch (e: Throwable) { cb(null, "Google sign-in is not available on this phone (" + (e.message ?: e.javaClass.simpleName) + ")") }
    }

    // v6.37 Wi-Fi sync: Android 17's "local network" permission (the page asks again after the answer)
    private val askLocalNetPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('attune-localnet',{detail:$granted}))", null)
    }
    private val askSendSmsPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ -> }   // v9.7 Messages: the page re-reads msgState
    // v9.9.28 place reminders: precise location first, then "Allow all the time" (Android 11+ shows its own page for that step)
    private val askBgLocation = registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ -> try { PlaceGeo.arm(this); web.evaluateJavascript("window.dispatchEvent(new CustomEvent('attune-place'))", null) } catch (e: Throwable) {} }
    private val askFineLocation = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok && android.os.Build.VERSION.SDK_INT >= 29) askBgLocation.launch("android.permission.ACCESS_BACKGROUND_LOCATION")
        else try { PlaceGeo.arm(this); web.evaluateJavascript("window.dispatchEvent(new CustomEvent('attune-place'))", null) } catch (e: Throwable) {} }
    // v9.9.26 phone rules: "Nearby devices" once, so Attune can read the paired devices' names (R2-A)
    private val askBtPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ -> try { web.evaluateJavascript("window.dispatchEvent(new CustomEvent('attune-bt'))", null) } catch (e: Throwable) {} }
    private val askMicPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        bridge.lastVoiceSink?.let { voice.onPermission(granted, it) }
        if (granted && Prefs.wake(this)) WakeService.set(this, true)   // voice phase 3: the wake word was waiting for the mic
    }
    // v8.7 the daily automatic backup: the folder the person picks once (on the phone, or in Google Drive) — AutoBackup.kt
    private val pickBackupFolder = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val r = AutoBackup.chosen(this, if (res.resultCode == RESULT_OK) res.data?.data else null)
        if (::web.isInitialized) web.evaluateJavascript("window.dispatchEvent(new CustomEvent('attune-backup-folder',{detail:$r}))", null)
    }
    // v8.7 the old bank SMS (full APK): Android asks once; the page hears the answer and reads them (SmsInbox.kt)
    private val askSmsPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (::web.isInitialized) web.evaluateJavascript("window.dispatchEvent(new CustomEvent('attune-sms-perm',{detail:$granted}))", null)
    }
    // v6.12: Maps → "my location": the page asks (navigator.geolocation), Android asks the person once
    private var geoPending: Pair<String, android.webkit.GeolocationPermissions.Callback>? = null
    private val askLocation = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
        val ok = res.values.any { it }
        geoPending?.let { (origin, cb) -> cb.invoke(origin, ok, false) }
        geoPending = null
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    /**
     * The code sandbox loads Python as WebAssembly and its helpers as JS
     * modules; browsers refuse both unless they arrive with the right type,
     * which the asset loader does not always know for these extensions.
     */
    private fun withMime(url: android.net.Uri, r: WebResourceResponse?): WebResourceResponse? {
        if (r == null) return null
        val p = url.path ?: return r
        when {
            p.endsWith(".wasm") -> r.mimeType = "application/wasm"
            p.endsWith(".mjs") || p.endsWith(".js") -> r.mimeType = "text/javascript"   // v10.2: the app's pages load as modules (www/app/)
            p.endsWith(".whl") || p.endsWith(".zip") -> r.mimeType = "application/zip"
            p.endsWith(".json") -> r.mimeType = "application/json"
        }
        return r
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ExitWatch.check(this); bgHandler.postDelayed({ try { ExitWatch.daily(applicationContext) } catch (e: Exception) {} }, 30_000)   // (4 Dec: 30 s after opening — Android connects the notification reader a few seconds after Attune starts; checked at once, the log said "NOT connected" when it was fine) · REPAIR P4: + the daily health line · v6.29: why did the app end last time? (engine log + a one-time note on the page)
        try { Reminders.purgeLegacy(this) } catch (e: Exception) { }   // v9.5: the old Fit "Log your dinner" alarms, gone for good
        Referrer.fetchOnce(this)   // v8.7: a friend's referral code from the Play link (once, on the phone)
        // v6.28 (Ali: "sometimes the app crashes"): an unexpected error on a BACKGROUND thread (a web search, a file being read, a
        // map piece) used to close the whole app. Now it is written to the Engine log and only that piece of work stops; the app
        // keeps running. An error on the main (screen) thread still goes to Android as before — the app can't safely go on then.
        val previousHandler = Thread.getDefaultUncaughtExceptionHandler()
        val logDir = filesDir
        Thread.setDefaultUncaughtExceptionHandler { thread, err ->
            try {
                java.io.File(logDir, "engine.log").appendText("\nBackground error (${java.util.Date()}) on ${thread.name}: $err\n" +
                    err.stackTrace.take(8).joinToString("\n") { "  at $it" } + "\n")
            } catch (e: Exception) {}
            // v10.8 (CR3): a crash on the screen thread closes the app — kept quietly for "Send a problem report" (never shown)
            if (thread === android.os.Looper.getMainLooper().thread) try {
                CrashLog.add(this, "closed by itself", "$err\n" + err.stackTrace.take(25).joinToString("\n") { "  at $it" } +
                    (err.cause?.let { "\ncaused by $it\n" + it.stackTrace.take(10).joinToString("\n") { x -> "  at $x" } } ?: ""), CrashLog.page(this), pending = true)
            } catch (e: Exception) {}
            if (thread === android.os.Looper.getMainLooper().thread) previousHandler?.uncaughtException(thread, err)
        }
        Prefs.airGap(this) // prime the lock before anything can reach the network
        LiveWeb.onStart(this)   // v10.9.19 tester build: a downloaded version that never drew its first screen is dropped

        // The page is served under /app/. Earlier builds served it under
        // /assets/, where a service worker could keep an old copy alive across
        // updates; /app/ is outside that worker's reach, while the origin —
        // and so all saved data — stays the same.
        val loader = WebViewAssetLoader.Builder()
            // v8.7 (P7): Python's files — from the Play pack once downloaded, else from the APK (PyPack.kt); first, so it wins
            .addPathHandler("/app/www/py/", WebViewAssetLoader.PathHandler { p -> PyPack.open(this, p) })
            // v10.9.19 the "live" tester build only: the newest screens downloaded from the live-preview branch, else the APK's (LiveWeb.kt)
            .addPathHandler("/app/www/", LiveWeb.handler(this))
            .addPathHandler("/app/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            // Studio's pictures, drawn on the phone (ImageEngine).
            .addPathHandler("/studio/", WebViewAssetLoader.InternalStoragePathHandler(this, ImageEngine.studioDir(this)))
            // v6.10: the photo fast path's model, runtime and name bank (FoodClip), read by the page itself.
            .addPathHandler("/foodclip/", WebViewAssetLoader.InternalStoragePathHandler(this, FoodClip.dir(this)))
            // v8.7 the WhatsApp groups library's photos (WaGroups.kt)
            .addPathHandler("/wa/", WebViewAssetLoader.InternalStoragePathHandler(this, WaGroups.dir(this)))
            .build()
        // Any service-worker request for the app's own files is answered from
        // the APK, never from the network (where this address does not exist).
        try {
            android.webkit.ServiceWorkerController.getInstance().setServiceWorkerClient(
                object : android.webkit.ServiceWorkerClient() {
                    override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? =
                        if (request.url.host == "appassets.androidplatform.net") withMime(request.url, loader.shouldInterceptRequest(request.url)) else null
                })
        } catch (e: Exception) { }

        web = makeWebView()
        // v10.9.16 — a calm opening (Ali: "the app opening is still glitchy"): a WebView is WHITE until its page draws, so it is
        // painted in the page's own colour (remembered from last time, per light / dark phone) and kept invisible until the page
        // says its first screen is drawn (NativeBridge.pageReady), then faded in. No white blink, no half-drawn page.
        val pageBg = savedPageBg()
        window.decorView.setBackgroundColor(pageBg)
        web.setBackgroundColor(pageBg)
        web.alpha = 0f
        // targetSdk 35 draws edge-to-edge, so the page must be kept out from
        // under the status bar, the navigation bar and the keyboard. A WebView
        // IGNORES its own padding (its page still drew under the clock and the
        // gesture bar), so the WebView sits in a frame and the FRAME is padded.
        val frame = android.widget.FrameLayout(this).apply {
            setBackgroundColor(pageBg)
            addView(web, android.widget.FrameLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT, android.view.ViewGroup.LayoutParams.MATCH_PARENT))
        }
        setContentView(frame)
        ViewCompat.setOnApplyWindowInsetsListener(frame) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        // Status-bar icons that read on the page's colour (light icons on a dark page, dark ones on a light page).
        barIcons(frame, pageBg)

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = false
            loadWithOverviewMode = false
            // The person's choice in More → Text size (the phone's own font
            // size setting is ignored: it made the app too big to fit).
            textZoom = getSharedPreferences("attune", MODE_PRIVATE).getInt("text_zoom", 100)
            setGeolocationEnabled(true)   // v6.12: only used when Maps → "my location" is tapped
            allowFileAccess = false
            allowContentAccess = false
            // The page is https (appassets); the model server is http on
            // 127.0.0.1. That one request never leaves the phone.
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            // Draw the parts of the page just off screen ahead of time, so
            // scrolling doesn't show blank strips.
            offscreenPreRaster = true
        }
        WebView.setWebContentsDebuggingEnabled(isDebuggable)

        bridge = NativeBridge(this, web)
        bridge.onPageReady = { c -> showPage(frame, c); LiveWeb.markOk(this) }
        // never stay hidden if the page can't say so (a script error before its first screen)
        web.postDelayed({ showPage(frame, null) }, 4000)
        bridge.billing.activity = this
        voice = Voice(this).also { v -> v.popup = { i, cb -> try { voicePopupCb = cb; voicePopup.launch(i); true } catch (e: Exception) { voicePopupCb = null; false } } }
        bridge.voice = voice
        bridge.askMic = { askMicPermission.launch(android.Manifest.permission.RECORD_AUDIO) }
        bridge.askPlace = { if (checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED && android.os.Build.VERSION.SDK_INT >= 29) askBgLocation.launch("android.permission.ACCESS_BACKGROUND_LOCATION") else askFineLocation.launch(android.Manifest.permission.ACCESS_FINE_LOCATION) }
        bridge.askBt = { if (android.os.Build.VERSION.SDK_INT >= 31) askBtPermission.launch(android.Manifest.permission.BLUETOOTH_CONNECT) else try { web.evaluateJavascript("window.dispatchEvent(new CustomEvent('attune-bt'))", null) } catch (e: Throwable) {} }
        bridge.askSendSms = { runOnUiThread { try { askSendSmsPermission.launch(android.Manifest.permission.SEND_SMS) } catch (e: Exception) { } } }   // v9.7 Messages (full APK)
        bridge.pickBackupFolder = { runOnUiThread { try { pickBackupFolder.launch(Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)) } catch (e: Exception) { } } }
        bridge.askSms = { runOnUiThread { try { askSmsPermission.launch(android.Manifest.permission.READ_SMS) } catch (e: Exception) { } } }
        bridge.pickContact = { cb -> runOnUiThread {
            try { contactCb = cb; pickContactL.launch(Intent(Intent.ACTION_PICK, android.provider.ContactsContract.CommonDataKinds.Phone.CONTENT_URI)) } catch (e: Exception) { contactCb = null; cb(null) }
        } }
        bridge.pickBooks = { topic, folder -> runOnUiThread {
            bookTopic = topic
            val i = if (folder) Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
                else Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/pdf", "application/epub+zip", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain", "text/html"))
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
            try { pickBooksDoc.launch(i) } catch (e: Exception) {}
        } }
        bridge.authorizeDrive = { cb -> authorizeDrive(cb) }
        bridge.authorizeGoogle = { cb -> authorizeScopes(listOf("openid", "email"), cb) }
        bridge.authorizeGmail = { silent, cb -> authorizeScopes(listOf(GmailRead.SCOPE), silent, cb) }
        bridge.authorizeGmailSend = { cb -> authorizeScopes(listOf(GmailRead.SEND_SCOPE), cb) }
        bridge.askLocalNet = { try { askLocalNetPermission.launch("android.permission.ACCESS_LOCAL_NETWORK") } catch (e: Exception) {} }
        bridge.askHealth = { runOnUiThread { try { askHealthPermission.launch(Health.PERMISSIONS) } catch (e: Exception) {} } }
        bridge.askHealthTemp = { runOnUiThread { try { askHealthPermission.launch(Health.TEMP_PERMISSIONS) } catch (e: Exception) {} } }   // v6.41 Cycle
        bridge.askHealthVitals = { runOnUiThread { try { askHealthPermission.launch(Health.VITAL_PERMISSIONS) } catch (e: Exception) {} } }   // v8.7 the watch's vitals
        bridge.askHuawei = { runOnUiThread {
            try { askHuaweiPermission.launch(HuaweiHealth.authIntent(this)) }
            catch (e: Throwable) { if (::web.isInitialized) web.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('attune-health-permission',{detail:{huawei:false,error:${JSONObject.quote(e.message ?: "HMS Core missing")}}}))", null) }
        } }
        bridge.askNotify = {
            if (android.os.Build.VERSION.SDK_INT >= 33) askNotifyPermission.launch(android.Manifest.permission.POST_NOTIFICATIONS)
        }
        Reminders.ensureChannel(this)
        bridge.createDocument = { name, mime, done ->
            saveDone?.invoke(null)
            saveDone = done
            saveMime = mime
            try { createDoc.launch(name) } catch (e: Exception) { saveDone = null; done(null) }
        }
        // This screen now hears about every engine change, including one that
        // was started by a screen that has since closed.
        Engine.onChange = { bridge.announceEngine() }
        web.addJavascriptInterface(bridge, "AttuneNative")

        val backendJs = "window.ATTUNE_NATIVE=true;window.ATTUNE_BACKEND={localUrl:${JSONObject.quote(Engine.baseUrl)}," +
            "apiKey:${JSONObject.quote(Engine.apiKey)},native:true};"
        val docStart = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        if (docStart) {
            WebViewCompat.addDocumentStartJavaScript(web, backendJs, setOf("https://appassets.androidplatform.net"))
        }

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(v: WebView, req: WebResourceRequest): WebResourceResponse? {
                val url = req.url
                val host = url.host ?: ""
                if (host == "appassets.androidplatform.net") return withMime(url, loader.shouldInterceptRequest(url))
                if (host == "127.0.0.1" || host == "localhost") return null   // the on-device model
                if (url.scheme == "data" || url.scheme == "blob") return null
                if (Prefs.airGapNow) {
                    NetLog.add(url.toString(), "page request", blocked = true)
                    return WebResourceResponse("text/plain", "utf-8", 403, "Offline lock",
                        mapOf("Access-Control-Allow-Origin" to "*"), ByteArrayInputStream(ByteArray(0)))
                }
                NetLog.add(url.toString(), "page request")
                return null
            }

            override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
                val url = req.url
                if (url.host == "appassets.androidplatform.net") return false
                // Anything else — a source link, a map hand-off — opens outside the app.
                return try { startActivity(Intent(Intent.ACTION_VIEW, url)); true } catch (e: Exception) { true }
            }

            // If Android reclaims the page's renderer (low memory while a big
            // model is loaded), rebuild the page instead of letting the whole
            // app crash — which would also throw away the loaded model.
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                // say so in the Engine log (crashed = Android's low-memory kill of the page, not the app)
                // v6.30 (Ali's log: "reclaimed … rebuilt" 6 times in 4 s): rebuilding at once while memory is still short only got
                // the new page killed again. The dead view is dropped now; a second loss within a minute lets the model go
                // (several GB, reloads on the next message) unless it is answering; from the third the rebuild waits 3 s.
                val now = System.currentTimeMillis()
                synchronized(pageLosses) { pageLosses.add(now); pageLosses.removeAll { now - it > 60_000 } }
                val n = pageLosses.size
                try { (view.parent as? android.view.ViewGroup)?.removeView(view); view.destroy() } catch (e: Exception) {}
                val freeModel = !detail.didCrash() && n >= 2 && Engine.state == Engine.State.READY && !GenService.busy()
                try { java.io.File(filesDir, "engine.log").appendText("\nPage (${java.util.Date()}): the page's process was ${if (detail.didCrash()) "crashed" else "reclaimed by Android for memory"}; the page was rebuilt" +
                    (if (n > 1) " ($n times in a minute)" else "") + (if (freeModel) " — the model was let go to free memory; it reloads on the next message" else "") + ".\n") } catch (e: Exception) {}
                if (freeModel) Engine.stop()
                if (n >= 3) android.os.Handler(mainLooper).postDelayed({ if (!isFinishing && !isDestroyed) recreate() }, 3000) else recreate()
                return true
            }

            override fun onPageFinished(v: WebView, url: String) {
                if (!docStart) web.evaluateJavascript(backendJs, null)
                pendingShare?.let { deliverShare(it); pendingShare = null }
                bridge.announceEngine()
            }
        }

        // File pickers and the page's confirm() dialogs. Without a chrome
        // client both silently do nothing in a WebView.
        web.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: android.webkit.GeolocationPermissions.Callback) {
                // only the app's own page may ask
                if (!origin.contains("appassets.androidplatform.net")) { callback.invoke(origin, false, false); return }
                val fine = this@MainActivity.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
                val coarse = this@MainActivity.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
                if (fine || coarse) { callback.invoke(origin, true, false); return }
                geoPending = origin to callback
                try { askLocation.launch(arrayOf(android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION)) }
                catch (e: Exception) { callback.invoke(origin, false, false); geoPending = null }
            }
            override fun onShowFileChooser(
                view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams,
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                cameraIntent(params)?.let { cam ->
                    try { takePhoto.launch(cam); return true } catch (e: Exception) { cameraFile = null; cameraUri = null }
                }
                return try {
                    pickFiles.launch(params.createIntent())
                    true
                } catch (e: Exception) {
                    fileCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // The page decides first: close a panel or return to the home tab.
                web.evaluateJavascript("(window.__attuneBack && window.__attuneBack()) ? true : false") { r ->
                    // At the top level, Back sends the app to the background
                    // (like Home) instead of closing it, so the model stays
                    // loaded and reopening is instant.
                    if (r != "true") { if (web.canGoBack()) web.goBack() else moveTaskToBack(true) }
                }
            }
        })

        // v5.17: an updated app must never show the previous version's page.
        // After an update the WebView's cache is emptied once, and the page
        // address carries the version so nothing old can be reused.
        val ver = try { packageManager.getPackageInfo(packageName, 0).let { "${it.versionName}-${it.lastUpdateTime}" } } catch (e: Exception) { "0" }
        val vp = getSharedPreferences("attune_app", MODE_PRIVATE)
        if (vp.getString("page_version", "") != ver) {
            web.clearCache(true)
            vp.edit().putString("page_version", ver).apply()
        }
        web.loadUrl("https://appassets.androidplatform.net/app/www/index.html?v=" + android.net.Uri.encode(ver + (LiveWeb.currentSha(this)?.let { "-" + it.take(7) } ?: "")))
        liveCheck()
        handleShare(intent)
        addAppShortcuts()

        // Bring back the model that was in use last time — on the CPU if the
        // last GPU start crashed the app.
        Engine.checkGpuCrash(this)
        FastEngine.checkCrash(this)
        if (Engine.state == Engine.State.IDLE) {
            ModelStore.active(this)?.let { m -> Engine.start(this, m) { _, _ -> } }
        }
    }

    /** v6.43 (Ali: "the business apps on their own"): a long press on Attune's icon offers Business, Log food and Scout —
     *  each opens Attune straight on that part (Business can also be pinned as its own icon from the Business page). */
    private fun addAppShortcuts() {
        try {
            val sm = getSystemService(android.content.pm.ShortcutManager::class.java) ?: return
            fun sc(id: String, mode: String, label: String, icon: Int) = android.content.pm.ShortcutInfo.Builder(this, id)
                .setShortLabel(label).setLongLabel(label).setIcon(android.graphics.drawable.Icon.createWithResource(this, icon))
                .setIntent(Intent(this, MainActivity::class.java).setAction(Intent.ACTION_VIEW).putExtra(EXTRA_OPEN_PAGE, mode)).build()
            val ar = resources.configuration.locales[0].language == "ar"
            sm.dynamicShortcuts = listOf(
                sc("app-business", "business", if (ar) "البيزنس" else "Business", R.drawable.ic_shortcut_business),
                sc("app-fit", "fit", if (ar) "سجّل أكل" else "Log food", R.mipmap.ic_launcher),
                sc("app-scout", "scout", if (ar) "الكشّاف" else "Scout", R.mipmap.ic_launcher))
        } catch (e: Throwable) {}
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleShare(intent)
    }

    // Back from another app: the page repaints once and hears about it (it
    // saves the chat on the way out and refreshes what it shows on return).
    // v10.9.19 tester build: look for newer screens on every open and on coming back (at most once a minute)
    private var liveAt = 0L
    private fun liveCheck() {
        if (!LiveWeb.enabled(this) || System.currentTimeMillis() - liveAt < 60_000) return
        liveAt = System.currentTimeMillis()
        LiveWeb.check(this) {
            web.clearCache(false)
            web.loadUrl("https://appassets.androidplatform.net/app/www/index.html?v=live-" + (LiveWeb.currentSha(this)?.take(7) ?: "apk"))
        }
    }

    override fun onResume() {
        super.onResume()
        if (::web.isInitialized) liveCheck()
        visible = true
        bgHandler.removeCallbacks(bgRelease)
        try { WakeService.ensure(this) } catch (e: Exception) {}
        try { Thread { try { PayLog.heal(applicationContext) } catch (e: Exception) {} }.start() } catch (e: Exception) {}   // v9.5: Recall never goes quiet again
        try { BookIngestService.resumeIfPending(this) } catch (e: Exception) {}   // v8.3: books still waiting are read on   // voice phase 3: back on if it was on (the service may have been stopped)
        if (::web.isInitialized) {
            web.onResume(); web.resumeTimers()
            web.postInvalidate()
            web.evaluateJavascript("window.dispatchEvent(new Event('attune-resume'))", null)
        }
        if (freedForMemory && Engine.state == Engine.State.IDLE) {
            freedForMemory = false
            ModelStore.active(this)?.let { m -> Engine.start(this, m) { _, _ -> } }
        }
    }

    // v6.1 — lighter on the phone (Ali: "reduce the load on the phone"): when Android says it is short
    // of memory while Attune is in the background, the model (several GB) is let go — unless something
    // is being written or drawn — and it comes back by itself when Attune is opened again.
    // times the page's renderer was lost in the last minute (kept across recreate())
    companion object {
        internal val pageLosses = mutableListOf<Long>()
        /** On screen right now (the wake word may open the voice screen directly then). */
        @Volatile var visible = false
    }

    private var freedForMemory = false
    private val BG_RELEASE_MS = 4 * 60_000L
    private val bgHandler by lazy { android.os.Handler(android.os.Looper.getMainLooper()) }
    private val bgRelease = Runnable {
        if (!visible && Engine.state == Engine.State.READY && !GenService.busy() && Engine.inUse.get() == 0) {
            freedForMemory = true
            try { java.io.File(filesDir, "engine.log").appendText("\nMemory (${java.util.Date()}): 4 minutes in the background — the model was let go so Android keeps Attune alive; it reloads when Attune is opened.\n") } catch (e: Exception) {}
            Engine.stop { restSmall() }
        }
    }

    /** 4 Dec 2026 (Ali's Engine log: Attune was still stopped by Android "(service) · 600–900 MB" minutes after the model was let go):
     *  after the model goes, let the search model go too, hand the freed memory back to Android, and write what is still held — so the
     *  app rests small in the background and the next log says exactly how much is left. Runs on the engine thread (never the screen's). */
    private fun restSmall() {
        val before = rssMb()
        try { Embedder.release() } catch (e: Throwable) {}
        try { System.gc(); System.runFinalization() } catch (e: Throwable) {}
        val purged = try { EngineNative.nPurge() } catch (e: Throwable) { -1 }   // (-1: an older engine library without it)
        val after = rssMb()
        try { java.io.File(filesDir, "engine.log").appendText("Memory after letting go: $before MB → $after MB" + (if (purged <= 0) " (free memory not handed back on this phone)" else "") + ".\n") } catch (e: Exception) {}
    }
    private fun rssMb(): Long = try {
        java.io.File("/proc/self/status").readLines().firstOrNull { it.startsWith("VmRSS:") }?.filter { it.isDigit() }?.toLong()?.div(1024) ?: -1L
    } catch (e: Exception) { -1L }
    @Suppress("DEPRECATION")
    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        // Level 40 arrives almost every time the app goes to the background, so letting the model go there
        // made every app switch cost a 27 s reload. Only let it go when memory is really short: the
        // system is about to kill background apps (80), or it is critically low and the phone says so.
        val am = getSystemService(android.content.Context.ACTIVITY_SERVICE) as android.app.ActivityManager
        val info = android.app.ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        val short = level >= android.content.ComponentCallbacks2.TRIM_MEMORY_COMPLETE || (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL && info.lowMemory)
        if (short && Engine.state == Engine.State.READY && !GenService.busy()) {
            freedForMemory = true
            try { java.io.File(filesDir, "engine.log").appendText("\nMemory (${java.util.Date()}): Android asked for memory while Attune was in the background — the model was let go (level $level); it reloads when Attune is opened or a message is sent.\n") } catch (e: Exception) {}
            Engine.stop { restSmall() }
        }
    }

    // In the background the page's timers (polling, spinners, clocks) only cost battery and heat. Stop them,
    // unless an answer / download / drawing is running: that one must keep going. onResume starts them again.
    override fun onStop() {
        // v10.9.10 (Ali's Engine log, 24–27 Nov: "the system stopped it (signal 9) · iAwareR[LowMem](service) · 600–875 MB" again and
        // again, 5–17 minutes after he left the app): the phone's memory manager closes any app that rests in the background with the
        // model held — so every reopen was a cold start anyway (the page rebuilt AND the model reloaded). After 4 minutes away the
        // model is let go (nothing being written); the app then rests at ~100–200 MB, stays alive, and the model is back on return.
        bgHandler.removeCallbacks(bgRelease); bgHandler.postDelayed(bgRelease, BG_RELEASE_MS)
        if (::web.isInitialized && !GenService.busy() && Engine.state != Engine.State.STARTING) web.pauseTimers()   // a model waking up for a message must finish too
        super.onStop()
    }

    override fun onPause() {
        visible = false
        if (::web.isInitialized) web.evaluateJavascript("window.dispatchEvent(new Event('attune-pause'))", null)
        super.onPause()
    }

    override fun onDestroy() {
        // The model is deliberately NOT stopped here. Stopping it on every exit
        // meant reopening the app waited for a full reload (and a reload that
        // started while the old one was still stopping never finished). The
        // model lives as long as the app's process; Android reclaims that
        // memory by itself when another app needs it.
        bgHandler.removeCallbacks(bgRelease)
        voice.stop()
        bridge.release()
        if (::web.isInitialized) try { (web.parent as? android.view.ViewGroup)?.removeView(web); web.destroy() } catch (e: Exception) {}   // (may already be destroyed: page lost)
        super.onDestroy()
    }

    private fun nightNow() = (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES
    private fun savedPageBg(): Int = getSharedPreferences("attune", MODE_PRIVATE)
        .getInt(if (nightNow()) "page_bg_night" else "page_bg_day", android.graphics.Color.parseColor(if (nightNow()) "#101413" else "#F4F5F3"))
    private fun barIcons(frame: android.view.View, bg: Int) {
        val light = androidx.core.graphics.ColorUtils.calculateLuminance(bg) > 0.5
        try {
            val c = androidx.core.view.WindowCompat.getInsetsController(window, frame)
            c.isAppearanceLightStatusBars = light
            c.isAppearanceLightNavigationBars = light
        } catch (e: Exception) {}
    }
    private var pageShown = false
    /** v10.9.16: the page's first screen is drawn (or its theme changed): the frame takes its colour, the page fades in once. */
    private fun showPage(frame: android.view.View, bg: Int?) {
        if (bg != null) {
            frame.setBackgroundColor(bg); window.decorView.setBackgroundColor(bg); barIcons(frame, bg)
            getSharedPreferences("attune", MODE_PRIVATE).edit().putInt(if (nightNow()) "page_bg_night" else "page_bg_day", bg).apply()
        }
        if (pageShown) return
        pageShown = true
        web.animate().alpha(1f).setDuration(160).start()
    }

    private fun makeWebView(): WebView = WebView(this).apply {
        // No stretch/glow at the edges: it made the whole app bounce when a
        // list inside it was scrolled to its end.
        overScrollMode = android.view.View.OVER_SCROLL_NEVER
        // v6.30 (Ali's log: the page's process was reclaimed for memory again and again): by default the page's renderer process
        // ranks BELOW the app, so Android kills it first — while you are using it. IMPORTANT = same rank as the app while it is
        // on screen (true = back to normal in the background, so Android can still take it there).
        try { setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true) } catch (e: Exception) {}
        isVerticalScrollBarEnabled = false
        // (v5.13: no setLayerType(HARDWARE) here. A WebView is already drawn
        // on the GPU; forcing an extra layer on it left stale/black patches
        // after switching apps and made typed or pasted text appear late.)
    }

    /**
     * Something shared from another app: text (a bank SMS, a WhatsApp
     * message), a photo or screenshot (a payment receipt, a menu), or text
     * selected anywhere and sent with "Ask Attune".
     */
    private fun handleShare(intent: Intent?) {
        // A reminder notification was tapped: the page shows it.
        intent?.getStringExtra(Reminders.EXTRA_ID)?.let { rid ->
            val p = JSONObject().put("kind", "reminder").put("id", rid)
            if (::web.isInitialized && web.progress == 100) deliverShare(p) else pendingShare = p
            return
        }
        // v6.37: open one page (the Instant quick-settings tile, InstantTile.kt)
        // voice phase 3, option C: «يا أتيون» heard while Attune is on screen → the page's own quiet orb (listens 4 s)
        if (intent?.getBooleanExtra(WakeService.EXTRA_QUIET, false) == true) {
            intent.removeExtra(WakeService.EXTRA_QUIET)
            val p = JSONObject().put("kind", "wake")
            if (::web.isInitialized && web.progress == 100) deliverShare(p) else pendingShare = p
            return
        }
        intent?.getStringExtra(EXTRA_OPEN_PAGE)?.let { mode ->
            intent.removeExtra(EXTRA_OPEN_PAGE)
            if (intent.getBooleanExtra(WakeService.EXTRA_WAKE, false)) { intent.removeExtra(WakeService.EXTRA_WAKE); WakeService.unlockFirst(this) }
            val p = JSONObject().put("kind", "open").put("mode", mode)
            intent.getStringExtra(WakeService.EXTRA_VOICE_TEXT)?.let { t -> intent.removeExtra(WakeService.EXTRA_VOICE_TEXT); p.put("text", t.take(500)) }   // the words the quiet orb heard
            intent.getStringExtra(EXTRA_AGENT_CHECK)?.let { id -> intent.removeExtra(EXTRA_AGENT_CHECK); p.put("check", id.take(80)) }   // v9.9.13 AC3: "tap and I'll check"
            if (::web.isInitialized && web.progress == 100) deliverShare(p) else pendingShare = p
            return
        }
        // v6.40: a saved page pinned to the home screen → open that page
        intent?.getStringExtra(EXTRA_OPEN_ARTIFACT)?.let { aid ->
            intent.removeExtra(EXTRA_OPEN_ARTIFACT)
            val p = JSONObject().put("kind", "artifact").put("id", aid)
            if (::web.isInitialized && web.progress == 100) deliverShare(p) else pendingShare = p
            return
        }
        // v6.29: Health Connect's "why this app reads your data" (Android 13 and 14+) → the privacy page
        if (intent?.action == "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" || intent?.action == "android.intent.action.VIEW_PERMISSION_USAGE") {
            val p = JSONObject().put("kind", "privacy")
            if (::web.isInitialized && web.progress == 100) deliverShare(p) else pendingShare = p
            return
        }
        // v8.7 (Ali: "add directly to Attune also"): shared to "Attune · Groups" → straight into a groups album (WaGroups.kt)
        if (intent?.component?.className?.endsWith(".ShareToGroups") == true && (intent.action == Intent.ACTION_SEND || intent.action == Intent.ACTION_SEND_MULTIPLE)) {
            @Suppress("DEPRECATION")
            val uris: List<Uri> = if (intent.action == Intent.ACTION_SEND_MULTIPLE)
                ((if (android.os.Build.VERSION.SDK_INT >= 33) intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java) else intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)) ?: arrayListOf())
            else listOfNotNull((if (android.os.Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java) else intent.getParcelableExtra(Intent.EXTRA_STREAM)) as Uri?)
            val text = intent.getStringExtra(Intent.EXTRA_TEXT) ?: ""
            Thread {
                val names = try { WaGroups.inbox(this, uris) } catch (e: Throwable) { JSONArray() }
                val p = JSONObject().put("kind", "waadd").put("files", names).put("text", text)
                runOnUiThread { if (::web.isInitialized && web.progress == 100) deliverShare(p) else pendingShare = p }
            }.start()
            return
        }
        val payload = JSONObject()
        when (intent?.action) {
            Intent.ACTION_SEND -> {
                val type = intent.type ?: ""
                if (type.startsWith("image/")) {
                    @Suppress("DEPRECATION")
                    val uri = (if (android.os.Build.VERSION.SDK_INT >= 33)
                        intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                    else intent.getParcelableExtra(Intent.EXTRA_STREAM)) as Uri? ?: return
                    val data = readImageForPage(uri) ?: return
                    payload.put("kind", "image").put("image", data)
                        .put("text", intent.getStringExtra(Intent.EXTRA_TEXT) ?: "")
                } else {
                    // v5.35: WhatsApp → Export chat shares a FILE (.txt, or .zip with media) —
                    // the chat is read here and opened in Chat X-Ray
                    @Suppress("DEPRECATION")
                    val stream = (if (android.os.Build.VERSION.SDK_INT >= 33)
                        intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                    else intent.getParcelableExtra(Intent.EXTRA_STREAM)) as Uri?
                    // v8.7: a WhatsApp export (a .zip with its photos) → the WhatsApp groups library; read away from the screen's thread
                    if (stream != null && type.contains("zip")) { receiveWa(listOf(stream), intent.getStringExtra(Intent.EXTRA_SUBJECT) ?: ""); return }
                    val chat = stream?.let { readChatExport(it, type) }
                    if (chat != null) {
                        payload.put("kind", "chatfile").put("text", chat)
                            .put("name", (intent.getStringExtra(Intent.EXTRA_SUBJECT) ?: "").replace(Regex("^WhatsApp Chat (with|-) ", RegexOption.IGNORE_CASE), ""))
                    } else {
                        // v6.12: a note shared as a .txt FILE (the phone's Notebook app can do that) was dropped
                        // when there was no EXTRA_TEXT — its text is read now (up to 2 MB)
                        val text = intent.getStringExtra(Intent.EXTRA_TEXT)
                            ?: stream?.takeIf { type.startsWith("text/") }?.let { readSharedText(it) }
                            ?: return
                        payload.put("kind", "share").put("text", text)
                    }
                }
            }
            // v8.7: WhatsApp "Export chat → With media" on many phones shares the chat .txt AND each photo as separate files
            Intent.ACTION_SEND_MULTIPLE -> {
                @Suppress("DEPRECATION")
                val list = (if (android.os.Build.VERSION.SDK_INT >= 33) intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
                    else intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)) ?: return
                receiveWa(list, intent.getStringExtra(Intent.EXTRA_SUBJECT) ?: ""); return
            }
            Intent.ACTION_PROCESS_TEXT -> {
                val text = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString() ?: return
                payload.put("kind", "selection").put("text", text)
            }
            else -> return
        }
        if (::web.isInitialized && web.progress == 100) deliverShare(payload) else pendingShare = payload
    }

    /** v8.7 a WhatsApp export → the groups library (WaGroups.kt), on a background thread; a plain chat .txt (no photos) still
     *  arrives as before ("chatfile" — the page sends it to the library too). */
    private fun receiveWa(uris: List<Uri>, subject: String) {
        Thread {
            val wa = try { WaGroups.receive(this, uris, subject) } catch (e: Throwable) { null }
            val p = if (wa != null) JSONObject().put("kind", "wagroup").put("gid", wa.optString("gid")).put("name", wa.optString("name")).put("text", wa.optString("text")).put("files", wa.optJSONArray("files"))
                else uris.firstOrNull()?.let { u -> readChatExport(u, "application/zip")?.let { JSONObject().put("kind", "chatfile").put("text", it).put("name", subject) } }
            if (p != null) runOnUiThread { if (::web.isInitialized && web.progress == 100) deliverShare(p) else pendingShare = p }
        }.start()
    }

    /** A shared text file, up to 2 MB; null if it can't be read. */
    private fun readSharedText(uri: Uri): String? = try {
        contentResolver.openInputStream(uri)?.use { ins -> ins.bufferedReader(Charsets.UTF_8).readText().take(2_000_000) }?.takeIf { it.isNotBlank() }
    } catch (e: Exception) { null }

    /** An exported chat file (.txt, or the .txt inside a .zip), up to 6 MB of text; null if it isn't one. */
    private fun readChatExport(uri: Uri, type: String): String? = try {
        val max = 6_000_000
        val text = contentResolver.openInputStream(uri)?.use { ins ->
            if (type.contains("zip")) {
                val z = java.util.zip.ZipInputStream(ins)
                var e = z.nextEntry
                var found: String? = null
                while (e != null && found == null) {
                    if (e.name.endsWith(".txt", true)) found = z.bufferedReader(Charsets.UTF_8).readText().take(max)
                    e = z.nextEntry
                }
                found
            } else ins.bufferedReader(Charsets.UTF_8).readText().take(max)
        }
        // a chat export starts its lines with a date and time
        if (text != null && Regex("^[\u200e\u200f]?\\[?[\\d\u0660-\u0669]{1,4}[/.\\-]", RegexOption.MULTILINE).containsMatchIn(text.take(4000))) text else null
    } catch (e: Exception) { null }

    /**
     * A shared image, scaled down to at most 1600 px on its long side and
     * re-encoded as JPEG: a 12 MP photo would be ~5 MB of base64, far more
     * than the model's photo reader uses anyway.
     */
    private fun readImageForPage(uri: Uri): String? = try {
        val opts = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
        contentResolver.openInputStream(uri)?.use { android.graphics.BitmapFactory.decodeStream(it, null, opts) }
        var sample = 1
        while (maxOf(opts.outWidth, opts.outHeight) / (sample * 2) >= 1600) sample *= 2
        val bmp = contentResolver.openInputStream(uri)?.use {
            android.graphics.BitmapFactory.decodeStream(it, null, android.graphics.BitmapFactory.Options().apply { inSampleSize = sample })
        }
        if (bmp == null) null else {
            val out = java.io.ByteArrayOutputStream()
            bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 85, out)
            bmp.recycle()
            "data:image/jpeg;base64," + android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP)
        }
    } catch (e: Exception) { null }

    private fun deliverShare(payload: JSONObject) {
        // As a JSON literal, so quotes, newlines and Arabic all survive.
        web.evaluateJavascript("window.dispatchEvent(new MessageEvent('attune-share',{data:$payload}));", null)
    }

    private val isDebuggable: Boolean
        get() = 0 != (applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)
}
