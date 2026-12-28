import { requireOptionalNativeModule } from 'expo';

/** Null in Expo Go and on iPhones. */
export default requireOptionalNativeModule<{
  /** Resolves when every part has left the phone. Rejects when it did not, for example without a signal. */
  sendSms(to: string, text: string): Promise<void>;
  /** Starts the call at once and switches to the speaker when it connects. */
  placeCall(to: string): void;
}>('AwazNative');
