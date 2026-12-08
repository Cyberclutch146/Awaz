import { expect, test } from 'vitest';
import { deliveryPresets } from './fixtures/channels';
import { eventsTo } from './fixtures/jump';
import { makeReport } from './fixtures/incidents';
import { messages } from './fixtures/messages';
import { scenarios } from './fixtures/scenarios';
import { incidentReducer, initialMachine, type IncidentEvent, type Machine } from './machine';

const report = makeReport('test', '12:00:00', {});
const message = { from: 'dispatcher' as const, text: 'Are you there?', at: report.created_at };
const run = (events: IncidentEvent[], from: Machine = initialMachine()) => events.reduce(incidentReducer, from);
const heard = (scenario: keyof typeof scenarios): IncidentEvent[] =>
  scenarios[scenario].map((candidates) => ({ type: 'HEARD', candidates }));
const play = (preset: keyof typeof deliveryPresets): IncidentEvent[] =>
  deliveryPresets[preset].map(({ attempt }) => ({ type: 'CHANNEL_UPDATE', attempt }));

const confirming = run([{ type: 'SOS_PRESSED' }, ...heard('clear'), { type: 'DONE' }]);
const sending = run([{ type: 'SEND', report }], confirming);
const active = run([...play('allDelivered'), { type: 'DONE' }], sending);

test('the clear path reaches active', () => {
  expect(confirming.state).toBe('confirming');
  expect(confirming.chosen.map((c) => c.phraseId)).toEqual(['chest_pain', 'alone']);
  expect(sending.state).toBe('sending');
  expect(active.state).toBe('active');
});

test('Change returns to listening with room to speak again, Cancel cancels', () => {
  expect(run([{ type: 'CHANGE' }], confirming)).toMatchObject({ state: 'listening', utterances: [], chosen: [] });
  expect(run([{ type: 'CANCEL' }], confirming).state).toBe('cancelled');
});

test('all channels failing reaches retrying, then sending again', () => {
  const steps = play('allFailedRetrying');
  expect(run(steps.slice(0, -1), sending).state).toBe('retrying');
  expect(run(steps, sending).state).toBe('sending');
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

test('three unclear utterances move on, and a fourth is ignored', () => {
  const after = run([{ type: 'SOS_PRESSED' }, ...heard('unknownAfterThree')]);
  expect(after).toMatchObject({ state: 'confirming', chosen: [] });
  const full: Machine = { ...after, state: 'listening' };
  expect(run([heard('clear')[0]], full)).toBe(full);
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
        const byTimeout = event.type === 'NO_RESPONSE_TIMEOUT' && optIn;
        expect(bySend || byTimeout, `${m.state} + ${event.type}`).toBe(true);
      }
      if (!seen.has(key(next))) {
        seen.add(key(next));
        queue.push(next);
      }
    }
  }
  expect(states.size).toBe(10);
});

test('stand-in messages use +/-, never ±, and say who sent them', () => {
  for (const byLocale of Object.values(messages)) {
    for (const { sms } of Object.values(byLocale)) {
      expect(sms).toContain('+/-');
      expect(sms).not.toContain('±');
    }
    expect(byLocale.en.sms).toContain('Sent by an assistive app for a person with a speech disability');
  }
});

test.each(Object.entries(eventsTo))('the dev jump to %s uses only events that do something', (state, events) => {
  const end = events.reduce((m, event) => {
    const next = incidentReducer(m, event);
    expect(next, event.type).not.toBe(m);
    return next;
  }, initialMachine());
  expect(end.state).toBe(state);
});
