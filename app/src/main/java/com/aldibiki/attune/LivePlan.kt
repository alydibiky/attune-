package com.aldibiki.attune

/**
 * v10.9.19 (Ali: "option 2" — like Expo Go: a tester app that shows the newest screens without installing a new APK).
 * The pure part of LiveWeb: reading the file list (www/live.txt, "sha1  path" per line, written by web-src/build.sh) and deciding,
 * for a newer list, which files must be downloaded, which can be copied from the copy already on the phone, and which the APK
 * itself already has (those are served from the APK, never downloaded). No Android here, so it is tested on its own
 * (tests/kotlin/LivePlanTest.kt).
 */
object LivePlan {
    private val SHA = Regex("^[0-9a-f]{40}$")

    /** "sha1  path" lines → path → sha1. Anything odd (a path going up a folder, an absolute path, a broken line) is left out. */
    fun parse(text: String): Map<String, String> {
        val out = LinkedHashMap<String, String>()
        for (raw in text.lineSequence()) {
            val line = raw.trim()
            if (line.isEmpty()) continue
            val i = line.indexOf(' ')
            if (i <= 0) continue
            val sha = line.substring(0, i)
            val path = line.substring(i).trim()
            if (!SHA.matches(sha) || !safePath(path)) continue
            out[path] = sha
        }
        return out
    }

    /** Only plain relative paths inside the page's folder: no "..", no leading "/", no backslashes, no Python (PyPack serves it). */
    fun safePath(p: String): Boolean =
        p.isNotEmpty() && p.length < 200 && !p.startsWith("/") && !p.contains('\\') && !p.contains('\u0000') &&
            p.split('/').none { it.isEmpty() || it == "." || it == ".." } && !p.startsWith("py/") &&
            Regex("^[A-Za-z0-9._/-]+$").matches(p)

    data class Plan(val download: List<String>, val copy: List<String>, val fromApk: List<String>)

    /**
     * remote — the newest list; bundled — the APK's own list; have — the list of the copy on the phone now (empty if none).
     * A file the APK has with the same fingerprint is served from the APK; one the phone's copy has is copied; the rest is downloaded.
     */
    fun plan(remote: Map<String, String>, bundled: Map<String, String>, have: Map<String, String>): Plan {
        val dl = ArrayList<String>(); val cp = ArrayList<String>(); val apk = ArrayList<String>()
        for ((p, s) in remote) when {
            bundled[p] == s -> apk += p
            have[p] == s -> cp += p
            else -> dl += p
        }
        return Plan(dl, cp, apk)
    }

    /** The page must have its start file — a list without index.html is never switched to. */
    fun usable(remote: Map<String, String>): Boolean = remote.containsKey("index.html")
}
