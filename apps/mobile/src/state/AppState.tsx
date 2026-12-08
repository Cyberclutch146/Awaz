// Everything the app knows, in memory only. No storage in Part 1.
import {
  eventsTo, incidentReducer, initialMachine, profile,
  type DeliveryPresetId, type IncidentEvent, type IncidentState, type Machine, type ScenarioId,
} from '@awaz/shared';
import { createContext, use, useReducer, useState, type ReactNode } from 'react';

type Action = IncidentEvent | { type: 'JUMP'; to: IncidentState }; // JUMP is the dev panel's.

const reducer = (machine: Machine, action: Action): Machine =>
  action.type === 'JUMP'
    ? eventsTo[action.to].reduce(incidentReducer, initialMachine(machine.noResponseOptIn))
    : incidentReducer(machine, action);

function useAppValue() {
  const [machine, dispatch] = useReducer(reducer, undefined, () => initialMachine());
  // Development starts past onboarding, which does not exist until task 1.13.
  const [onboarded, setOnboarded] = useState(__DEV__);
  const [settings, setSettings] = useState({ practice: false });
  /** What the dev panel will fake next. */
  const [fake, setFake] = useState<{ scenario: ScenarioId; preset: DeliveryPresetId }>({
    scenario: 'clear',
    preset: 'allDelivered',
  });
  return {
    machine, dispatch, onboarded, setOnboarded, settings, setSettings, fake, setFake,
    profile, contacts: profile.contacts,
  };
}

const AppContext = createContext<ReturnType<typeof useAppValue> | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  return <AppContext value={useAppValue()}>{children}</AppContext>;
}

export function useApp() {
  const value = use(AppContext);
  if (!value) throw new Error('useApp needs AppStateProvider');
  return value;
}
