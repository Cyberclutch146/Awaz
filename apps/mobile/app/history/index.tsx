import { messageLines } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { clock, day } from '../../src/screens/sos/Flow';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Group, HillStill, RowButton, Screen, Text, TopBar } from '../../src/ui';

export default function History() {
  const router = useRouter();
  const { t, locale } = useLocale();
  const { history } = useApp();
  return (
    <Screen top={<TopBar title={t('settings.history')} />}>
      {history.length ? (
        <Group>
          {[...history]
            .sort((a, b) => b.at.localeCompare(a.at))
            .map((h) => (
              <RowButton
                key={h.id}
                label={messageLines(locale, h.report)[0].text}
                detail={`${day(h.at)}, ${clock(h.at)} · ${t(`history.${h.status}`)}`}
                detailIcon={h.status === 'closed' ? 'check-circle-outline' : 'close-circle-outline'}
                onPress={() => router.push(`/history/${h.id}`)}
              />
            ))}
        </Group>
      ) : (
        <>
          <HillStill short />
          <Text>{t('history.empty')}</Text>
        </>
      )}
    </Screen>
  );
}
