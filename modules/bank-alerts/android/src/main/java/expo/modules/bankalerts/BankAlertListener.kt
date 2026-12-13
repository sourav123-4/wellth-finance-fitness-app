package expo.modules.bankalerts

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

/**
 * Keeps notifications that look like money moving (an amount plus a debit/credit word), so the
 * app can offer them as entries. Nothing leaves the phone; everything else is ignored.
 */
class BankAlertListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    sbn ?: return
    if (sbn.packageName == packageName) return
    val extras = sbn.notification?.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
      ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
    val all = "$title $text"
    if (!AMOUNT.containsMatchIn(all) || !MONEY_WORDS.containsMatchIn(all)) return
    save(this, JSONObject().apply {
      put("id", "${sbn.packageName}:${sbn.postTime}:${all.hashCode()}")
      put("app", sbn.packageName)
      put("title", title.take(200))
      put("text", text.take(600))
      put("postedAt", sbn.postTime)
    })
  }

  companion object {
    private const val PREFS = "wellth_bank_alerts"
    private const val KEY = "alerts"
    private const val MAX = 200
    private val AMOUNT = Regex("(?:rs\\.?|inr|₹)\\s*[0-9]", RegexOption.IGNORE_CASE)
    private val MONEY_WORDS = Regex("debit|credit|spent|paid|sent|received|withdrawn|transferred|payment", RegexOption.IGNORE_CASE)

    @Synchronized
    fun save(context: Context, alert: JSONObject) {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val list = try { JSONArray(prefs.getString(KEY, "[]")) } catch (e: Exception) { JSONArray() }
      for (i in 0 until list.length()) {
        if (list.optJSONObject(i)?.optString("id") == alert.optString("id")) return
      }
      list.put(alert)
      val start = maxOf(0, list.length() - MAX)
      val kept = JSONArray()
      for (i in start until list.length()) kept.put(list.get(i))
      prefs.edit().putString(KEY, kept.toString()).apply()
    }

    /** Hands back the stored alerts and clears them. */
    @Synchronized
    fun take(context: Context): String {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val raw = prefs.getString(KEY, "[]") ?: "[]"
      prefs.edit().remove(KEY).apply()
      return raw
    }
  }
}
