import { Redirect, useLocalSearchParams } from 'expo-router';
import { Conversation } from '../../src/screens/sos/Active';
import { Channels, clock, day } from '../../src/screens/sos/Flow';
import { MessageSign } from '../../src/screens/sos/Message';
import { Headline } from '../../src/screens/sos/Sending';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Screen, Text, TopBar } from '../../src/ui';

export default function PastIncident() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLocale();
  const { history } = useApp();
  const past = history.find((h) => h.id === id);
  if (!past) return <Redirect href="/history" />;
  return (
    <Screen top={<TopBar title={t('settings.history')} />}>
      <Headline
        icon={past.status === 'closed' ? 'check-circle' : 'close-circle'}
        tone={past.status === 'closed' ? 'ok' : 'secondary'}
        title={t(`history.${past.status}`)}
        hint={`${day(past.at)}, ${clock(past.at)}`}
      />
      <MessageSign report={past.report} caption={t('ended.message')} />
      <Channels title={t('ended.told')} list={past.channels} />
      {past.messages.length ? (
        <Conversation messages={past.messages} />
      ) : (
        <Text role="body" tone="secondary">
          {t('history.noMessages')}
        </Text>
      )}
    </Screen>
  );
}
