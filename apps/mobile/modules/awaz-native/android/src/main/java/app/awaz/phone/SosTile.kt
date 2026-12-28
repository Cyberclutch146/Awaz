package app.awaz.phone

import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/** SOS among the quick settings, two swipes from anywhere. A locked phone asks to be unlocked first. */
class SosTile : TileService() {
  override fun onStartListening() {
    qsTile?.apply {
      state = Tile.STATE_INACTIVE // Never "on": it is a button, not a switch.
      updateTile()
    }
  }

  override fun onClick() {
    if (isLocked) unlockAndRun(::open) else open()
  }

  @Suppress("DEPRECATION", "StartActivityAndCollapseDeprecated")
  private fun open() {
    if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(StartLink.pending(this)) else startActivityAndCollapse(StartLink.intent(this))
  }
}
