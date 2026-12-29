import { messageLines, onlyPretended, progress, space, type Message, type PhraseId, type StringKey } from '@awaz/shared';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { REAL_CONTACTS } from '../../lib/config';
import { firstName, useApp, usePracticeQuestions, waitingQuestion, type OwnPhrase } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Button, Card, Group, Icon, Row, Screen, Sheet, Text, Tile, TopBar, type IconName } from '../../ui';
import { Channels, clock, FlowTop, PracticeStrip, StillThere } from './Flow';
import { EmergencyCall, RingCard } from './Calls';
import { MessageSign } from './Message';
import { Headline } from './Sending';
import { SpokenReply } from './SpokenReply';
import { useSpeech } from './useSpeech';

type Reply = { key: StringKey; icon?: IconName; picture?: PhraseId };

const replies: Reply[][] = [
  [{ key: 'reply.yes', icon: 'check-bold' }, { key: 'reply.no', icon: 'close-thick' }],
  [{ key: 'reply.cant_breathe', picture: 'cant_breathe' }, { key: 'reply.bleeding', picture: 'bleeding' }],
  [{ key: 'reply.faster', icon: 'run-fast' }, { key: 'reply.repeat', icon: 'message-reply-text' }],
];

export function Conversation({ messages }: { messages: Message[] }) {
  const { t } = useLocale();
  return (
    <Group title={t('active.conversation')}>
      {messages.map((m, i) => (
        <Row key={i}>
          <View accessible style={{ gap: space[4] }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space[8] }}>
              <Text role="body" tone="secondary" weight={600}>
                {t(m.from === 'user' ? 'active.you' : m.from === 'app' ? 'app.name' : `active.${m.from}`)}
              </Text>
              <Text role="body" mono tone="secondary">
                {clock(m.at)}
              </Text>
            </View>
            <Text weight={m.from === 'user' ? 700 : 400}>{m.text}</Text>
          </View>
        </Row>
      ))}
    </Group>
  );
}

export function Active() {
  const { t, locale } = useLocale();
  const { machine, dispatch, contacts, practice, stillHere, reply, helpers, own } = useApp();
  const { speak, say, stop } = useSpeech();
  const [ending, setEnding] = useState(false);
  const [details, setDetails] = useState(false);
  const [snack, setSnack] = useState<{ text: string; ok: boolean } | null>(null);
  usePracticeQuestions(t);

  const question = waitingQuestion(machine.messages);
  const report = machine.report!;

  // Read out once when it arrives. The question's place in the conversation tells two alike apart.
  const asked = question ? machine.messages.filter((m) => m.from !== 'app').length : 0;
  useEffect(() => {
    if (!asked || !question) return;
    say(question);
    AccessibilityInfo.announceForAccessibility(question);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);

  const answer = (key: StringKey | OwnPhrase) => {
    stillHere();
    stop();
    const went = reply(key);
    const word = went === 'page' || went === 'sms' ? 'active.sent' : went === 'later' ? 'active.willSend' : went === 'pretend' ? 'sending.pretendHint' : 'active.notSent';
    const said = t(word, { reply: typeof key === 'string' ? t(key) : key.text });
    if (key === 'reply.repeat') speak(messageLines(locale, report).map((l) => l.text).join(' '));
    setSnack({ text: said, ok: went !== 'none' && went !== 'later' });
    AccessibilityInfo.announceForAccessibility(said);
  };

  // The best news there is, so it is said aloud as well.
  const helper = helpers.at(-1);
  const coming = !helper ? '' : helper.name ? t(helper.pretend ? 'event.goingPretend' : 'event.goingName', { name: helper.name }) : t('event.acknowledged');
  useEffect(() => {
    if (!coming) return;
    say(coming);
    AccessibilityInfo.announceForAccessibility(coming);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [helpers.length]);

  const got = (channel: string) => machine.channels.some((c) => c.channel === channel && c.status === 'delivered' && !c.pretend);
  const called = machine.channels.find((c) => c.channel === 'caregiverCall')?.name;
  const pretended = !practice && onlyPretended(machine.channels);
  const summary = pretended ? t(REAL_CONTACTS ? 'ready.contactsBad' : 'sending.pretendHint') : practice ? t('sending.practice') : [
    got('sms112') && t('active.smsDelivered'),
    got('caregiverCall') && t('active.called', { name: called ?? firstName(contacts) }),
  ].filter(Boolean).join(locale === 'en' ? '. ' : '। ');

  // Whoever asks or is on the way has answered.
  const far = progress(machine.channels, helpers.some((h) => !h.pretend) || machine.messages.some((m) => m.from === 'dispatcher' || m.from === 'caregiver'));
  const news = far === 'answered' ? 'answered' : far === 'arrived' ? 'arrived' : 'requested';

  return (
    <Screen
      top={
        <FlowTop>
          <TopBar />
          <StillThere />
        </FlowTop>
      }
      // What was just where the thumb is. It stays until the next answer, so there is no hurry to read it.
      footer={
        snack && !question ? (
          <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
            <Icon name={snack.ok ? 'check-circle' : 'alert-circle'} tone={snack.ok ? 'ok' : 'warn'} />
            <View style={{ flex: 1 }}>
              <Text weight={600}>{snack.text}</Text>
            </View>
          </View>
        ) : undefined
      }
    >
      <Headline icon={pretended ? 'test-tube' : news === 'requested' ? 'check' : 'check-circle'} tone={pretended ? 'info' : 'ok'} title={t(pretended ? (REAL_CONTACTS ? 'sending.nobodyTitle' : 'sending.pretendTitle') : `sending.${news}`)} hint={[clock(report.created_at), summary].filter(Boolean).join(' · ')} />

      {coming !== '' && (
        <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
          <Icon name="walk" tone="ok" size={40} />
          <View style={{ flex: 1 }}>
            <Text role="title" weight={700}>
              {coming}
            </Text>
          </View>
        </View>
      )}

      {!question && <RingCard />}
      {!question && <EmergencyCall />}

      {question ? (
        <Card>
          <Text role="body" weight={700} tone="secondary">
            {t('active.asks')}
          </Text>
          <Text role="headline" weight={700} accessibilityRole="header">
            {question}
          </Text>
          <Button variant="neutral" icon="volume-high" label={t('confirm.hearAgain')} onPress={() => speak(question)} />
          <View style={{ flexDirection: 'row', gap: space[12] }}>
            <Button grow size="emergency" icon="check-bold" label={t('reply.yes')} onPress={() => answer('reply.yes')} />
            <Button grow size="emergency" icon="close-thick" label={t('reply.no')} onPress={() => answer('reply.no')} />
          </View>
          <Button variant="neutral" label={t('reply.dont_know')} onPress={() => answer('reply.dont_know')} />
          <SpokenReply onReply={answer} onOk={() => setEnding(true)} />
        </Card>
      ) : (
        <View style={{ gap: space[12] }}>
          <Text role="body" weight={700} tone="secondary" accessibilityRole="header">
            {t('active.tellMore')}
          </Text>
          {replies.map((row, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: space[12] }}>
              {row.map(({ key, icon, picture }) => (
                <Tile key={key} size="reply" icon={icon} picture={picture} label={t(key)} onPress={() => answer(key)} />
              ))}
            </View>
          ))}
          <Button variant="neutral" label={t('reply.dont_know')} onPress={() => answer('reply.dont_know')} />
          {own.map((p) => (
            <Button key={p.id} variant="neutral" label={p.text} onPress={() => answer(p)} />
          ))}
          <SpokenReply onReply={answer} onOk={() => setEnding(true)} />
        </View>
      )}

      {machine.messages.length > 0 && <Conversation messages={machine.messages} />}
      <Button variant="neutral" icon="format-list-bulleted" label={t('active.seeSent')} onPress={() => setDetails(true)} />

      <View style={{ marginTop: space[32] }}>
        <Button variant="neutral" icon="hand-okay" label={t('reply.ok')} onPress={() => setEnding(true)} />
      </View>

      <Sheet visible={details} onClose={() => setDetails(false)} title={t('ended.message')} top={<PracticeStrip />}>
        <MessageSign report={report} />
        <Channels list={machine.channels} />
        <Button variant="neutral" label={t('action.close')} onPress={() => setDetails(false)} />
      </Sheet>
      <Sheet visible={ending} onClose={() => setEnding(false)} title={t('active.endTitle')} top={<PracticeStrip />}>
        <Text>{t('active.endBody')}</Text>
        <Button label={t('active.endNo')} onPress={() => setEnding(false)} />
        <Button variant="neutral" label={t('active.endYes')} onPress={() => dispatch({ type: 'CLOSE' })} />
      </Sheet>
    </Screen>
  );
}
