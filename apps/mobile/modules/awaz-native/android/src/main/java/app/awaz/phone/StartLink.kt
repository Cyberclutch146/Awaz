package app.awaz.phone

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import java.util.UUID

/**
 * How the widget and the tile open Awaz listening. Any app or web page can open an awaz:// link, so this one carries a
 * key that only this phone's Awaz knows. Without it the app just opens.
 */
object StartLink {
  @Synchronized
  fun key(context: Context): String {
    val kept = context.getSharedPreferences("awaz_start", Context.MODE_PRIVATE)
    return kept.getString("key", null) ?: UUID.randomUUID().toString().also { kept.edit().putString("key", it).apply() }
  }

  fun intent(context: Context): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse("awaz://start?key=${key(context)}"))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

  fun pending(context: Context): PendingIntent =
    PendingIntent.getActivity(context, 0, intent(context), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
}
