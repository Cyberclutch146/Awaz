package app.awaz.phone

/**
 * The last gate before the SIM. The app has checked already; this one holds even if the app is wrong.
 * An emergency number is never a full number, so nothing shorter than ten digits after the plus gets through.
 * The few that look like an ordinary number are listed, here as in `packages/shared/src/delivery/regions.ts`.
 */
object Numbers {
  private val full = Regex("""\+[1-9]\d{9,14}""")
  private val emergency = setOf("+917233000100", "+917570000100")

  fun check(number: String): String {
    require(full.matches(number)) { "Not a full number" }
    require(number !in emergency) { "An emergency number" }
    return number
  }
}
