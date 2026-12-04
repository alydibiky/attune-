package com.aldibiki.attune

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import org.json.JSONObject
import java.io.File
import java.util.Date

/**
 * v6.29 (Ali: "the app still crashes on its own a lot"). The engine runs inside the app's own process, so a crash in the
 * native engine — or Android closing the app because the phone ran out of memory — closes the whole app with no message and
 * nothing in any log. Android (11+) remembers WHY each process ended (ApplicationExitInfo). On every start this reads the
 * endings since the last start, writes them to the Engine log (with the model that was running) and keeps the newest
 * unexpected one for the page, which tells the person once what happened. Then every crash can be fixed from facts.
 */
object ExitWatch {
    @Volatile var last: JSONObject? = null
        private set
    /** v10.8: when the newest UNEXPECTED ending happened (on screen or in the background) and Android's words for it — FastEngine
     *  checks it against its "answering now" mark. */
    @Volatile var unexpectedAt: Long = 0L
        private set
    @Volatile var unexpectedWhy: String = ""
        private set

    private fun why(r: Int, status: Int): Pair<String, Boolean> = when (r) {
        ApplicationExitInfo.REASON_CRASH -> "an app error" to true
        ApplicationExitInfo.REASON_CRASH_NATIVE -> "an engine crash (native code)" to true
        ApplicationExitInfo.REASON_LOW_MEMORY -> "the phone ran out of memory" to true
        ApplicationExitInfo.REASON_ANR -> "it stopped responding" to true
        ApplicationExitInfo.REASON_SIGNALED -> "the system stopped it (signal $status)" to true
        ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE -> "it used too much of the phone (battery / CPU)" to true
        ApplicationExitInfo.REASON_INITIALIZATION_FAILURE -> "it failed to start" to true
        ApplicationExitInfo.REASON_FREEZER -> "the system froze it in the background" to false
        ApplicationExitInfo.REASON_EXIT_SELF -> "it closed itself" to false
        ApplicationExitInfo.REASON_USER_REQUESTED, ApplicationExitInfo.REASON_USER_STOPPED -> "you closed it" to false
        ApplicationExitInfo.REASON_PERMISSION_CHANGE -> "a permission changed" to false
        ApplicationExitInfo.REASON_DEPENDENCY_DIED -> "a part it needs stopped" to true
        ApplicationExitInfo.REASON_PACKAGE_UPDATED, ApplicationExitInfo.REASON_PACKAGE_STATE_CHANGE -> "it was updated" to false
        else -> "reason $r" to false
    }

    fun clearLast() { last = null }

    /** REPAIR P4 — the daily health line: once a day, ONE line in the Engine log with the last 24 hours (crashes, "not responding",
     *  out of memory, stopped in the background), whether the notification reader is connected and whether Android may stop Attune to
     *  save battery — so a phone log says in one line how the day went. */
    fun daily(ctx: Context) {
        try {
            val prefs = ctx.getSharedPreferences("attune", Context.MODE_PRIVATE)
            val day = java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(Date())
            if (prefs.getString("health_day", "") == day) return
            prefs.edit().putString("health_day", day).apply()
            val since = System.currentTimeMillis() - 24 * 3600_000L
            var crash = 0; var anr = 0; var mem = 0; var bg = 0
            if (Build.VERSION.SDK_INT >= 30) {
                val am = ctx.getSystemService(ActivityManager::class.java)
                for (e in am?.getHistoricalProcessExitReasons(ctx.packageName, 0, 32).orEmpty()) { if (e.timestamp < since) continue
                    when (e.reason) { ApplicationExitInfo.REASON_CRASH, ApplicationExitInfo.REASON_CRASH_NATIVE -> crash++; ApplicationExitInfo.REASON_ANR -> anr++
                        ApplicationExitInfo.REASON_LOW_MEMORY -> mem++; else -> if (e.importance >= ActivityManager.RunningAppProcessInfo.IMPORTANCE_CACHED) bg++ } }
            }
            val listener = PayListener.live != null
            // (4 Dec: when the reader last really got a notification — "connected" alone said nothing about bank messages arriving)
            val seen = try { ctx.getSharedPreferences("attune.listener", Context.MODE_PRIVATE).getLong("seen", 0L) } catch (e: Exception) { 0L }
            val seenTxt = if (seen <= 0L) "never" else { val h = (System.currentTimeMillis() - seen) / 3600_000L; if (h < 1) "under an hour ago" else "$h h ago" }
            val pm = ctx.getSystemService(android.os.PowerManager::class.java)
            val battery = try { if (pm?.isIgnoringBatteryOptimizations(ctx.packageName) == true) "never stopped for battery" else "Android may stop it to save battery" } catch (e: Exception) { "?" }
            val stutters = prefs.getInt("stutters", 0); prefs.edit().putInt("stutters", 0).apply()   // (REPAIR P5 / D5A: since the last health line)
            File(ctx.filesDir, "engine.log").appendText("\nHealth $day (last 24 h): crashes $crash · not responding $anr · out of memory $mem · ended in the background $bg · screen froze $stutters times (≥ 0.4 s) · notification reader " + (if (listener) "connected" else "NOT connected") + " (last notification read: $seenTxt) · $battery\n")
        } catch (e: Exception) {}
    }

    fun check(ctx: Context) {
        if (Build.VERSION.SDK_INT < 30) return
        try {
            val am = ctx.getSystemService(ActivityManager::class.java) ?: return
            val prefs = ctx.getSharedPreferences("attune", Context.MODE_PRIVATE)
            val seen = prefs.getLong("exit_seen", 0L)
            val fresh = am.getHistoricalProcessExitReasons(ctx.packageName, 0, 8).filter { it.timestamp > seen }
            if (fresh.isEmpty()) return
            prefs.edit().putLong("exit_seen", fresh.maxOf { it.timestamp }).apply()
            val model = prefs.getString("model_at_exit", null) ?: Prefs.activeModel(ctx)
            val sb = StringBuilder()
            var newest: JSONObject? = null
            for (e in fresh.sortedBy { it.timestamp }) {
                val (text, unexpected) = why(e.reason, e.status)
                // (a process ended in the background while not in use is ordinary Android housekeeping, not a crash)
                val background = e.importance >= ActivityManager.RunningAppProcessInfo.IMPORTANCE_CACHED
                sb.append("\nApp ended ${Date(e.timestamp)}: $text").append(if (background) " (in the background)" else "")
                    .append(" · ${e.description ?: ""} · memory ${e.pss / 1024} MB (pss) / ${e.rss / 1024} MB (rss)")
                    .append(if (model != null) " · model: $model" else "").append("\n")
                if (e.reason == ApplicationExitInfo.REASON_ANR) try { e.traceInputStream?.use { sb.append(it.bufferedReader().readText().take(4000)).append("\n") } } catch (x: Exception) {}
                if (unexpected) { unexpectedAt = e.timestamp; unexpectedWhy = text + (if (background) " (in the background)" else "") }
                if (unexpected && !background) newest = JSONObject().put("at", e.timestamp).put("why", text).put("reason", e.reason)
                    .put("fg", e.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE)   // v9.9.15: it was on screen
                    .put("memMB", e.pss / 1024).put("model", model ?: JSONObject.NULL).put("desc", e.description ?: "")
            }
            try { File(ctx.filesDir, "engine.log").appendText(sb.toString()) } catch (e: Exception) {}
            last = newest
            // v10.8 (CR3): an unexpected ending while Attune was on screen is kept for the report (the reason, never shown) — the
            // screen-thread crash itself is already kept by MainActivity, so only the other kinds add a line here
            newest?.let { n -> if (n.optBoolean("fg") && n.optInt("reason") != ApplicationExitInfo.REASON_CRASH
                    && n.optInt("reason") != ApplicationExitInfo.REASON_SIGNALED)   // (2 Dec: a system signal — swiped away / the memory manager — is not a crash to report)
                CrashLog.add(ctx, "closed by itself", "${n.optString("why")} · ${n.optString("desc")} · memory ${n.optInt("memMB")} MB" + (if (n.isNull("model")) "" else " · model ${n.optString("model")}"), pending = true) }
        } catch (e: Exception) {}
    }
}
