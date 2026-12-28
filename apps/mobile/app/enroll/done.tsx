import { phrases } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { Headline } from '../../src/screens/sos/Sending';
import { TAKES } from '../../src/speech/voice';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, HillStill, Screen, TopBar } from '../../src/ui';

const LEARN_MS = 3000;

export default function Learned() {
  const router = useRouter();
  const { t } = useLocale();
  const { enrolment } = useApp();
  const [ready, setReady] = useState(false);
  const count = phrases.filter((p) => (enrolment[p.id]?.takes ?? 0) >= TAKES).length;
  const title = t(ready ? 'learned.ready' : 'learned.learning');

  useEffect(() => {
    const id = setTimeout(() => setReady(true), LEARN_MS);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(title);
  }, [title]);

  return (
    <Screen
      top={<TopBar />}
      footer={
        <>
          <Button label={t('learned.practice')} disabled={!ready} onPress={() => router.push('/practice')} />
          <Button variant="neutral" label={t('learned.home')} onPress={() => router.dismissTo('/')} />
        </>
      }
    >
      <HillStill short />
      <Headline
        icon={ready ? 'check-circle' : 'progress-clock'}
        tone={ready ? 'ok' : 'info'}
        title={title}
        hint={ready ? t('learned.count', { count }) : t('learned.wait')}
      />
    </Screen>
  );
}
