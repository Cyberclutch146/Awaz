import type { Fix, MedicalCard, Me } from '../report';

// Fictional persona P1 from the PRD, as he would have typed himself in. The number is a placeholder that cannot be dialled.
export const profile = {
  me: {
    name: 'Arun Mukherjee', age: '58', sex: 'male', address: '14/2 Diamond Harbour Rd, Behala', languages: ['bn', 'en'],
  } satisfies Me,
  medical: {
    conditions: 'previous stroke, hypertension', medicines: 'blood thinner', allergies: '', blood: 'B+', notes: '',
  } satisfies MedicalCard,
  fix: { lat: 22.4989, lon: 88.3185, accuracy_m: 12, source: 'gps' } satisfies Fix,
  contacts: [{ name: 'Mitali Mukherjee', phone: '+91XXXXXXXXXX' }],
};
