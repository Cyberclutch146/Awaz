import { onlyPretended, reachedSomeone } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { REAL_CONTACTS } from '../../lib/config';
import { useApp } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Button, Group, Row, Screen, Text } from '../../ui';
import { Channels, clock, FlowTop } from './Flow';
import { MessageSign } from './Message';
import { Headline } from './Sending';
import { HandLetters } from './SendYourself';

export function Ended() {
  const router = useRouter();
  const { t } = useLocale();
  const { machine, practice, finish, farewell, allTold } = useApp();
  const [endedAt] = useState(() => new Date().toISOString());
  const cancelled = machine.state === 'cancelled';
  const falseAlarm = machine.state === 'falseAlarm';
  // Nobody reached is said as that, and not over an empty list of people who were told.
  const pretended = !practice && onlyPretended(machine.channels);
  const told = !cancelled && !pretended && (practice || reachedSomeone(machine.channels));
  const report = machine.report!;

  const done = () => {
    finish();
    router.dismissTo(practice ? '/practice' : '/');
  };
  // System Back is Done, or the incident would never reach the history.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      done();
      return true;
    });
    return () => subscription.remove();
  });

  return (
    <Screen top={<FlowTop />} footer={<Button label={t('action.done')} onPress={done} />}>
      <Headline
        icon={cancelled ? 'close-circle' : 'check-circle'}
        tone={cancelled ? 'secondary' : 'ok'}
        title={t(cancelled ? 'ended.cancelled' : falseAlarm ? 'ended.falseAlarm' : 'ended.closed')}
      />
      {farewell.length === 0 && (
        <Text>
          {t(cancelled ? 'ended.cancelledBody' : practice ? 'practice.banner' : pretended ? (REAL_CONTACTS ? 'ended.falseNobody' : 'sending.pretendHint') : !told ? 'ended.falseNobody' : !allTold ? 'ended.telling' : falseAlarm ? 'ended.falseBody' : 'ended.closedBody')}
        </Text>
      )}
      {farewell.length > 0 && (
        <>
          <Text weight={700}>{t('ended.tellYourself')}</Text>
          <HandLetters letters={farewell} onSent={(letter) => farewell.find((f) => f.to === letter.to)?.done()} />
        </>
      )}
      {told && (
        <>
          {/* Only who was reached: nobody else was told anything. */}
          <Channels title={t('ended.told')} list={machine.channels.filter((c) => practice || (c.status === 'delivered' && !c.pretend))} />
          <Group title={t('ended.time')}>
            <Row>
              <Text mono>{t('ended.span', { from: clock(report.created_at), to: clock(endedAt) })}</Text>
            </Row>
          </Group>
          <Text role="body" weight={700} tone="secondary" accessibilityRole="header">
            {t('ended.message')}
          </Text>
          <MessageSign report={report} />
        </>
      )}
    </Screen>
  );
}
