import { expect, test } from 'vitest';
import { deliveryPresets } from './fixtures/channels';
import { eventsTo, play as playSteps } from './fixtures/jump';
import { makeReport } from './fixtures/incidents';
import { scenarios } from './fixtures/scenarios';
import { incidentReducer, inIncident, initialMachine, progress, statusKey, type IncidentEvent, type Machine } from './machine';

const report = makeReport('test', '12:00:00', []);
const message = { from: 'dispatcher' as const, text: 'Are you there?', at: report.created_at };
const run = (events: IncidentEvent[], from: Machine = initialMachine()) => events.reduce(incidentReducer, from);
const heard = (scenario: keyof typeof scenarios): IncidentEvent[] =>
  scenarios[scenario].map((candidates) => ({ type: 'HEARD', candidates }));
const play = (preset: keyof typeof deliveryPresets) => playSteps(deliveryPresets[preset]);

const confirming = run([{ type: 'SOS_PRESSED' }, ...heard('clear'), { type: 'DONE' }]);
const sending = run([{ type: 'SEND', report }], confirming);
const active = run([...play('allDelivered'), { type: 'DONE' }], sending);

test('the clear path reaches active', () => {
  expect(confirming.state).toBe('confirming');
  expect(confirming.chosen.map((c) => c.phraseId)).toEqual(['chest_pain', 'alone']);
  expect(sending.state).toBe('sending');
  expect(active.state).toBe('active');
});

test('what was only pretended never hides a message that really failed', () => {
  const pretended: IncidentEvent = { type: 'CHANNEL_UPDATE', attempt: { channel: 'caregiverSms', status: 'delivered', pretend: true } };
  const say = (status: 'queued' | 'retrying'): IncidentEvent => ({ type: 'CHANNEL_UPDATE', attempt: { channel: 'sms112', status } });
  const failing = run([say('queued'), pretended, say('retrying'), { type: 'DONE' }], sending);
  expect(failing.state).toBe('retrying');
  expect(run([pretended, { type: 'DONE' }], sending).state).toBe('active');
});

test('Change returns to listening with room to speak again, Cancel cancels', () => {
  expect(run([{ type: 'CHANGE' }], confirming)).toMatchObject({ state: 'listening', utterances: [], chosen: [] });
  expect(run([{ type: 'CANCEL' }], confirming).state).toBe('cancelled');
});

test('all channels failing reaches retrying, and a retry that fails comes back to it', () => {
  const steps = play('allFailedRetrying');
  expect(run(steps.slice(0, -2), sending).state).toBe('retrying');
  expect(run(steps.slice(0, -1), sending).state).toBe('sending');
  expect(run(steps, sending).state).toBe('retrying');
});

test('the live page alone reaches nobody', () => {
  const update = (channel: 'sms112' | 'incidentPage', status: 'delivered' | 'retrying'): IncidentEvent => ({
    type: 'CHANNEL_UPDATE',
    attempt: { channel, status },
  });
  const page = run([update('sms112', 'retrying'), update('incidentPage', 'delivered')], sending);
  expect(page.state).toBe('retrying');
  expect(run([{ type: 'DONE' }], page).state).toBe('retrying');
  // Someone who asks a question has read it there.
  expect(run([{ type: 'QUESTION_RECEIVED', message }], page).state).toBe('active');
  expect(run([update('sms112', 'delivered'), { type: 'DONE' }], page).state).toBe('active');
});

test('CLOSE and FALSE_ALARM end the incident', () => {
  expect(run([{ type: 'CLOSE' }], active).state).toBe('closed');
  expect(run([{ type: 'FALSE_ALARM' }], active).state).toBe('falseAlarm');
});

test('an unsure result waits for a pick', () => {
  const unsure = run([{ type: 'SOS_PRESSED' }, ...heard('unsure')]);
  expect(unsure).toMatchObject({ state: 'listening', awaitingPick: true, chosen: [] });
  expect(run([{ type: 'PICK', phraseId: 'fire' }, { type: 'DONE' }], unsure).state).toBe('confirming');
});

test('after two unclear utterances the pictures open, by themselves', () => {
  const [one, two, three] = heard('unknownAfterThree');
  const after = run([{ type: 'SOS_PRESSED' }, one, two]);
  expect(after).toMatchObject({ state: 'grid', chosen: [] });
  expect(run([three], after)).toBe(after);
  // "None of these" twice comes to the same.
  const unsure = heard('unsure')[0];
  const none: IncidentEvent = { type: 'PICK', phraseId: null };
  expect(run([{ type: 'SOS_PRESSED' }, unsure, none, unsure, none]).state).toBe('grid');
  // Something understood already: then the person goes on speaking.
  expect(run([{ type: 'SOS_PRESSED' }, heard('clear')[0], one]).state).toBe('listening');
});

test('whoever goes back to speaking has one more try, and a fourth utterance is ignored', () => {
  const [one, two, three] = heard('unknownAfterThree');
  const after = run([{ type: 'SOS_PRESSED' }, one, two, { type: 'CHANGE' }, three]);
  expect(after).toMatchObject({ state: 'confirming', chosen: [] });
  const full: Machine = { ...after, state: 'listening' };
  expect(run([heard('clear')[0]], full)).toBe(full);
});

test('the picture grid adds pictures, keeps heard phrases, and can drop one', () => {
  const grid = run([{ type: 'SOS_PRESSED' }, ...heard('clear'), { type: 'SHOW_GRID' }]);
  const ids = (m: Machine) => m.chosen.map((c) => c.phraseId);
  expect(ids(run([{ type: 'ICON_CHOSEN', phraseIds: ['fell'] }], grid))).toEqual(['chest_pain', 'alone', 'fell']);
  const dropped = run([{ type: 'ICON_CHOSEN', phraseIds: ['fell'], removed: ['chest_pain'] }], grid);
  expect(ids(dropped)).toEqual(['alone', 'fell']);
});

test('no row and no headline claims more than is known', () => {
  const sms = { channel: 'sms112', status: 'delivered' } as const;
  expect(statusKey(sms)).toBe('status.left');
  expect(statusKey({ ...sms, arrived: true })).toBe('status.arrived');
  expect(statusKey({ ...sms, pretend: true })).toBe('status.pretend');
  expect(statusKey({ channel: 'caregiverCall', status: 'failed', rang: true })).toBe('status.rang');
  expect(statusKey({ channel: 'call112', status: 'sending' })).toBe('status.dialled');
  expect(progress([])).toBe('none');
  expect(progress([sms])).toBe('left');
  expect(progress([{ ...sms, arrived: true }])).toBe('arrived');
  expect(progress([{ channel: 'caregiverCall', status: 'failed', rang: true }])).toBe('none');
  expect(progress([sms, { channel: 'caregiverCall', status: 'delivered' }])).toBe('answered');
  expect(progress([{ channel: 'caregiverCall', status: 'delivered', pretend: true }])).not.toBe('answered');
});

// Walks every reachable state (messages ignored) and tries every event in it.
test.each([false, true])('only Send, or the opt-in timeout, starts sending (opt-in %s)', (optIn) => {
  const events: IncidentEvent[] = [
    { type: 'SOS_PRESSED' }, { type: 'DONE' }, { type: 'SHOW_GRID' }, { type: 'CHANGE' }, { type: 'CANCEL' },
    ...heard('clear'), heard('unsure')[0], heard('notHeard')[0],
    { type: 'PICK', phraseId: 'fire' }, { type: 'PICK', phraseId: null },
    { type: 'ICON_CHOSEN', phraseIds: ['fire'] },
    { type: 'SEND', report }, { type: 'NO_RESPONSE_TIMEOUT', report },
    { type: 'CHANNEL_UPDATE', attempt: { channel: 'sms112', status: 'delivered' } },
    { type: 'CHANNEL_UPDATE', attempt: { channel: 'sms112', status: 'failed' } },
    { type: 'QUESTION_RECEIVED', message }, { type: 'REPLY', message },
    { type: 'CLOSE' }, { type: 'FALSE_ALARM' }, { type: 'RESET' },
  ];
  const key = (m: Machine) => JSON.stringify({ ...m, messages: [] });
  const queue = [initialMachine(optIn)];
  const seen = new Set(queue.map(key));
  const states = new Set<string>();

  for (const m of queue) {
    states.add(m.state);
    for (const event of events) {
      const next = incidentReducer(m, event);
      if (event.type === 'SEND' && m.state !== 'confirming') expect(next).toBe(m);
      if (next.state === 'sending' && m.state !== 'sending' && m.state !== 'retrying') {
        const bySend = event.type === 'SEND' && m.state === 'confirming';
        const byTimeout =
          event.type === 'NO_RESPONSE_TIMEOUT' && optIn && ['listening', 'grid', 'confirming'].includes(m.state);
        expect(bySend || byTimeout, `${m.state} + ${event.type}`).toBe(true);
        expect(next.report?.user_confirmed).toBe(event.type === 'SEND');
      }
      const ends = ['closed', 'falseAlarm', 'cancelled'].includes(m.state);
      if (inIncident(m.state) && ['CANCEL', 'RESET', 'SOS_PRESSED', 'SEND', 'NO_RESPONSE_TIMEOUT'].includes(event.type)) {
        expect(next).toBe(m);
      }
      if (event.type === 'SOS_PRESSED' && m.state !== 'idle') expect(next).toBe(m);
      if (event.type === 'RESET' && !ends) expect(next).toBe(m);
      if (!seen.has(key(next))) {
        seen.add(key(next));
        queue.push(next);
      }
    }
  }
  expect(states.size).toBe(10);
});

test.each(Object.entries(eventsTo))('the dev jump to %s uses only events that do something', (state, events) => {
  const end = events.reduce((m, event) => {
    const next = incidentReducer(m, event);
    expect(next, event.type).not.toBe(m);
    return next;
  }, initialMachine());
  expect(end.state).toBe(state);
});
