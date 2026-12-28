package app.awaz.phone

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

/** One big SOS on the home screen. It opens Awaz listening; nothing is sent before the person confirms. */
class SosWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val view = RemoteViews(context.packageName, R.layout.awaz_sos_widget)
    view.setOnClickPendingIntent(R.id.awaz_sos, StartLink.pending(context))
    manager.updateAppWidget(ids, view)
  }
}
