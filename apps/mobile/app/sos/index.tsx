// The whole emergency flow lives on this route. Tasks 1.9 to 1.12 replace the state name with screens.
import { holdPresses, size, space } from '@awaz/shared';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DevPanel } from '../../src/dev/DevPanel';
import { Listening } from '../../src/screens/sos/Listening';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Screen, Text, TopBar } from '../../src/ui';

export default function Sos() {
  const { t } = useLocale();
  const { machine } = useApp();
  const { top } = useSafeAreaInsets();
  useEffect(() => holdPresses(), [machine.state]);
  return (
    <View style={{ flex: 1 }}>
      {machine.state === 'listening' ? (
        <Listening />
      ) : (
        <Screen top={<TopBar title={t('home.sos')} />}>
          <Text role="headline">{machine.state}</Text>
        </Screen>
      )}
      {/* Over the top bar, so it costs the screens under it no room. */}
      <View style={{ position: 'absolute', top: top + space[8], right: size.edge }}>
        <DevPanel />
      </View>
    </View>
  );
}
