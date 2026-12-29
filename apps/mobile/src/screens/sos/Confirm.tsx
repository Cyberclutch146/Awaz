import { aloneConflict, messageLines, phraseIds, profileLines, sentByLine, space, type AloneAnswer } from '@awaz/shared';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { REAL_CONTACTS } from '../../lib/config';
import { useApp, useVoiceReady } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Banner, Button, Card, Chip, Group, Row, Screen, Text, TopBar } from '../../ui';
import { FlowTop, StillThere } from './Flow';
import { HeardStrip, MessageSign, useMark } from './Message';
import { Obstacles } from './Obstacles';
import { useSpeech } from './useSpeech';

export function Confirm() {
  const { t, locale } = useLocale();
  const { machine, dispatch, send, draft, note, practice } = useApp();
  const voice = useVoiceReady();
  const [alone, setAlone] = useState<AloneAnswer | null>(null);
  const [marked, setMarked] = useMark();
  const { speak, say, speaking } = useSpeech();

  const report = draft(alone ?? 'unknown');
  const lines = messageLines(locale, report);
  const spoken = lines.map((l) => l.text).join(' ');

  // Read out when the screen opens, and again when an answer changes the words.
  useEffect(() => say(spoken), [spoken, say]);

  // Starts again where the phrases came from: with no voice set up, that is the pictures.
  const change = () => {
    dispatch({ type: 'CHANGE' });
    if (!voice) dispatch({ type: 'SHOW_GRID' });
  };

  return (
    <Screen
      top={
        <FlowTop>
          <TopBar title={t('confirm.title')} onBack={change} />
          {REAL_CONTACTS && !practice && <Banner icon="alert" tone="lamp" label={t('confirm.realContacts')} />}
          <StillThere />
        </FlowTop>
      }
      footer={
        <Button variant="sos" size="emergency" label={t('action.send')} onPress={() => send(alone ?? 'unknown')} />
      }
      second={
          <View style={{ flexDirection: 'row', gap: space[12], marginTop: space[4] }}>
            <Button grow variant="neutral" label={t('action.change')} onPress={change} />
            <Button grow variant="neutral" label={t('action.cancel')} onPress={() => dispatch({ type: 'CANCEL' })} />
          </View>
      }
    >
      <Obstacles />
      <MessageSign big report={report} caption={t('confirm.willSend')} marked={marked} />

      <Button
        variant="neutral"
        icon="volume-high"
        label={t(speaking ? 'confirm.speaking' : 'confirm.hearAgain')}
        disabled={speaking}
        onPress={() => speak(spoken)}
      />

      {aloneConflict(phraseIds(report)) && (
        <Card>
          <Text role="title" weight={700} accessibilityRole="header">
            {t('confirm.alone')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[12] }}>
            {(['yes', 'no', 'unknown'] as const).map((a) => (
              <Chip
                key={a}
                label={t(a === 'unknown' ? 'confirm.notSure' : `action.${a}`)}
                selected={alone === a}
                onPress={() => {
                  setAlone(a);
                  note({ alone: a });
                }}
              />
            ))}
          </View>
        </Card>
      )}

      <HeardStrip chosen={machine.chosen} lines={lines} marked={marked} onMark={setMarked} />

      <Group title={t('confirm.fromProfile')}>
        {[...profileLines(locale, report), sentByLine(locale)].map((text) => (
          <Row key={text}>
            <Text role="body">{text}</Text>
          </Row>
        ))}
      </Group>
    </Screen>
  );
}
