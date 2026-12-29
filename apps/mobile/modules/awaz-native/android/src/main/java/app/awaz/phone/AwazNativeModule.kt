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

    Events("onSmsArrived")

    AsyncFunction("sendSms") { to: String, text: String, incident: String, promise: Promise ->
      SmsSender(context).send(to, text, { sendEvent("onSmsArrived", mapOf("incident" to incident, "to" to to)) }) { failure ->
        if (failure == null) promise.resolve(null)
        else promise.reject(CodedException(if (failure.code == SmsSender.TIMED_OUT) "ERR_SMS_NO_WORD" else "ERR_SMS_${failure.code}", failure.message, failure))
      }
    }

    // Resolves when the call is over, with whether the phone was in a call at all. `script` is empty when nothing may be said aloud.
    AsyncFunction("ring") { to: String, script: String, language: String, promise: Promise ->
      Dialer(context).ring(to, script, language) { promise.resolve(it) }
    }

    Function("inCall") { Dialer(context).inCall() }
    Function("simCall") { Dialer(context).simCall() }
    Function("appVersion") { PhoneState(context).appVersion() }
    Function("phoneState") { PhoneState(context).read() }
    AsyncFunction("offlineVoices") { promise: Promise -> PhoneState(context).offlineVoices { promise.resolve(it) } }
    Function("openBatterySettings") { PhoneState(context).openBatterySettings() }
    Function("stayAwake") { SendingService.start(context) }
    Function("startKey") { StartLink.key(context) }
  }
}
