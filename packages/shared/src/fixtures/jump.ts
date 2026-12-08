// The dev panel reaches a state only by replaying real events, so it cannot make an impossible one.
import type { IncidentEvent, IncidentState } from '../machine';
import { deliveryPresets, type ChannelStep } from './channels';
import { makeReport } from './incidents';
import { scenarios } from './scenarios';

const play = (steps: ChannelStep[]): IncidentEvent[] =>
  steps.map(({ attempt }) => ({ type: 'CHANNEL_UPDATE', attempt }));

const listening: IncidentEvent[] = [{ type: 'SOS_PRESSED' }];
const confirming: IncidentEvent[] = [
  ...listening,
  ...scenarios.clear.map((candidates): IncidentEvent => ({ type: 'HEARD', candidates })),
  { type: 'DONE' },
];
const sent: IncidentEvent[] = [...confirming, { type: 'SEND', report: makeReport('8KqZ', '14:03:22', {}) }];
const active: IncidentEvent[] = [...sent, ...play(deliveryPresets.allDelivered), { type: 'DONE' }];

export const eventsTo: Record<IncidentState, IncidentEvent[]> = {
  idle: [],
  listening,
  grid: [...listening, { type: 'SHOW_GRID' }],
  confirming,
  // The first eight steps are "queued" then "sending" on every channel.
  sending: [...sent, ...play(deliveryPresets.allDelivered.slice(0, 8))],
  // All but the last step, which is the retry itself.
  retrying: [...sent, ...play(deliveryPresets.allFailedRetrying.slice(0, -1))],
  active,
  closed: [...active, { type: 'CLOSE' }],
  falseAlarm: [...active, { type: 'FALSE_ALARM' }],
  cancelled: [...confirming, { type: 'CANCEL' }],
};
