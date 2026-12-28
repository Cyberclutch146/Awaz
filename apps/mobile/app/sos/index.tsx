// The whole emergency flow lives on this route, so what is on screen can never disagree with the incident.
import { holdPresses, size, space, type IncidentState } from '@awaz/shared';
import { Redirect } from 'expo-router';
import { useEffect, type ComponentType } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DevPanel } from '../../src/dev/DevPanel';
import { Active } from '../../src/screens/sos/Active';
import { Confirm } from '../../src/screens/sos/Confirm';
import { Ended } from '../../src/screens/sos/Ended';
import { Grid } from '../../src/screens/sos/Grid';
import { Listening } from '../../src/screens/sos/Listening';
import { Sending } from '../../src/screens/sos/Sending';
import { useApp } from '../../src/state/AppState';

const screens: Record<Exclude<IncidentState, 'idle'>, ComponentType> = {
  listening: Listening,
  grid: Grid,
  confirming: Confirm,
  sending: Sending,
  retrying: Sending,
  active: Active,
  closed: Ended,
  falseAlarm: Ended,
  cancelled: Ended,
};

export default function Sos() {
  const { machine, practice } = useApp();
  const { top } = useSafeAreaInsets();
  useEffect(() => holdPresses(), [machine.state]);
  if (machine.state === 'idle') return <Redirect href="/" />;
  const Current = screens[machine.state];
  return (
    <View style={{ flex: 1 }}>
      <Current />
      {/* Over the top bar, so it costs the screens under it no room. */}
      <View style={{ position: 'absolute', top: top + space[8] + (practice ? size.touchMin : 0), right: size.edge }}>
        <DevPanel />
      </View>
    </View>
  );
}
