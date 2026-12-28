import { space } from '@awaz/shared';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DevPanel } from '../src/dev/DevPanel';
import { StillThere } from '../src/screens/sos/Flow';
import { useApp, useVoiceReady } from '../src/state/AppState';
import { useLocale } from '../src/theme/LocaleProvider';
import { Banner, Button, Group, Icon, Row, Screen, SlabHill, Text, useLargeText } from '../src/ui';

export default function Home() {
  const router = useRouter();
  const { t } = useLocale();
  const { live, onboarded, allowed, start } = useApp();
  const voice = useVoiceReady();
  const largeText = useLargeText();
  const number = t('home.simulatedNumber');

  const sos = (pictures: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    // Without recorded phrases there is nothing to recognise, so SOS opens the pictures.
    start(pictures || !voice, false);
    router.push('/sos');
  };

  const banner = live ? (
    <>
      <Banner icon="alert" tone="lamp" label={t('home.incidentActive')} />
      <StillThere />
    </>
  ) : !onboarded ? (
    <Banner
      icon="alert-circle"
      tone="lamp"
      label={t('home.setupUnfinished')}
      action={{ label: t('home.finishSetup'), onPress: () => router.push('/language') }}
    />
  ) : null;

  const ready = onboarded && voice && allowed.location === 'yes';

  const readiness = (
    <Group>
      <Row>
        <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
          <Icon name={ready ? 'check-circle' : 'image-multiple'} tone={ready ? 'ok' : 'primary'} size={40} />
          <View style={{ flex: 1 }}>
            <Text weight={700}>{ready ? t('home.ready') : t('home.usePictures')}</Text>
            <Text role="body" tone="secondary">
              {t(ready ? 'home.readyDetail' : 'home.notReadyDetail', { number })}
            </Text>
          </View>
        </View>
      </Row>
    </Group>
  );

  return (
    <Screen top={banner}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text role="display" weight={700} accessibilityRole="header">
          {t('app.name')}
        </Text>
        <DevPanel />
      </View>

      {!largeText && readiness}

      <View style={{ flexGrow: 1, justifyContent: 'flex-end', gap: space[12] }}>
        {live ? (
          <Button size="emergency" icon="arrow-right-circle" label={t('home.returnToIncident')} onPress={() => router.push('/sos')} />
        ) : (
          <>
            <Button
              variant="sos"
              size="slab"
              grow
              label={t('home.sos')}
              hint={t(voice ? 'home.sosHint' : 'home.sosHintPictures')}
              backdrop={<SlabHill />}
              onPress={() => sos(false)}
            />
            {voice && <Button variant="neutral" icon="image-multiple" label={t('home.usePictures')} onPress={() => sos(true)} />}
          </>
        )}
        <View style={{ flexDirection: 'row', gap: space[12] }}>
          <Button grow variant="neutral" label={t('home.practice')} disabled={live} onPress={() => router.push('/practice')} />
          <Button grow variant="neutral" label={t('home.settings')} onPress={() => router.push('/settings')} />
        </View>
      </View>
      {/* With large text SOS comes first and this goes under it. */}
      {largeText && readiness}
    </Screen>
  );
}
