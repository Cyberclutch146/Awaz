package app.awaz.phone

import android.content.Context
import android.content.Intent
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper

class Dialer(private val context: Context) {
  fun call(to: String) {
    val number = Numbers.check(to)
    context.startActivity(Intent(Intent.ACTION_CALL, Uri.fromParts("tel", number, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    // The phone switches its sound when the call connects and undoes an earlier choice, so ask a few times.
    val main = Handler(Looper.getMainLooper())
    longArrayOf(1_000, 3_000, 6_000, 10_000).forEach { main.postDelayed({ speaker() }, it) }
  }

  @Suppress("DEPRECATION")
  private fun speaker() {
    val audio = context.getSystemService(AudioManager::class.java) ?: return
    if (audio.mode != AudioManager.MODE_IN_CALL && audio.mode != AudioManager.MODE_IN_COMMUNICATION) return
    if (Build.VERSION.SDK_INT >= 31) {
      audio.availableCommunicationDevices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }?.let(audio::setCommunicationDevice)
    } else {
      audio.isSpeakerphoneOn = true
    }
  }
}
