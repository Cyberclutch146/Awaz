// Fictional persona P1 from the PRD. The number is a placeholder that cannot be dialled.
export const profile = {
  person: { name: 'Arun Mukherjee', age: 58, sex: 'male' as const, speech_disability: true, languages: ['bn', 'en'] },
  medical: {
    conditions: ['previous stroke', 'hypertension'],
    medications: ['blood thinner'],
    allergies: [] as string[],
    blood_group: 'B+',
  },
  location: {
    lat: 22.4989,
    lon: 88.3185,
    accuracy_m: 12,
    address_hint: 'Home: 14/2 Diamond Harbour Rd, Behala',
    source: 'gps' as const,
  },
  contacts: [{ name: 'Mitali Mukherjee', phone: '+91XXXXXXXXXX' }],
};
