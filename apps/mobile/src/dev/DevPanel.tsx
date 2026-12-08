// Dev only: fakes what later parts do for real. Plain English, exempt from t().
import {
  deliveryPresets, eventsTo, incidentReducer, locales, scenarios, space,
  type DeliveryPresetId, type IncidentEvent, type IncidentState, type Locale, type ScenarioId,
} from '@awaz/shared';
import { usePathname, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/AppState';
import { useLocale } from '../theme/LocaleProvider';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Chip, Sheet, Text } from '../ui';

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ gap: space[8] }}>
    <Text role="body" weight={500}>
      {title}
    </Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[12] }}>{children}</View>
  </View>
);

function Panel() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const { machine, dispatch, onboarded, setOnboarded, settings, setSettings, fake, setFake } = useApp();
  const { locale, setLocale } = useLocale();
  const { scheme, setOverride } = useTheme();

  const question: IncidentEvent = {
    type: 'QUESTION_RECEIVED',
    message: { from: 'dispatcher', text: 'Are you able to open the door?', at: new Date().toISOString() },
  };

  const jump = (to: IncidentState) => {
    dispatch({ type: 'JUMP', to });
    setOpen(false);
    if (to === 'idle') router.dismissTo('/');
    else if (path !== '/sos') router.push('/sos');
  };

  return (
    <>
      <Chip label="Dev" onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Dev panel">
        <Group title={`Jump to state (now ${machine.state})`}>
          {(Object.keys(eventsTo) as IncidentState[]).map((s) => (
            <Chip key={s} label={s} selected={machine.state === s} onPress={() => jump(s)} />
          ))}
        </Group>
        <Group title="Recognition scenario">
          {(Object.keys(scenarios) as ScenarioId[]).map((s) => (
            <Chip key={s} label={s} selected={fake.scenario === s} onPress={() => setFake({ ...fake, scenario: s })} />
          ))}
        </Group>
        <Group title="Delivery preset">
          {(Object.keys(deliveryPresets) as DeliveryPresetId[]).map((p) => (
            <Chip key={p} label={p} selected={fake.preset === p} onPress={() => setFake({ ...fake, preset: p })} />
          ))}
        </Group>
        <Button
          variant="neutral"
          label="Send a dispatcher question"
          disabled={incidentReducer(machine, question) === machine}
          onPress={() => dispatch(question)}
        />
        <Group title="Theme">
          {(['light', 'dark'] as const).map((s) => (
            <Chip key={s} label={s} selected={scheme === s} onPress={() => setOverride(s)} />
          ))}
          <Chip label="system" onPress={() => setOverride(null)} />
        </Group>
        <Group title="Language">
          {(Object.keys(locales) as Locale[]).map((l) => (
            <Chip key={l} label={locales[l].nativeName} selected={locale === l} onPress={() => setLocale(l)} />
          ))}
        </Group>
        <Group title="Flags">
          <Chip label="onboarded" selected={onboarded} onPress={() => setOnboarded(!onboarded)} />
          <Chip
            label="practice mode"
            selected={settings.practice}
            onPress={() => setSettings({ ...settings, practice: !settings.practice })}
          />
        </Group>
      </Sheet>
    </>
  );
}

export const DevPanel = () => (__DEV__ ? <Panel /> : null);
