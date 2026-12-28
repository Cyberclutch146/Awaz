package app.awaz.phone

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.telephony.SmsManager
import android.telephony.SmsMessage
import android.telephony.SubscriptionManager
import java.util.concurrent.atomic.AtomicInteger

/** `code` is Android's reason, or [TIMED_OUT] when it never gave one. */
class SmsFailed(val code: Int) : Exception("SMS not sent ($code)")

class SmsSender(private val context: Context) {
  /** `done` when it has left this phone or could not; `arrived` when the network says that it is on theirs, if it ever does. */
  fun send(to: String, text: String, arrived: () -> Unit = {}, done: (SmsFailed?) -> Unit) {
    val number = Numbers.check(to)
    val sms = manager()
    val texts = sms.divideMessage(text)
    val action = "${context.packageName}.SMS_SENT.${next.getAndIncrement()}"
    val main = Handler(Looper.getMainLooper())

    lateinit var parts: Parts
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(c: Context, intent: Intent) {
        parts.result(intent.getIntExtra(PART, 0), if (resultCode == Activity.RESULT_OK) null else resultCode)
      }
    }
    // Some phones never report back. The app then tries again: twice is better than never.
    val giveUp = Runnable { parts.result(0, TIMED_OUT) }
    parts = Parts(texts.size) { failure ->
      main.removeCallbacks(giveUp)
      runCatching { context.unregisterReceiver(receiver) }
      done(failure?.let(::SmsFailed))
    }

    if (Build.VERSION.SDK_INT >= 33) {
      context.registerReceiver(receiver, IntentFilter(action), Context.RECEIVER_NOT_EXPORTED)
    } else {
      @Suppress("UnspecifiedRegisterReceiverFlag")
      context.registerReceiver(receiver, IntentFilter(action))
    }
    main.postDelayed(giveUp, WAIT_MS)

    val sent = ArrayList(texts.indices.map { part ->
      val intent = Intent(action).setPackage(context.packageName).putExtra(PART, part)
      // Each part needs its own request code, or Android hands all of them the last one's extras.
      PendingIntent.getBroadcast(context, part, intent, PendingIntent.FLAG_ONE_SHOT or PendingIntent.FLAG_IMMUTABLE)
    })
    val reports = runCatching { reports(texts.size, arrived) }.getOrNull()
    try {
      sms.sendMultipartTextMessage(number, null, texts, sent, reports)
    } catch (e: Exception) {
      parts.result(0, SmsManager.RESULT_ERROR_GENERIC_FAILURE)
    }
  }

  /** Delivery reports: many networks send them, some never do. Nothing waits for them. */
  private fun reports(count: Int, arrived: () -> Unit): ArrayList<PendingIntent> {
    val action = "${context.packageName}.SMS_ARRIVED.${next.getAndIncrement()}"
    val main = Handler(Looper.getMainLooper())
    lateinit var all: Parts
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(c: Context, intent: Intent) {
        val pdu = intent.getByteArrayExtra("pdu") ?: return
        val status = runCatching { SmsMessage.createFromPdu(pdu, intent.getStringExtra("format"))?.status }.getOrNull()
        // 0 is "received by the phone". Anything else is "still trying" or "given up", and neither is news to act on.
        if (status == 0) all.result(intent.getIntExtra(PART, 0), null)
      }
    }
    val forget = Runnable { runCatching { context.unregisterReceiver(receiver) } }
    all = Parts(count) {
      main.removeCallbacks(forget)
      forget.run()
      arrived()
    }
    if (Build.VERSION.SDK_INT >= 33) {
      context.registerReceiver(receiver, IntentFilter(action), Context.RECEIVER_NOT_EXPORTED)
    } else {
      @Suppress("UnspecifiedRegisterReceiverFlag")
      context.registerReceiver(receiver, IntentFilter(action))
    }
    main.postDelayed(forget, REPORT_MS)
    // The phone writes the report into the intent, so from Android 12 it has to be marked as open to that.
    val open = if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
    return ArrayList((0 until count).map { part ->
      val intent = Intent(action).setPackage(context.packageName).putExtra(PART, part)
      PendingIntent.getBroadcast(context, part, intent, PendingIntent.FLAG_ONE_SHOT or open)
    })
  }

  /** With two SIMs and "ask every time" there is no default, and Android would show a question no one can answer in time. */
  @Suppress("DEPRECATION")
  private fun manager(): SmsManager {
    val chosen = SubscriptionManager.getDefaultSmsSubscriptionId()
    val sim = if (chosen != SubscriptionManager.INVALID_SUBSCRIPTION_ID) chosen else SubscriptionManager.getDefaultSubscriptionId()
    return when {
      sim == SubscriptionManager.INVALID_SUBSCRIPTION_ID -> SmsManager.getDefault()
      Build.VERSION.SDK_INT >= 31 -> context.getSystemService(SmsManager::class.java)?.createForSubscriptionId(sim) ?: SmsManager.getDefault()
      else -> SmsManager.getSmsManagerForSubscriptionId(sim)
    }
  }

  companion object {
    const val TIMED_OUT = -100
    private const val PART = "part"
    private const val WAIT_MS = 45_000L
    private const val REPORT_MS = 2 * 3600_000L
    private val next = AtomicInteger()
  }
}
