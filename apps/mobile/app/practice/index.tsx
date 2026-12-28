import { useRouter } from 'expo-router';
import { Intro } from '../../src/screens/setup/Intro';
import { useApp, useVoiceReady } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Group, StatusRow } from '../../src/ui';

export default function Practice() {
  const router = useRouter();
  const { t } = useLocale();
  const { start, practiceResult } = useApp();
  const voice = useVoiceReady();
  const sent = practiceResult && practiceResult.seconds !== null;
  return (
    <Intro
      bar={t('practice.title')}
      title={t('practice.heading')}
      body={t('practice.body')}
      footer={
        <>
          <Button
            icon="school"
            label={t('practice.start')}
            onPress={() => {
              start(!voice, true);
              router.push('/sos');
            }}
          />
          <Button variant="neutral" label={t('learned.home')} onPress={() => router.dismissTo('/')} />
        </>
      }
    >
      {practiceResult && (
        <Group>
          <StatusRow
            icon="school-outline"
            name={t('practice.title')}
            status={sent ? t('practice.result', { seconds: practiceResult.seconds! }) : t('practice.stopped')}
            statusIcon={sent ? 'check-circle' : 'close-circle-outline'}
            tone={sent ? 'ok' : 'secondary'}
          />
        </Group>
      )}
    </Intro>
  );
}
