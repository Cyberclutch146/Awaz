package app.awaz.phone

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.telephony.TelephonyManager

/** What could stop a message or a call on this phone. Needs no permission. */
class PhoneState(private val context: Context) {
  fun read(): Map<String, Boolean> = mapOf(
    "sim" to sim(),
    "airplane" to (Settings.Global.getInt(context.contentResolver, Settings.Global.AIRPLANE_MODE_ON, 0) != 0),
    "batteryFree" to (context.getSystemService(PowerManager::class.java)?.isIgnoringBatteryOptimizations(context.packageName) ?: true),
  )

  @Suppress("DEPRECATION")
  fun appVersion(): String {
    val app = context.packageManager.getPackageInfo(context.packageName, 0)
    return "${context.applicationInfo.loadLabel(context.packageManager)} ${app.versionName} (${app.versionCode})"
  }

  @Suppress("DEPRECATION")
  private fun sim(): Boolean {
    val phone = context.getSystemService(TelephonyManager::class.java) ?: return false
    if (phone.simState == TelephonyManager.SIM_STATE_READY) return true
    // The first slot may be empty while the second has the card.
    if (Build.VERSION.SDK_INT < 26) return false
    val slots = if (Build.VERSION.SDK_INT >= 30) phone.activeModemCount else phone.phoneCount
    return (0 until slots).any { phone.getSimState(it) == TelephonyManager.SIM_STATE_READY }
  }

  /** The languages this phone can speak without internet, like "bn". */
  fun offlineVoices(done: (List<String>) -> Unit) {
    var voice: TextToSpeech? = null
    voice = TextToSpeech(context) { status ->
      val languages = if (status != TextToSpeech.SUCCESS) emptyList() else runCatching {
        voice?.voices.orEmpty()
          .filter { !it.isNetworkConnectionRequired && TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty() }
          .map { it.locale.language }.distinct()
      }.getOrDefault(emptyList())
      voice?.shutdown()
      done(languages)
    }
  }

  fun openBatterySettings() =
    context.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}
