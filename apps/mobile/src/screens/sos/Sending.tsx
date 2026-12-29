import { onlyPretended, progress, reachedSomeone, space } from '@awaz/shared';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { API_URL, HAND_SMS, REAL_CONTACTS } from '../../lib/config';
import { useApp } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Banner, Button, Group, Icon, Row, Screen, Sheet, StatusRow, Text, TopBar, type IconName, type Tone } from '../../ui';
import { Channels, FlowTop, PracticeStrip } from './Flow';
import { EmergencyCall, RingCard } from './Calls';
import { MessageSign } from './Message';
import { Obstacles } from './Obstacles';
import { SendYourself } from './SendYourself';

/** The state in one glance: a picture, a word, and what it means. */
export function Headline({ icon, tone, title, hint }: { icon: IconName; tone: Tone; title: string; hint?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
      <Icon name={icon} size={40} tone={tone} />
      <View style={{ flex: 1 }}>
        <Text role="headline" weight={700} accessibilityRole="header">
          {title}
        </Text>
        {hint && (
          <Text role="body" tone="secondary">
            {hint}
          </Text>
        )}
      </View>
    </View>
  );
}

function LocationRow() {
  const { t } = useLocale();
  const { machine, fix, improving } = useApp();
  const sent = machine.report!.location;
  // The newest the phone knows; what was sent, once the phone was closed in between.
  const { lat, lon, accuracy_m } = fix ?? sent;
  const fine = !improving;
  if (lat === null || lon === null) {
    if (improving) return <StatusRow icon="map-marker-outline" name={t('home.location')} status={t('sending.improving')} statusIcon="crosshairs-gps" tone="info" />;
    return (
      <StatusRow icon="map-marker-outline" name={t('home.location')} status={t('category.unknown')} statusIcon="help-circle-outline" tone="warn" />
    );
  }
  return (
    <Row>
      <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
        <Icon name="map-marker-outline" />
        <View style={{ flex: 1, gap: space[4] }}>
          <Text weight={600}>{t('home.location')}</Text>
          <Text role="body" weight={600} tone={fine ? 'ok' : 'info'}>
            {accuracy_m === null ? t('category.unknown') : t('sending.accurate', { meters: Math.round(accuracy_m) })}
          </Text>
          <Text role="caption" mono tone="secondary">
            {lat.toFixed(5)}, {lon.toFixed(5)}
          </Text>
        </View>
        <Icon name={fine ? 'check-circle' : 'crosshairs-gps'} tone={fine ? 'ok' : 'info'} />
      </View>
      {!fine && (
        <Text role="body" tone="secondary">
          {t('sending.improving')}
        </Text>
      )}
    </Row>
  );
}

export function Sending() {
  const { t } = useLocale();
  const { machine, dispatch, practice, tryAgain, helpers, live, unsent } = useApp();
  const [mistake, setMistake] = useState(false);
  // Where the store allows no SMS permission, the person's own messages open at once. Not for a report found again
  // after a restart, nor for one that went by itself: then nobody may be there to press send.
  const [byHand] = useState(() => HAND_SMS && live && machine.report!.user_confirmed && Date.now() - Date.parse(machine.report!.created_at) < 60_000 && unsent().length > 0);
  const [yourself, setYourself] = useState(byHand);

  const delivered = reachedSomeone(machine.channels);
  const pretended = !practice && onlyPretended(machine.channels);
  const row = machine.channels.find((c) => c.channel === 'incidentPage');
  const page = row?.status;
  const noPage = !!API_URL && live && (!row || (page === 'failed' && row.refused));
  const stuck = machine.state === 'retrying';
  const far = progress(machine.channels, helpers.some((h) => !h.pretend));
  const news = far === 'answered' ? 'answered' : far === 'arrived' ? 'arrived' : 'requested';
  const title = t(pretended ? (REAL_CONTACTS ? 'sending.nobodyTitle' : 'sending.pretendTitle') : delivered ? `sending.${news}` : stuck ? 'sending.trying' : 'sending.title');

  useEffect(() => {
    if (delivered) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [delivered]);
  useEffect(() => AccessibilityInfo.announceForAccessibility(title), [title]);

  const report = machine.report!;

  return (
    <Screen
      top={
        <FlowTop>
          <TopBar />
          {noPage && <Banner icon="information-outline" label={t('sending.noPage')} />}
          {!practice && !noPage && (page === 'failed' || page === 'retrying') && <Banner icon="wifi-off" label={t('sending.offline')} />}
        </FlowTop>
      }
      footer={
        stuck ? (
          <Button size="emergency" icon="refresh" label={t('sending.tryNow')} onPress={tryAgain} />
        ) : (
          <Button label={t('sending.continue')} disabled={!delivered} onPress={() => dispatch({ type: 'DONE' })} />
        )
      }
      second={<Button variant="neutral" label={t('sending.mistake')} onPress={() => setMistake(true)} />}
    >
      <Headline
        icon={pretended ? 'test-tube' : delivered ? (news === 'requested' ? 'check' : 'check-circle') : stuck ? 'alert-circle' : 'arrow-up-circle-outline'}
        tone={pretended ? 'info' : delivered ? 'ok' : stuck ? 'warn' : 'info'}
        title={title}
        hint={t(pretended ? (REAL_CONTACTS ? 'ready.contactsBad' : 'sending.pretendHint') : delivered ? `sending.${news}Hint` : stuck ? 'sending.tryingHint' : 'sending.titleHint')}
      />
      <Obstacles sent />
      <RingCard />
      <EmergencyCall big />
      <Channels list={machine.channels} onSendYourself={() => setYourself(true)} />
      <Group>
        <LocationRow />
      </Group>
      <MessageSign report={report} />

      <Sheet visible={mistake} onClose={() => setMistake(false)} title={t('sending.mistakeTitle')} top={<PracticeStrip />}>
        <Text>{t('sending.mistakeBody')}</Text>
        <Button label={t('sending.mistakeNo')} onPress={() => setMistake(false)} />
        <Button variant="neutral" label={t('sending.mistakeYes')} onPress={() => dispatch({ type: 'FALSE_ALARM' })} />
      </Sheet>
      <SendYourself visible={yourself} atOnce={byHand} onClose={() => setYourself(false)} />
    </Screen>
  );
}
