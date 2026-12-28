import { phrases, radius, space, type Phrase } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { TAKES } from '../../src/speech/voice';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { useTheme } from '../../src/theme/ThemeProvider';
import { Button, Group, RowButton, Screen, Text, TopBar, type IconName, type Tone } from '../../src/ui';

export default function Phrases() {
  const router = useRouter();
  const { t } = useLocale();
  const { colors } = useTheme();
  const { enrolment } = useApp();
  const takes = (p: Phrase) => enrolment[p.id]?.takes ?? 0;
  const isDone = (p: Phrase) => takes(p) >= TAKES && !enrolment[p.id]?.weak;
  const done = phrases.filter(isDone).length;
  const next = phrases.find((p) => !isDone(p));
  const open = (p: Phrase) => router.push({ pathname: '/enroll/record', params: { phrase: p.id } });

  const row = (p: Phrase) => {
    const n = takes(p);
    const [status, icon, tone]: [string, IconName, Tone] = enrolment[p.id]?.weak
      ? [t('enroll.weak'), 'alert-circle', 'warn']
      : n >= TAKES
        ? [t('enroll.done'), 'check-circle', 'ok']
        : n
          ? [`${t('enroll.inProgress')}, ${t('enroll.takes', { n, total: TAKES })}`, 'progress-clock', 'info']
          : [t('enroll.notStarted'), 'circle-outline', 'secondary'];
    return <RowButton key={p.id} label={t(p.key)} detail={status} detailIcon={icon} detailTone={tone} onPress={() => open(p)} />;
  };

  return (
    <Screen
      top={<TopBar title={t('enroll.phrases')} />}
      footer={
        next ? (
          <Button icon="microphone" label={t('enroll.next')} onPress={() => open(next)} />
        ) : (
          <Button label={t('enroll.finish')} onPress={() => router.push('/enroll/done')} />
        )
      }
    >
      <View accessible accessibilityLabel={t('enroll.summary', { done, total: phrases.length })} style={{ gap: space[8] }}>
        <Text role="title" weight={700}>
          {t('enroll.summary', { done, total: phrases.length })}
        </Text>
        <View style={{ height: space[12], borderRadius: 6, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, overflow: 'hidden' }}>
          <View style={{ height: '100%', width: `${(100 * done) / phrases.length}%`, backgroundColor: colors.action, borderRadius: radius.control }} />
        </View>
      </View>
      {/* 25 short rows: a plain list is light enough, so there is nothing to recycle. */}
      <Group title={t('enroll.emergency')}>{phrases.filter((p) => p.kind === 'emergency').map(row)}</Group>
      <Group title={t('enroll.replies')}>{phrases.filter((p) => p.kind !== 'emergency').map(row)}</Group>
    </Screen>
  );
}
