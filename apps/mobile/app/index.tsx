import { phrases, space } from '@awaz/shared';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DevPanel } from '../src/dev/DevPanel';
import { useApp } from '../src/state/AppState';
import { useLocale } from '../src/theme/LocaleProvider';
import { Banner, Button, Screen, StatusRow, Text } from '../src/ui';

// Practice, Settings and Finish setup get their screens in tasks 1.15, 1.16 and 1.13.
const notBuilt = () => {};

export default function Home() {
  const router = useRouter();
  const { t } = useLocale();
  const { machine, dispatch, onboarded } = useApp();
  const inIncident = ['sending', 'retrying', 'active'].includes(machine.state);
  const enrolled = onboarded ? phrases.length : 0;

  const sos = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    dispatch({ type: 'RESET' }); // Clears a finished incident; ignored otherwise.
    dispatch({ type: 'SOS_PRESSED' });
    // Without enrolled phrases there is nothing to recognise.
    if (!onboarded) dispatch({ type: 'SHOW_GRID' });
    router.push('/sos');
  };

  const banner = inIncident ? (
    <Banner icon="alert-outline" tone="warn" label={t('home.incidentActive')} />
  ) : !onboarded ? (
    <Banner
      icon="alert-circle-outline"
      tone="warn"
      label={t('home.setupUnfinished')}
      action={{ label: t('home.finishSetup'), onPress: notBuilt }}
    />
  ) : null;

  return (
    <Screen top={banner}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text role="headline" weight={500} accessibilityRole="header">
          {t('app.name')}
        </Text>
        <DevPanel />
      </View>

      <View style={{ gap: space[12] }}>
        <StatusRow
          icon="microphone-outline"
          name={t('home.voice')}
          status={t('home.voiceCount', { count: enrolled, total: phrases.length })}
          statusIcon={enrolled ? 'check-circle-outline' : 'alert-circle-outline'}
          tone={enrolled ? 'ok' : 'warn'}
        />
        <StatusRow
          icon="map-marker-outline"
          name={t('home.location')}
          status={t('home.locationReady')}
          statusIcon="check-circle-outline"
          tone="ok"
        />
        <StatusRow
          icon="phone-outline"
          name={t('home.number')}
          status={t('home.simulatedNumber')}
          statusIcon="information-outline"
          tone="secondary"
        />
      </View>

      <View style={{ flexGrow: 1, justifyContent: 'flex-end', gap: space[12] }}>
        {inIncident ? (
          <Button variant="neutral" size="emergency" label={t('home.returnToIncident')} onPress={() => router.push('/sos')} />
        ) : (
          <Button variant="sos" size="slab" label={t('home.sos')} hint={t('home.sosHint')} onPress={sos} />
        )}
        <View style={{ flexDirection: 'row', gap: space[12] }}>
          <Button grow variant="neutral" label={t('home.practice')} onPress={notBuilt} />
          <Button grow variant="neutral" label={t('home.settings')} onPress={notBuilt} />
        </View>
      </View>
    </Screen>
  );
}
