import type { Candidate } from '../types';

// Invented recognition results, not output from any recogniser or recording.
const c = (phraseId: Candidate['phraseId'], confidence: number): Candidate => ({ phraseId, confidence });

export const scenarios = {
  clear: [[c('chest_pain', 0.91)], [c('alone', 0.84)]],
  unsure: [[c('fire', 0.52), c('seizure', 0.31), c('fell', 0.11)]],
  notHeard: [[c('pain', 0.22)]],
  conflict: [[c('alone', 0.86)], [c('someone_hurt', 0.8)]],
  unknownAfterThree: [[c('help', 0.31)], [c('pain', 0.27)], [c('dizzy', 0.18)]],
};

export type ScenarioId = keyof typeof scenarios;
