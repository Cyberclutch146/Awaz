import { requireOptionalNativeModule, type NativeModule } from 'expo';

type Events = { onSmsArrived: (report: { incident: string; to: string }) => void };

declare class AwazNative extends NativeModule<Events> {
  /** Resolves when every part has left the phone. Rejects when it did not, for example without a signal. */
  sendSms(to: string, text: string, incident: string): Promise<void>;
  /** Rings a contact and resolves when it is over, with whether the phone was in a call at all. An empty script says nothing aloud. */
  ring(to: string, script: string, language: string): Promise<boolean>;
  /** Whether the phone is in any call, also one that Awaz did not start. */
  inCall(): boolean;
  /** The same, but only over the SIM. */
  simCall(): boolean;
  /** Name, version and build number of the installed app. */
  appVersion(): string;
  phoneState(): { sim: boolean; airplane: boolean; batteryFree: boolean };
  /** Languages this phone can speak without internet, like "bn". */
  offlineVoices(): Promise<string[]>;
  openBatterySettings(): void;
  /** Starts the service that keeps timers running. False when Android refused it. */
  stayAwake(): boolean;
  /** What a real tap on the widget or the tile brings with it. */
  startKey(): string;
}

/** Null in Expo Go and on iPhones. */
export default requireOptionalNativeModule<AwazNative>('AwazNative');
