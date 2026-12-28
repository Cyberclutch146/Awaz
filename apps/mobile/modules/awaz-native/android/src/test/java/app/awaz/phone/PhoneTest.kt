package app.awaz.phone

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class PhoneTest {
  @Test fun `no emergency or short number gets through`() {
    for (number in listOf("112", "+91112", "+112", "100", "108", "1091", "911", "", "+91 112", "112,9800000001", "9800000001", "+0112000000000", "+91980000000a", "*112#")) {
      assertThrows(number, IllegalArgumentException::class.java) { Numbers.check(number) }
    }
    assertEquals("+919800000001", Numbers.check("+919800000001"))
  }

  @Test fun `a message has gone when its last part has, in any order`() {
    val said = mutableListOf<Int?>()
    val parts = Parts(3) { said += it }
    parts.result(2, null); parts.result(0, null); parts.result(0, null)
    assertEquals(emptyList<Int?>(), said)
    parts.result(1, null)
    assertEquals(listOf<Int?>(null), said)
  }

  @Test fun `one lost part fails the message, once`() {
    val said = mutableListOf<Int?>()
    val parts = Parts(3) { said += it }
    parts.result(0, null); parts.result(1, 4); parts.result(2, 4); parts.result(1, null)
    assertEquals(listOf<Int?>(4), said)
  }
}
