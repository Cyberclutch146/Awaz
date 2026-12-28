import type { Channel, ChannelAttempt } from '../types';

export type ChannelStep = { afterMs: number; attempt: ChannelAttempt };

type Step = [afterMs: number, channel: Channel, status: ChannelAttempt['status'], retryInSeconds?: number];

const all: Channel[] = ['sms112', 'caregiverCall', 'caregiverSms', 'incidentPage'];
const every = (afterMs: number, status: ChannelAttempt['status'], retryInSeconds?: number): Step[] =>
  all.map((channel) => [afterMs, channel, status, retryInSeconds]);

// Every channel is queued first, so one early failure never reads as "all failed".
const preset = (...steps: Step[]): ChannelStep[] =>
  [...every(0, 'queued'), ...every(300, 'sending'), ...steps].map(([afterMs, channel, status, retryInSeconds]) => ({
    afterMs,
    attempt: retryInSeconds ? { channel, status, retryInSeconds } : { channel, status },
  }));

export const deliveryPresets = {
  allDelivered: preset(
    [1500, 'sms112', 'delivered'],
    [2200, 'incidentPage', 'delivered'],
    [3000, 'caregiverSms', 'delivered'],
    [4500, 'caregiverCall', 'delivered'],
  ),
  smsFailed: preset(
    [2000, 'sms112', 'failed'],
    [2500, 'incidentPage', 'delivered'],
    [3000, 'caregiverSms', 'delivered'],
    [3500, 'sms112', 'retrying', 5],
    [4500, 'caregiverCall', 'delivered'],
  ),
  // No internet: the live page and relay call fail, the two SIM messages still go.
  offline: preset(
    [1000, 'incidentPage', 'failed'],
    [1200, 'caregiverCall', 'failed'],
    [2500, 'sms112', 'delivered'],
    [3500, 'caregiverSms', 'delivered'],
  ),
  allFailedRetrying: preset(
    ...every(1500, 'failed'), ...every(2600, 'retrying', 5),
    // One more try on its own, which fails too. "Try again now" has to be there afterwards.
    [7600, 'sms112', 'sending'],
    [9000, 'sms112', 'retrying', 5],
  ),
};

export type DeliveryPresetId = keyof typeof deliveryPresets;
