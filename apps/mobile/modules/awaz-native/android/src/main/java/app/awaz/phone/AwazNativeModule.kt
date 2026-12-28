package app.awaz.phone

import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AwazNativeModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AwazNative")

    AsyncFunction("sendSms") { to: String, text: String, promise: Promise ->
      SmsSender(context).send(to, text) { failure ->
        if (failure == null) promise.resolve(null)
        else promise.reject(CodedException(if (failure.code == SmsSender.TIMED_OUT) "ERR_SMS_NO_WORD" else "ERR_SMS_${failure.code}", failure.message, failure))
      }
    }

    Function("placeCall") { to: String -> Dialer(context).call(to) }
  }
}
