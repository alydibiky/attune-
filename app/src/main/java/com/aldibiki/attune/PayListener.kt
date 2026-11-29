package com.aldibiki.attune

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

/**
 * v6.27 — "Money tracks itself" (ROADMAP_2026-10-13.md): payment notifications from banks, InstaPay and wallets are
 * read ON THE PHONE and offered to Money, so spending is logged without typing.
 *
 * Android only lets an app read notifications after the person turns on "Notification access" for it in Settings
 * (Attune asks, and says why). Play restricts reading SMS, so SMS is never read — only the notifications other apps
 * post. Of those, only texts that look like money (an amount with a currency, or a debit / credit / transfer word)
 * are kept — the last 200, in the app's private preferences; nothing is sent anywhere. The page reads them with
 * payQueue(), reads each one with paytext.js (the same reader as a shared bank message) and lists them in Money to
 * confirm. Tests: tests/unit/v727paylog.test.mjs (the page side).
 */
class PayListener : NotificationListenerService() {
    companion object {
        /** v10.4: the connected listener (null while Android has it disconnected) — the page's "Check now" reads the shade again. */
        @Volatile var live: PayListener? = null
    }
    // v10.2 (the hard notification run): every notification is cleaned once, here, before anything keeps it — invisible direction marks
    // out, Arabic-Indic / Persian digits → 0-9 (٫ ٬ → . ,), every run of spaces and line breaks → one space (the page does the same)
    private fun clean(s: String): String {
        val b = StringBuilder(s.length)
        for (c in s) when {
            c == '\u200e' || c == '\u200f' || c == '\u061c' || c == '\ufeff' || (c in '\u202a'..'\u202e') || (c in '\u2066'..'\u2069') -> {}
            c in '\u0660'..'\u0669' -> b.append('0' + (c - '\u0660'))
            c in '\u06f0'..'\u06f9' -> b.append('0' + (c - '\u06f0'))
            c == '\u066b' -> b.append('.')
            c == '\u066c' -> b.append(',')
            else -> b.append(c)
        }
        return b.toString().replace(Regex("\\s+"), " ").trim()
    }
    // v9.4 G1: a chat's notification went away (opened / answered / swiped) — the Reply helper stops counting it as waiting
    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        try { if (sbn != null && sbn.packageName != packageName) ChatInbox.gone(applicationContext, sbn) } catch (e: Exception) { }
    }

    // v9.5 (Ali, 5 Nov: "the Recall has only notifications from 29 Oct, why — fix it for good"): Android can stop delivering
    // notifications to a listener (after an app update, or when the phone's battery manager kills it) and never say so. Now:
    // 1) when Android disconnects us we ask to be bound again; 2) on every (re)connect the notifications still on screen are
    // kept, so nothing shown while we were away is lost; 3) the last time one arrived is saved — the app checks it on every open
    // (PayLog.heal) and reconnects by itself when it has been quiet too long; Recall says so if it can't.
    override fun onListenerConnected() {
        super.onListenerConnected()
        try { PayLog.mark(applicationContext, "conn") } catch (e: Exception) { }
        live = this
        // v10.4 (Ali, 18 Nov: "fix the SMS notification for good"): a bank SMS that came while Android had us disconnected is still in
        // the shade — read it now through the same money path (PayLog.add keeps each one once)
        try { rescan() } catch (e: Exception) { }
        try {
            if (RecallLog.isOn(applicationContext)) for (sbn in activeNotifications ?: emptyArray()) {
                if (sbn.packageName == packageName) continue
                val ex = sbn.notification?.extras ?: continue
                val title = ex.getCharSequence("android.title")?.toString().orEmpty()
                val text = (ex.getCharSequence("android.bigText") ?: ex.getCharSequence("android.text"))?.toString().orEmpty()
                val label = try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(sbn.packageName, 0)).toString() } catch (e: Exception) { sbn.packageName }
                try { RecallLog.add(applicationContext, sbn, label, title, text) } catch (e: Exception) { }
            }
        } catch (e: Exception) { }
    }
    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        if (live === this) live = null
        try { if (android.os.Build.VERSION.SDK_INT >= 24) NotificationListenerService.requestRebind(ComponentName(this, PayListener::class.java)) } catch (e: Exception) { }
    }

    // REPAIR P4 (the Android audit: every notification ran Recall, the chat inbox, auto-replies, rules and the money queue on the MAIN
    // thread — on a busy phone, the stutters and the "Attune isn't responding" of 28 Nov): one worker thread does them, in arrival order
    private val worker by lazy { android.os.HandlerThread("attune-notifs").apply { start() } }
    private val work by lazy { android.os.Handler(worker.looper) }
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        live = this
        if (sbn == null) return
        try { work.post { try { PayLog.mark(applicationContext, "seen") } catch (e: Exception) { }; handle(sbn, true) } }
        catch (e: Exception) { handle(sbn, true) }   // (the worker could not start: the old way, never lost)
    }
    override fun onDestroy() { try { worker.quitSafely() } catch (e: Exception) { }; super.onDestroy() }

    /** v10.4: the notifications still on screen, through the money path only (no alerts / auto-replies twice) → how many were looked at. */
    fun rescan(): Int {
        var n = 0
        for (sbn in activeNotifications ?: emptyArray()) { if (sbn.packageName == packageName) continue; handle(sbn, false); n++ }
        try { PayLog.mark(applicationContext, "rescan") } catch (e: Exception) { }
        return n
    }

    /** One notification. fresh = it just arrived (alerts, chats, Recall, rules run); false = read again from the shade (money only). */
    private fun handle(sbn: StatusBarNotification, fresh: Boolean) {
        try {
            if (sbn.packageName == packageName) return
            WatchMatch.smsAllowed = Prefs.smsNotifs(applicationContext)   // the SMS switch (on unless the person turned it off)
            // v9.9 (Ali's Recall screenshot: "Payments · Maps · 50 m · At the roundabout…" ×20): turn-by-turn navigation, a download's
            // progress and other notifications that keep updating are not messages or payments — none of them is kept
            val nf = sbn.notification
            if (sbn.isOngoing || nf?.category == android.app.Notification.CATEGORY_NAVIGATION || nf?.category == android.app.Notification.CATEGORY_PROGRESS
                || nf?.category == android.app.Notification.CATEGORY_TRANSPORT || nf?.category == android.app.Notification.CATEGORY_STOPWATCH) return
            val ex = sbn.notification?.extras ?: return
            val title = ex.getCharSequence("android.title")?.toString().orEmpty()
            var text = (ex.getCharSequence("android.bigText") ?: ex.getCharSequence("android.text"))?.toString().orEmpty()
            // the complete message (Ali: "I want the evidence of the complete real message"): an SMS / chat app's newest message
            // in full when the notification's own line is shorter
            try { (ex.getParcelableArray("android.messages")?.lastOrNull() as? android.os.Bundle)?.getCharSequence("text")?.toString()?.let { if (it.length > text.length) text = it } } catch (e: Exception) { }
            val all = "$title $text"
            // v10.9.10 (Ali: "I have 2 Claude accounts … understand the notification comes from 2 different emails"): Gmail (and most mail
            // apps) write the account the email went to in the notification's small line — kept with the payment, never shown elsewhere
            val acct = (ex.getCharSequence("android.subText")?.toString().orEmpty()).let { s -> Regex("[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+").find(s)?.value?.lowercase().orEmpty() }
            // v10.4: every SMS app notification leaves a short trace (who, whether its words were there, whether it was money) — so the
            // page can say exactly why a bank SMS did or didn't reach Money. Never the words of a message that isn't money.
            val sms = WatchMatch.isSms(sbn.packageName)
            if (sms && fresh) try { SmsDiag.add(applicationContext, sbn.packageName, clean(title), clean(text), PayLog.looksLikeMoney(all), PayLog.isOtp(all), WatchMatch.smsAllowed) } catch (e: Exception) { }
            if (!fresh) {
                if (!PayLog.looksLikeMoney(all) || PayLog.isChatApp(sbn.packageName)) return
                val label = try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(sbn.packageName, 0)).toString() } catch (e: Exception) { sbn.packageName }
                PayLog.add(applicationContext, JSONObject()
                    .put("id", sbn.packageName + ":" + sbn.postTime + ":" + all.hashCode())
                    .put("pkg", sbn.packageName).put("app", label)
                    .put("title", clean(title).take(200)).put("text", clean(text).take(2000)).put("ts", sbn.postTime).put("acct", acct))
                return
            }
            // v6.40: the message alerts the person asked for ("tell me when Ahmed messages me") — before the money check
            try { MessageWatch.check(applicationContext, sbn, title, text) } catch (e: Exception) { }
            // voice step 1.4: the newest chat messages and their reply actions, for "who messaged me?" / "reply to him…"
            // v9.7 (Ali picked M3: auto-reply like Auto Text): a chat message that fits one of the person's rules is answered by itself,
            // through that chat's own Reply (AutoReply.kt)
            try { ChatInbox.add(applicationContext, sbn)?.let { m -> if (!m.optBoolean("ignore")) AutoReply.check(applicationContext, m) } } catch (e: Exception) { }
            // v6.40 Recall: kept for 30 days when the person switched it on (SMS too, never one-time codes)
            try { if (RecallLog.isOn(applicationContext)) RecallLog.add(applicationContext, sbn, try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(sbn.packageName, 0)).toString() } catch (e: Exception) { sbn.packageName }, title, text) } catch (e: Exception) { }
            if (!PayLog.looksLikeMoney(all)) return
            // v9.9.9 (Ali: a WhatsApp work group talking about wages became "income"): people talk about money in chat apps —
            // that is never a payment (paylog.js CHAT_APP, the same list); bank SMS (the Messages app) stays
            if (PayLog.isChatApp(sbn.packageName)) {
                // v9.9.11 A2: money in a chat Attune was never taught about → ask once on a notification (Mine / Not money / Reply…)
                try { val lbl = try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(sbn.packageName, 0)).toString() } catch (e: Exception) { sbn.packageName }
                    NoteAsk.maybeAsk(applicationContext, sbn.packageName, lbl, title, text) } catch (e: Exception) { }
                return
            }
            val label = try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(sbn.packageName, 0)).toString() } catch (e: Exception) { sbn.packageName }
            try { AutoRules.check(applicationContext, sbn, label, title, text) } catch (e: Exception) { }   // v6.41 C3: the person's automations
            PayLog.add(applicationContext, JSONObject()
                .put("id", sbn.packageName + ":" + sbn.postTime + ":" + all.hashCode())
                .put("pkg", sbn.packageName).put("app", label)
                .put("title", clean(title).take(200)).put("text", clean(text).take(2000)).put("ts", sbn.postTime).put("acct", acct))
        } catch (e: Exception) { }
    }
}

object PayLog {
    private val CHAT = Regex("(?i)whatsapp|telegram|messenger|com\\.facebook\\.orca|instagram|securesms|org\\.signal|viber|slack|microsoft\\.teams|discord|imo\\.android|botim|tencent\\.mm|jp\\.naver\\.line|snapchat|skype|zoom|kakao|tiktok")
    fun isChatApp(pkg: String): Boolean = CHAT.containsMatchIn(pkg)
    private const val PREFS = "attune.paylog"
    private const val KEY = "items"
    private const val MAX = 200

    // an amount next to a currency, or a money word next to a number — v6.27 worldwide: any 3-letter currency code
    // (USD, EUR, INR…) or currency sign, and the money words of the common banking languages; plus the words of free
    // trials and renewals ("your trial ends", "renews on") for the Deadline Radar
    private val CUR = Regex("(\\d[\\d,٬.٫' ]*\\s*([A-Z]{3}\\b|LE\\b|L\\.E|le\\b|l\\.e|[\$€£¥₹₺₽₩₦₱฿₫৳₪₴₵]|R\\$|zł|Kč|kr\\b|Rp|RM|Rs\\.?|Ksh|جنيه|ج\\.م|جم|ريال|درهم|دينار|دولار|يورو|руб|грн|元|円|원))|(([A-Z]{3}|[\$€£¥₹₺₽₩₦₱฿₫৳₪₴₵]|R\\$|Rp|RM|Rs\\.?|Ksh|جنيه|ج\\.م)\\s*\\d)")
    private val WORD = Regex("(?i)(debited|credited|purchase|payment|paid|received|transfer|withdraw|deposit|spent|charged|refund|instapay|upi|pix|trial|renew|subscription|billing|invoice|receipt|warranty|expires|débit|crédit|paiement|achat|virement|prélèvement|remboursement|essai|abonnement|cargo|abono|pago|compra|transferencia|reembolso|prueba|suscripci|pagamento|compra|transferência|estorno|assinatura|zahlung|gutschrift|überweisung|lastschrift|abbuchung|probe|abo|kündig|addebito|accredito|bonifico|rimborso|prova|abbonamento|ödeme|harcama|havale|iade|deneme|abonelik|pembayaran|transfer|langganan|uji coba|списан|зачислен|оплата|перевод|подписк|支付|付款|收到|订阅|결제|입금|구독|支払|入金|خصم|إيداع|ايداع|تحويل|سحب|شراء|استلام|دفع|مدفوعات|رصيد|اشتراك|تجربة|تجديد)")
    private val NUM = Regex("[\\d٠-٩]{2,}")

    // v6.29 (privacy policy + Play review): one-time codes are never kept, even when the message also names an amount
    private val OTP = Regex("""(?i)\b(otp|one[- ]time (pass(word|code)?|code)|verification code|security code|passcode|auth(entication)? code|2fa)\b|رمز التحقق|كود التحقق|رمز التفعيل|كلمة المرور لمرة واحدة|الرمز السري|كود التفعيل|رقم سري""")
    /** A one-time code (OTP) — never kept anywhere, SMS or not. */
    fun isOtp(s: String): Boolean = OTP.containsMatchIn(s)
    fun looksLikeMoney(s: String): Boolean = s.length in 8..2000 && !OTP.containsMatchIn(s) && (CUR.containsMatchIn(s) || (WORD.containsMatchIn(s) && NUM.containsMatchIn(s)))

    @Synchronized fun add(ctx: Context, item: JSONObject) {
        val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val arr = try { JSONArray(p.getString(KEY, "[]")) } catch (e: Exception) { JSONArray() }
        for (i in 0 until arr.length()) if (arr.optJSONObject(i)?.optString("id") == item.optString("id")) return   // the same notification, updated
        val out = JSONArray()
        val start = maxOf(0, arr.length() - (MAX - 1))
        for (i in start until arr.length()) out.put(arr.get(i))
        out.put(item)
        p.edit().putString(KEY, out.toString()).apply()
    }

    @Synchronized fun list(ctx: Context): String = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]") ?: "[]"

    /** Forget the given ids (the page has handled them: confirmed or dismissed). */
    @Synchronized fun remove(ctx: Context, idsJson: String) {
        val ids = try { JSONArray(idsJson) } catch (e: Exception) { JSONArray() }
        val drop = HashSet<String>(); for (i in 0 until ids.length()) drop.add(ids.optString(i))
        val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val arr = try { JSONArray(p.getString(KEY, "[]")) } catch (e: Exception) { JSONArray() }
        val out = JSONArray()
        for (i in 0 until arr.length()) { val o = arr.optJSONObject(i) ?: continue; if (!drop.contains(o.optString("id"))) out.put(o) }
        p.edit().putString(KEY, out.toString()).apply()
    }

    // ---- v9.5: is the listener really receiving? ("seen" = the last notification that arrived, "conn" = the last connect) ----
    private const val HP = "attune.listener"
    fun mark(ctx: Context, k: String) { ctx.getSharedPreferences(HP, Context.MODE_PRIVATE).edit().putLong(k, System.currentTimeMillis()).apply() }
    fun health(ctx: Context): String {
        val p = ctx.getSharedPreferences(HP, Context.MODE_PRIVATE)
        return JSONObject().put("on", enabled(ctx)).put("seen", p.getLong("seen", 0L)).put("conn", p.getLong("conn", 0L)).put("healed", p.getLong("healed", 0L)).toString()
    }
    /** Called on every app open: access is on but nothing arrived for `quietH` hours → ask Android to bind us again; still quiet
     *  (or `force`) → switch the listener off and on, which makes Android connect it afresh (at most every 6 hours). */
    fun heal(ctx: Context, force: Boolean = false, quietH: Int = 1): Boolean {   // v9.9.17 (Ali: "notifications stopped working from 3pm"): 1 quiet hour, not 3
        if (!enabled(ctx)) return false
        val p = ctx.getSharedPreferences(HP, Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        val last = maxOf(p.getLong("seen", 0L), p.getLong("conn", 0L))
        if (!force && last > 0 && now - last < quietH * 3600_000L) return false
        val cn = ComponentName(ctx, PayListener::class.java)
        try { if (android.os.Build.VERSION.SDK_INT >= 24) NotificationListenerService.requestRebind(cn) } catch (e: Exception) { }
        if (force || now - p.getLong("healed", 0L) > 1 * 3600_000L) {
            try {
                val pm = ctx.packageManager
                pm.setComponentEnabledSetting(cn, android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED, android.content.pm.PackageManager.DONT_KILL_APP)
                pm.setComponentEnabledSetting(cn, android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED, android.content.pm.PackageManager.DONT_KILL_APP)
                p.edit().putLong("healed", now).apply()
            } catch (e: Exception) { }
        }
        return true
    }

    /** Is Notification access on for Attune? */
    fun enabled(ctx: Context): Boolean {
        val flat = Settings.Secure.getString(ctx.contentResolver, "enabled_notification_listeners") ?: return false
        val me = ComponentName(ctx, PayListener::class.java).flattenToString()
        return flat.split(":").any { it == me }
    }

    /** Open Android's Notification access screen (the person turns Attune on there). */
    fun openSettings(ctx: Context) {
        // v8.9 (Ali: "make it a pop up in the app"): on Android 11+ straight to Attune's own switch, not the list of every app
        if (android.os.Build.VERSION.SDK_INT >= 30) try {
            ctx.startActivity(Intent("android.settings.NOTIFICATION_LISTENER_DETAIL_SETTINGS")
                .putExtra("android.provider.extra.NOTIFICATION_LISTENER_COMPONENT_NAME", ComponentName(ctx, PayListener::class.java).flattenToString())
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return
        } catch (e: Exception) { }
        try { ctx.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
    }
}

/**
 * v10.4 (Ali, 18 Nov 2026: "fix the SMS notification for good"): the last 20 SMS-app notifications, as a short trace — when, which app,
 * the sender's name, whether the message's words were in the notification (some Messages apps hide them: "1 new message"), whether it
 * looked like money, whether it was a one-time code. Never the words themselves. The page's bank check (bankcheck.js) reads it to say
 * exactly what is happening: nothing arrives, the words are hidden, the messages aren't from a bank, or they are waiting in Money.
 */
object SmsDiag {
    private const val PREFS = "attune.smsdiag"
    private val GENERIC = Regex("(?i)^(\\d+\\s+)?(new )?(messages?|conversations?|sms)( received)?$|^\\d+ new messages?|^new message$|^message$|^رسال(ة|ه) جديد(ة|ه)$|^رسائل جديدة$|^\\d+ رسائل جديدة$|^nouveau message$|^nuevo mensaje$|^neue nachricht$|^yeni mesaj$")
    /** Are the words of the message missing from its notification? */
    fun hidden(text: String): Boolean { val t = text.trim(); return t.isEmpty() || GENERIC.containsMatchIn(t) }
    @Synchronized fun add(ctx: Context, pkg: String, from: String, text: String, money: Boolean, otp: Boolean, sw: Boolean) {
        val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val arr = try { JSONArray(p.getString("items", "[]")) } catch (e: Exception) { JSONArray() }
        val out = JSONArray(); val start = maxOf(0, arr.length() - 19)
        for (i in start until arr.length()) out.put(arr.get(i))
        out.put(JSONObject().put("ts", System.currentTimeMillis()).put("pkg", pkg).put("from", from.take(40))
            .put("hidden", hidden(text)).put("money", money).put("otp", otp).put("sw", sw))
        p.edit().putString("items", out.toString()).apply()
    }
    fun list(ctx: Context): String = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("items", "[]") ?: "[]"
}
