package app.awaz.phone

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import java.util.Locale

/** Rings one contact from the SIM. Emergency numbers never pass [Numbers.check], and Android would not let them. */
class Dialer(private val context: Context) {
  private val main = Handler(Looper.getMainLooper())
  private val audio = context.getSystemService(AudioManager::class.java)

  /** With a `script` the call goes on the speaker and the phone reads it out. `done` when the call is over, with whether one was seen at all. */
  fun ring(to: String, script: String, language: String, done: (Boolean) -> Unit) {
    val number = Numbers.check(to)
    // A second call would put the first on hold, and the first may be to 112.
    check(!simCall()) { "Already in a call" }
    // Another app that holds the sound as in a call, or forgot to let go of it, is not this call.
    val held = inCall()
    context.startActivity(Intent(Intent.ACTION_CALL, Uri.fromParts("tel", number, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    val watch = CallWatch()
    val reader = if (script.isBlank()) null else Reader(script, language)
    main.postDelayed(object : Runnable {
      override fun run() {
        if (watch.over(if (held) simCall() else inCall())) {
          reader?.stop()
          return done(watch.talking > 0)
        }
        if (reader != null && watch.talking > 0) {
          // The phone switches its sound when the call connects and undoes an earlier choice, so ask a few times.
          if (watch.talking in SPEAKER_AT) speaker()
          if (watch.talking >= READ_AFTER && (watch.talking - READ_AFTER) % READ_EVERY == 0) reader.read()
        }
        main.postDelayed(this, 1_000)
      }
    }, 1_000)
  }

  /** A call over the SIM, not one inside another app. */
  fun simCall() = audio?.mode == AudioManager.MODE_IN_CALL

  fun inCall() = audio != null && audio.mode.let { it == AudioManager.MODE_IN_CALL || it == AudioManager.MODE_IN_COMMUNICATION }

  @Suppress("DEPRECATION")
  private fun speaker() {
    val audio = audio ?: return
    if (Build.VERSION.SDK_INT >= 31) {
      audio.availableCommunicationDevices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }?.let(audio::setCommunicationDevice)
    } else {
      audio.isSpeakerphoneOn = true
    }
  }

  /** The other side hears it only as well as this phone's microphone picks up its own speaker. */
  private inner class Reader(private val script: String, language: String) {
    private var ready = false
    private val voice: TextToSpeech = TextToSpeech(context) { status -> if (status == TextToSpeech.SUCCESS) start(language) }

    private fun start(language: String) {
      voice.language = Locale.forLanguageTag(language)
      voice.setAudioAttributes(
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build(),
      )
      ready = true
    }

    fun read() {
      // Still reading: then it is not started over.
      if (ready && !voice.isSpeaking) voice.speak(script, TextToSpeech.QUEUE_FLUSH, Bundle(), "call")
    }

    fun stop() {
      voice.stop()
      voice.shutdown()
    }
  }

  private companion object {
    val SPEAKER_AT = setOf(1, 3, 6, 10)
    const val READ_AFTER = 4
    const val READ_EVERY = 5
  }
}
