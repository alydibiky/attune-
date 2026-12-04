package com.aldibiki.attune

import android.app.Activity
import android.content.Context
import android.webkit.WebResourceResponse
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * v10.9.19 (Ali: "option 2" — like Expo Go, the newest screens without a new APK each time). Only in the "live" tester build
 * (R.bool.attune_live; the Play build and the normal APKs never have it):
 *  - each time Attune opens, it asks GitHub which commit the `live-preview` branch is on; if that is newer than the copy on the
 *    phone, it downloads that commit's file list (www/live.txt) and ONLY the files that changed (LivePlan), into a new folder;
 *  - when every file is there and checked (SHA-1), the new folder becomes the one used, and the page reloads with a short note;
 *  - the page is then served from that folder first, from the APK for everything else (same address, so all saved data stays);
 *  - safety: a new version must say "my first screen is drawn" (pageReady) — if it doesn't, twice, the phone goes back to the
 *    screens built into the APK by itself. The offline lock (air gap) is respected: no check while it is on.
 * Files come from the commit's own address (raw.githubusercontent.com/<owner>/<repo>/<sha>/…), which never changes, so an old
 * cached copy can never be mixed with a new one.
 */
object LiveWeb {
    private const val REPO = "alydibiky/attune-"
    const val BRANCH = "live-preview"
    private const val WWW = "app/src/main/assets/www/"

    fun enabled(ctx: Context): Boolean = try { ctx.resources.getBoolean(R.bool.attune_live) } catch (e: Exception) { false }
    private fun root(ctx: Context) = File(ctx.filesDir, "liveweb")
    private fun sp(ctx: Context) = ctx.getSharedPreferences("attune_live", Context.MODE_PRIVATE)
    /** The folder in use now, or null (the APK's own screens). */
    fun current(ctx: Context): File? {
        val sha = sp(ctx).getString("current", null) ?: return null
        val d = File(root(ctx), sha)
        return if (File(d, "index.html").isFile) d else null
    }
    fun currentSha(ctx: Context): String? = if (current(ctx) != null) sp(ctx).getString("current", null) else null

    /** Called once per start, before the page loads: a version that never drew its first screen twice is dropped. */
    fun onStart(ctx: Context) {
        if (!enabled(ctx)) return
        val p = sp(ctx)
        val cur = p.getString("current", null) ?: return
        if (p.getString("ok", null) == cur) return
        val tries = p.getInt("tries", 0) + 1
        if (tries >= 3) {   // started twice without its first screen → back to the APK's screens
            p.edit().remove("current").putString("bad", cur).putInt("tries", 0).apply()
        } else p.edit().putInt("tries", tries).apply()
    }
    /** The page said its first screen is drawn: the version in use is good. */
    fun markOk(ctx: Context) {
        if (!enabled(ctx)) return
        val cur = sp(ctx).getString("current", null) ?: return
        sp(ctx).edit().putString("ok", cur).putInt("tries", 0).apply()
    }

    /** Serves /app/www/<path> from the phone's copy when it has that file; null → the next handler (the APK) answers. */
    fun handler(ctx: Context) = WebViewAssetLoader.PathHandler { path ->
        val d = current(ctx) ?: return@PathHandler null
        if (!LivePlan.safePath(path)) return@PathHandler null
        val f = File(d, path)
        if (!f.isFile || !f.canonicalPath.startsWith(d.canonicalPath + File.separator)) return@PathHandler null
        WebResourceResponse(mimeOf(path), if (path.endsWith(".html") || path.endsWith(".js") || path.endsWith(".css")) "utf-8" else null, f.inputStream())
    }
    private fun mimeOf(p: String) = when {
        p.endsWith(".html") -> "text/html"; p.endsWith(".js") || p.endsWith(".mjs") -> "text/javascript"; p.endsWith(".css") -> "text/css"
        p.endsWith(".json") || p.endsWith(".webmanifest") -> "application/json"; p.endsWith(".png") -> "image/png"
        p.endsWith(".svg") -> "image/svg+xml"; p.endsWith(".woff2") -> "font/woff2"; p.endsWith(".wasm") -> "application/wasm"
        else -> "application/octet-stream"
    }

    @Volatile private var running = false
    /** In the background: is there a newer version? If so, fetch what changed and call [reload] on the screen thread. */
    fun check(act: Activity, reload: () -> Unit) {
        if (!enabled(act) || running || Prefs.airGapNow) return
        running = true
        Thread {
            try {
                val ctx = act.applicationContext
                val api = "https://api.github.com/repos/$REPO/commits/$BRANCH"
                Prefs.requireOnline(api, "Tester build: newest screens")
                val sha = get(api, "application/vnd.github.sha").toString(Charsets.UTF_8).trim()
                if (!Regex("^[0-9a-f]{40}$").matches(sha)) return@Thread
                val p = sp(ctx)
                if (sha == p.getString("current", null) || sha == p.getString("bad", null)) return@Thread
                val base = "https://raw.githubusercontent.com/$REPO/$sha/$WWW"
                val listText = get(base + "live.txt", null).toString(Charsets.UTF_8)
                val remote = LivePlan.parse(listText)
                if (!LivePlan.usable(remote)) return@Thread
                val bundled = try { LivePlan.parse(ctx.assets.open("www/live.txt").bufferedReader().readText()) } catch (e: Exception) { emptyMap() }
                val curDir = current(ctx)
                val have = try { if (curDir != null) LivePlan.parse(File(curDir, "live.txt").readText()) else emptyMap() } catch (e: Exception) { emptyMap() }
                val plan = LivePlan.plan(remote, bundled, have)
                val tmp = File(root(ctx), "$sha.part"); tmp.deleteRecursively(); tmp.mkdirs()
                for (path in plan.copy) { val t = File(tmp, path); t.parentFile?.mkdirs(); File(curDir, path).copyTo(t, overwrite = true) }
                for (path in plan.download) {
                    val bytes = get(base + path, null)
                    if (sha1(bytes) != remote[path]) throw java.io.IOException("$path: fingerprint does not match")
                    val t = File(tmp, path); t.parentFile?.mkdirs(); t.writeBytes(bytes)
                }
                File(tmp, "live.txt").writeText(listText)
                val dest = File(root(ctx), sha); dest.deleteRecursively()
                if (!tmp.renameTo(dest)) throw java.io.IOException("could not keep the new version")
                p.edit().putString("current", sha).putInt("tries", 0).apply()
                // keep only the version in use and the one before it
                val keep = setOf(sha, curDir?.name)
                root(ctx).listFiles()?.filter { it.name !in keep }?.forEach { it.deleteRecursively() }
                act.runOnUiThread {
                    Toast.makeText(act, "Tester: newest screens (${sha.take(7)}, ${plan.download.size} files) — reloading", Toast.LENGTH_SHORT).show()
                    reload()
                }
            } catch (e: Exception) {
                // no connection, GitHub busy, a file broken on the way: the version in use stays; the next start tries again
            } finally { running = false }
        }.start()
    }

    private fun get(u: String, accept: String?): ByteArray {
        val c = URL(u).openConnection() as HttpURLConnection
        c.connectTimeout = 10000; c.readTimeout = 30000
        c.setRequestProperty("User-Agent", "attune-tester")
        if (accept != null) c.setRequestProperty("Accept", accept)
        try {
            if (c.responseCode != 200) throw java.io.IOException("HTTP ${c.responseCode} for $u")
            return c.inputStream.use { it.readBytes() }
        } finally { c.disconnect() }
    }
    private fun sha1(b: ByteArray): String =
        java.security.MessageDigest.getInstance("SHA-1").digest(b).joinToString("") { "%02x".format(it) }
}
