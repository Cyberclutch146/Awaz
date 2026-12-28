package app.awaz.phone

/**
 * Follows one call by looking once a second whether the phone is in a call. A phone does not tell an ordinary app more
 * than that: not whether anyone answered.
 */
class CallWatch(private val startWithin: Int = 20, private val quietFor: Int = 2) {
  private var looks = 0
  private var quiet = 0

  /** Seconds in the call so far. 0 before it starts. */
  var talking = 0
    private set

  /** True when it is over, or never started. */
  fun over(inCall: Boolean): Boolean {
    looks++
    if (inCall) {
      quiet = 0
      talking++
      return false
    }
    quiet++
    // The sound may switch for a moment when a call connects, so one quiet look is not the end.
    return if (talking > 0) quiet >= quietFor else looks >= startWithin
  }
}
