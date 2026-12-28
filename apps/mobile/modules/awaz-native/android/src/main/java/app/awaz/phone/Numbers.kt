package app.awaz.phone

/**
 * The last gate before the SIM. The app has checked already; this one holds even if the app is wrong.
 * An emergency number is never a full number, so nothing shorter than ten digits after the plus gets through.
 */
object Numbers {
  private val full = Regex("""\+[1-9]\d{9,14}""")

  fun check(number: String): String {
    require(full.matches(number)) { "Not a full number" }
    return number
  }
}
