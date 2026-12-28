package app.awaz.phone

/** A long message leaves in parts. Reports once: when all have gone, or at the first that did not. */
class Parts(private val count: Int, private val done: (failure: Int?) -> Unit) {
  private val gone = mutableSetOf<Int>()
  private var finished = false

  @Synchronized
  fun result(part: Int, failure: Int?) {
    if (finished) return
    if (failure == null) {
      gone += part
      if (gone.size < count) return
    }
    finished = true
    done(failure)
  }
}
