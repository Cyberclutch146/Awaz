package app.awaz.phone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * Keeps Awaz working behind a phone call or a dark screen. React Native stops its timers there, unless a task like this
 * one is running. The task itself is in `src/lib/awake.ts`; it ends when there is nothing left to send.
 */
class SendingService : HeadlessJsTaskService() {
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    try {
      show()
      super.onStartCommand(intent, flags, startId)
    } catch (e: Exception) {
      stopSelf()
    }
    // Started again by Android, the app would have no screen and nothing to go on with. It resumes when it is opened.
    return START_NOT_STICKY
  }

  override fun getTaskConfig(intent: Intent?) = HeadlessJsTaskConfig(TASK, Arguments.createMap(), LONGEST_MS, true)

  private fun show() {
    if (Build.VERSION.SDK_INT >= 34) startForeground(ID, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    else startForeground(ID, notification())
  }

  /** Says only that Awaz is open: somebody else may be looking at the phone. */
  @Suppress("DEPRECATION")
  private fun notification(): Notification {
    val builder = if (Build.VERSION.SDK_INT >= 26) {
      getSystemService(NotificationManager::class.java)
        ?.createNotificationChannel(NotificationChannel(CHANNEL, getString(R.string.awaz_open), NotificationManager.IMPORTANCE_LOW))
      Notification.Builder(this, CHANNEL)
    } else {
      Notification.Builder(this)
    }
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      builder.setContentIntent(PendingIntent.getActivity(this, 1, it, PendingIntent.FLAG_IMMUTABLE))
    }
    return builder.setSmallIcon(R.drawable.awaz_sos_tile).setContentTitle(getString(R.string.awaz_open)).setOngoing(true).build()
  }

  companion object {
    private const val TASK = "AwazSending"
    private const val CHANNEL = "awaz_open"
    private const val ID = 112_001
    /** A little longer than the limit in JavaScript, which normally comes first. */
    private const val LONGEST_MS = 3 * 3_600_000L + 60_000L

    /** False when Android does not allow it, for example because the app is not on screen. */
    fun start(context: Context): Boolean = try {
      // Not startForegroundService: Android ends the whole app when that is refused a moment later. Awaz is on screen
      // here, so it may start a plain service, which then puts itself in the foreground.
      context.startService(Intent(context, SendingService::class.java)) != null
    } catch (e: RuntimeException) {
      false
    }
  }
}
