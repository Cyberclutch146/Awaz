import type { Phrase, PhraseId } from '../types';

const of = (kind: Phrase['kind'], ids: PhraseId[]): Phrase[] =>
  ids.map((id) => ({ id, kind, key: `phrase.${id}` }));

export const phrases: Phrase[] = [
  ...of('emergency', [
    'help', 'ambulance', 'police', 'fire', 'chest_pain', 'cant_breathe', 'fell', 'stroke', 'bleeding', 'seizure',
    'dizzy', 'pain', 'accident', 'someone_hurt', 'alone', 'not_alone', 'at_home', 'outside', 'danger', 'thief',
  ]),
  ...of('reply', ['yes', 'no', 'repeat', 'fast']),
  ...of('close', ['ok']),
];
