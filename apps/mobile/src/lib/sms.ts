import { CannotSend, emergencyNumber, MaybeSent, mayContact, type RegionId } from '@awaz/shared';
import { sendSMSAsync } from 'expo-sms';
import { Linking, PermissionsAndroid } from 'react-native';
import AwazNative from '../../modules/awaz-native';
import { HAND_SMS, MAY_CONTACT, PRETEND, REAL_112, SIMULATED_112, TRY } from './config';

/** Whether this build can call by itself: Android, not in Expo Go, and not the one that is only for looking. */
export const callsByItself = AwazNative !== null && !TRY;
export const sendsByItself = callsByItself && !HAND_SMS;

const pretend = (ms = 1200) => new Promise<'pretend'>((done) => setTimeout(() => done('pretend'), ms));

/** Sends one message from the phone's own SIM. */
export async function sendSms(to: string, text: string, incident: string): Promise<'sent' | 'pretend'> {
  const number = mayContact(to, MAY_CONTACT);
  if (!number) {
    if (PRETEND) return pretend();
    throw new CannotSend();
  }
  if (!AwazNative || HAND_SMS || !(await PermissionsAndroid.check('android.permission.SEND_SMS'))) throw new CannotSend();
  try {
    await AwazNative.sendSms(number, text, incident);
  } catch (error) {
    // No signal, or the radio is off: passed on as it is, and tried again.
    throw (error as { code?: string }).code === 'ERR_SMS_NO_WORD' ? new MaybeSent() : error;
  }
  return 'sent';
}

/** Hears when a message is on the other phone. Many networks say so, some never do. */
export const onArrived = (hear: (incident: string, to: string) => void) =>
  AwazNative?.addListener('onSmsArrived', ({ incident, to }) => hear(incident, to));

/** Rings one contact from the SIM, and resolves when the call is over. An empty script says nothing aloud. */
export async function ring(to: string, script: string, language: string): Promise<'rang' | 'pretend'> {
  const number = mayContact(to, MAY_CONTACT);
  if (!number && PRETEND) return pretend(4000);
  if (!number || !AwazNative || !(await PermissionsAndroid.check('android.permission.CALL_PHONE'))) throw new CannotSend();
  await AwazNative.ring(number, script, language);
  return 'rang';
}

/** Whether the phone is in any call. One more would put it on hold, and it may be the one to 112. */
export const inCall = () => {
  try {
    return AwazNative?.inCall() ?? false;
  } catch {
    return false;
  }
};

const emergency = (way: 'call' | 'text', region: RegionId | null) =>
  emergencyNumber(way, region ?? 'other', REAL_112, mayContact(SIMULATED_112, MAY_CONTACT));

/**
 * Opens the phone's own dialer with the emergency number in it. The last press is the person's: Android lets no
 * ordinary app call an emergency number by itself. Outside a release this is the simulated number.
 */
export async function openEmergencyCall(region: RegionId | null): Promise<'opened' | 'pretend'> {
  const number = emergency('call', region);
  if (!number && PRETEND) return pretend();
  if (!number) throw new CannotSend();
  await Linking.openURL(`tel:${number}`);
  return 'opened';
}

/** `name` is null for the emergency number, which may be written to by hand where the state says that this works. */
const handNumber = (to: string, name: string | null, region: RegionId | null) => (name === null ? emergency('text', region) : mayContact(to, MAY_CONTACT));
export const canSendByHand = (to: string, name: string | null, region: RegionId | null) => handNumber(to, name, region) !== null;

/** Opens the phone's own messages with the text ready. Android does not say whether it was sent: "unknown". */
export async function sendByHand(to: string, name: string | null, region: RegionId | null, text: string): Promise<'sent' | 'cancelled' | 'unknown'> {
  const number = handNumber(to, name, region);
  if (!number) return 'cancelled';
  return (await sendSMSAsync([number], text)).result;
}
