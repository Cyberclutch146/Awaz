import { CannotSend, MaybeSent, mayContact } from '@awaz/shared';
import { sendSMSAsync } from 'expo-sms';
import { PermissionsAndroid } from 'react-native';
import AwazNative from '../../modules/awaz-native';
import { MAY_CONTACT, PRETEND, SIMULATED_112 } from './config';

/** Whether this build can send by itself: Android, and not in Expo Go. */
export const sendsByItself = AwazNative !== null;

const pretend = () => new Promise<'pretend'>((done) => setTimeout(() => done('pretend'), 1200));

/** Sends one message from the phone's own SIM. */
export async function sendSms(to: string, text: string): Promise<'sent' | 'pretend'> {
  const number = mayContact(to, MAY_CONTACT);
  if (!number) {
    if (PRETEND) return pretend();
    throw new CannotSend();
  }
  if (!AwazNative || !(await PermissionsAndroid.check('android.permission.SEND_SMS'))) throw new CannotSend();
  try {
    await AwazNative.sendSms(number, text);
  } catch (error) {
    // No signal, or the radio is off: passed on as it is, and tried again.
    throw (error as { code?: string }).code === 'ERR_SMS_NO_WORD' ? new MaybeSent() : error;
  }
  return 'sent';
}

/** Calls the simulated 112 on speaker. */
export async function callSimulated112(): Promise<'sent' | 'pretend'> {
  const number = mayContact(SIMULATED_112, MAY_CONTACT);
  if (!number && PRETEND) return pretend();
  if (!number || !AwazNative || !(await PermissionsAndroid.check('android.permission.CALL_PHONE'))) throw new CannotSend();
  AwazNative.placeCall(number);
  return 'sent';
}

export const canSendByHand = (to: string) => mayContact(to, MAY_CONTACT) !== null;

/** Opens the phone's own messages with the text ready. Android does not say whether it was sent: "unknown". */
export async function sendByHand(to: string, text: string): Promise<'sent' | 'cancelled' | 'unknown'> {
  const number = mayContact(to, MAY_CONTACT);
  if (!number) return 'cancelled';
  return (await sendSMSAsync([number], text)).result;
}
