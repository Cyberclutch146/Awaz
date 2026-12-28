import { messageLines, place, profileLines } from '@awaz/shared';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Share } from 'react-native';
import { Conversation } from '../../src/screens/sos/Active';
import { Channels, clock, day } from '../../src/screens/sos/Flow';
import { MessageSign } from '../../src/screens/sos/Message';
import { Headline } from '../../src/screens/sos/Sending';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Screen, Text, TopBar } from '../../src/ui';

export default function PastIncident() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useLocale();
  const { history } = useApp();
  const past = history.find((h) => h.id === id);
  if (!past) return <Redirect href="/history" />;
  const when = `${day(past.at)}, ${clock(past.at)}`;
  /** Everything on this screen as plain text, for a doctor or the family. It goes only where the person sends it. */
  const share = () =>
    Share.share({
      message: [
        `Awaz · ${when} · ${t(`history.${past.status}`)}`,
        ...messageLines(locale, past.report).map((l) => l.text),
        ...profileLines(locale, past.report),
        `${t('home.location')}: ${place(locale, past.report)}`,
        ...past.messages.map((m) => `${clock(m.at)} ${t(m.from === 'user' ? 'active.you' : m.from === 'app' ? 'app.name' : `active.${m.from}`)}: ${m.text}`),
      ].join('\n'),
    }).catch(() => {});
  return (
    <Screen
      top={<TopBar title={t('settings.history')} />}
      footer={<Button variant="neutral" icon="share-variant" label={t('history.share')} onPress={share} />}
    >
      <Headline
        icon={past.status === 'closed' ? 'check-circle' : 'close-circle'}
        tone={past.status === 'closed' ? 'ok' : 'secondary'}
        title={t(`history.${past.status}`)}
        hint={when}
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
