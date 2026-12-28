// "Say your answer": listens for one of the reply phrases the person recorded. Off until it is asked for, so it never hears the question.
import { makeTake, PRESELECT_AT, space, type StringKey } from '@awaz/shared';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useMicrophone } from '../../speech/useMicrophone';
import { canRecognise, recognise } from '../../speech/voice';
import { PAUSES, useApp, type OwnPhrase } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Button, Text } from '../../ui';

const replies: Partial<Record<string, StringKey>> = { yes: 'reply.yes', no: 'reply.no', repeat: 'reply.repeat', fast: 'reply.faster' };

export function SpokenReply({ onReply, onOk }: { onReply: (answer: StringKey | OwnPhrase) => void; onOk: () => void }) {
  const { t } = useLocale();
  const { enrolment, scripted, settings, own } = useApp();
  const [on, setOn] = useState(false);
  const [missed, setMissed] = useState(false);
  const mic = useMicrophone({
    on,
    pauseMs: PAUSES[settings.pause],
    onPhrase: async (samples) => {
      setOn(false);
      const take = makeTake(samples);
      const [top] = take ? await recognise(take, 'reply') : [];
      const sure = top && top.confidence >= PRESELECT_AT;
      // "I'm OK now" ends the incident, so it only opens the question, and a finger answers it.
      if (sure && top.phraseId === 'ok') return onOk();
      const answer = sure && (replies[top.phraseId] ?? own.find((p) => p.id === top.phraseId));
      if (answer) return onReply(answer);
      setMissed(true);
      AccessibilityInfo.announceForAccessibility(t('active.missed'));
    },
  });
  if (scripted || !canRecognise(enrolment, 'reply')) return null;
  const noMic = mic.state === 'refused' || mic.state === 'broken';
  return (
    <View style={{ gap: space[8] }}>
      <Button
        variant="neutral"
        icon={on ? 'stop' : 'microphone'}
        label={t(on ? 'active.listening' : 'active.speak')}
        onPress={() => {
          setMissed(false);
          setOn(!on);
        }}
      />
      {(missed || noMic) && (
        <Text role="body" tone="secondary">
          {t(noMic ? 'record.noMic' : 'active.missed')}
        </Text>
      )}
    </View>
  );
}
