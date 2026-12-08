// The whole emergency flow lives on this route. Tasks 1.8 to 1.12 replace the state name with screens.
import { DevPanel } from '../../src/dev/DevPanel';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Screen, Text, TopBar } from '../../src/ui';

export default function Sos() {
  const { t } = useLocale();
  const { machine } = useApp();
  return (
    <Screen top={<TopBar title={t('home.sos')} />}>
      <Text role="headline">{machine.state}</Text>
      <DevPanel />
    </Screen>
  );
}
