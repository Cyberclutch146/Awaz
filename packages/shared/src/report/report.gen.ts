// Generated from schema/report.v1.json by scripts/gen-report-type.mjs. Do not edit.

/**
 * What Awaz sends about one emergency. Every value comes from a phrase the person chose, from their profile, or is unknown.
 */
export interface Report {
  schema_version: '1.0';
  incident_id: string;
  created_at: string;
  person: {
    /**
     * Empty when it was never typed in
     */
    name: string;
    age: number | null;
    sex: 'male' | 'female' | 'other' | 'unknown';
    speech_disability: true;
    /**
     * @maxItems 8
     */
    languages: string[];
  };
  emergency: {
    category: 'medical' | 'fire' | 'crime' | 'accident' | 'other' | 'unknown';
    /**
     * @maxItems 20
     */
    subtypes: string[];
    who: 'self' | 'other' | 'unknown';
    people_count: number | null;
    conscious: 'yes' | 'no' | 'unknown';
    breathing: 'normal' | 'difficulty' | 'no' | 'unknown';
    bleeding: 'yes' | 'no' | 'unknown';
    alone: 'yes' | 'no' | 'unknown';
    danger_present: 'yes' | 'no' | 'unknown';
  };
  location: {
    lat: number | null;
    lon: number | null;
    accuracy_m: number | null;
    /**
     * The home address, unless the person said they are outside
     */
    address_hint: string | null;
    at_home: 'yes' | 'no' | 'unknown';
    source: 'gps' | 'last_known' | 'home_address' | 'unknown';
  };
  medical: {
    /**
     * False when the person did not agree to share health details; the lists are then empty
     */
    shared: boolean;
    /**
     * @maxItems 20
     */
    conditions: string[];
    /**
     * @maxItems 20
     */
    medications: string[];
    /**
     * @maxItems 20
     */
    allergies: string[];
    blood_group: string;
    notes: string;
  };
  /**
   * @maxItems 25
   */
  evidence: {
    /**
     * Which utterance it was heard in; null for a picture
     */
    utterance: number | null;
    phrase_id:
      | 'help'
      | 'ambulance'
      | 'police'
      | 'fire'
      | 'chest_pain'
      | 'cant_breathe'
      | 'fell'
      | 'stroke'
      | 'bleeding'
      | 'seizure'
      | 'dizzy'
      | 'pain'
      | 'accident'
      | 'someone_hurt'
      | 'alone'
      | 'not_alone'
      | 'at_home'
      | 'outside'
      | 'danger'
      | 'thief'
      | 'yes'
      | 'no'
      | 'repeat'
      | 'fast'
      | 'ok';
    confidence: number;
    /**
     * 1 the person's own recordings, 2 open speech recognition, 3 chosen by hand
     */
    tier: 1 | 2 | 3;
  }[];
  user_confirmed: boolean;
  /**
   * @maxItems 5
   *
   * Items: First name only. Phone numbers stay on the phone
   */
  contacts_notified: string[];
  incident_url: string;
}
