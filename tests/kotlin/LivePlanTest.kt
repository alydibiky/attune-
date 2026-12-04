// v10.9.19: the tester build's file list and plan (LivePlan.kt) — run by tests/kotlin/run.sh
import com.aldibiki.attune.LivePlan

var fails = 0
fun ok(c: Boolean, m: String) { println((if (c) "PASS " else "FAIL ") + m); if (!c) fails++ }

fun main() {
    val a = "a".repeat(40); val b = "b".repeat(40); val c = "c".repeat(40)
    val list = LivePlan.parse("$a  index.html\n$b  app/entry.js\n\n$c  ../etc/passwd\n$c  /abs.js\nnot a line\n$c  py/pyodide.asm.wasm\n$c  app\\x.js\nZZZ  bad.js\n")
    ok(list == mapOf("index.html" to a, "app/entry.js" to b), "only safe lines are read (no “..”, no absolute path, no Python, no backslash): $list")
    val remote = mapOf("index.html" to b, "app/entry.js" to b, "app/c-NEW.js" to c, "fonts/x.woff2" to a)
    val bundled = mapOf("index.html" to a, "app/entry.js" to b, "fonts/x.woff2" to a)
    val have = mapOf("app/c-NEW.js" to c)
    val p = LivePlan.plan(remote, bundled, have)
    ok(p.download == listOf("index.html"), "a changed file is downloaded: ${p.download}")
    ok(p.copy == listOf("app/c-NEW.js"), "a file the phone's copy already has is copied, not downloaded: ${p.copy}")
    ok(p.fromApk.toSet() == setOf("app/entry.js", "fonts/x.woff2"), "a file the APK has is served from the APK: ${p.fromApk}")
    ok(!LivePlan.usable(mapOf("app/entry.js" to a)) && LivePlan.usable(remote), "a list without index.html is never used")
    println(if (fails == 0) "ALL PASSED" else "$fails FAILED")
    if (fails > 0) kotlin.system.exitProcess(1)
}
