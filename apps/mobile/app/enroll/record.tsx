// Five good takes of one phrase. Each is checked at once, and only its shape is kept, not the sound.
import { checkTake, makeTake, phrases, size, space, type Quality } from '@awaz/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions, View } from 'react-native';
import { play, stopPlaying } from '../../src/speech/playback';
import { useMicrophone } from '../../src/speech/useMicrophone';
import { addTake, checkPhrase, dropPhrase, TAKES, useEnrolment, type VoiceId } from '../../src/speech/voice';
import { PAUSES, useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Night, useTheme } from '../../src/theme/ThemeProvider';
import { Button, Icon, Screen, Text, TopBar, VoiceHill } from '../../src/ui';

function Takes({ n }: { n: number }) {
  const { colors } = useTheme();
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: space[8] }}>
      {Array.from({ length: TAKES }, (_, i) => (
        <View
          key={i}
          style={{
            width: space[40],
            height: space[12],
            borderRadius: 6,
            borderWidth: 2,
            borderColor: i < n ? colors.lamp : colors.border,
            backgroundColor: i < n ? colors.lamp : undefined,
          }}
        />
      ))}
    </View>
  );
}

function Recorder() {
  const router = useRouter();
  const { t } = useLocale();
  const { settings, own } = useApp();
  const enrolment = useEnrolment();
  const { height } = useWindowDimensions();
  const id = useLocalSearchParams<{ phrase?: string }>().phrase;
  const mine = own.find((p) => p.id === id);
  const known = phrases.find((p) => p.id === id) ?? phrases[0];
  const phrase: { id: VoiceId; text: string } = mine ?? { id: known.id, text: t(known.key) };
  const kept = enrolment[phrase.id];
  const [recording, setRecording] = useState(false);
  const [result, setResult] = useState<Quality | null>(null);
  const [tries, setTries] = useState(0);
  const [last, setLast] = useState<Float32Array | null>(null);
  // A phrase that is done, or came out weak, starts over. The old takes stay until the first new one is good.
  const [fresh, setFresh] = useState(!!kept && (!!kept.weak || kept.takes >= TAKES));
  const takes = fresh ? 0 : Math.min(kept?.takes ?? 0, TAKES);
  const complete = takes >= TAKES;
  const good = result === 'good';

  const goOn = () => {
    const after = mine ? undefined : phrases[phrases.indexOf(known) + 1];
    if (after) router.replace({ pathname: '/enroll/record', params: { phrase: after.id } });
    else router.back();
  };

  const got = (samples: Float32Array | null) => {
    const take = samples && makeTake(samples);
    const quality = samples ? checkTake(samples) : 'quiet';
    setRecording(false);
    setTries((n) => n + 1);
    setResult(take ? quality : quality === 'good' ? 'noise' : quality);
    if (!take || quality !== 'good') return;
    if (fresh) dropPhrase(phrase.id);
    setFresh(false);
    setLast(samples);
    addTake(phrase.id, take);
    if (takes + 1 === TAKES) checkPhrase(phrase.id);
  };
  const mic = useMicrophone({ on: recording, onPhrase: got, pauseMs: PAUSES[settings.pause] });
  const noMic = mic.state === 'refused' || mic.state === 'broken';
  const stop = () => {
    // Nothing that stood out from the room was heard: say so.
    if (noMic) setRecording(false);
    else if (!mic.finish()) got(null);
  };
  const start = () => {
    stopPlaying();
    setResult(null);
    setRecording(true);
  };
  useEffect(() => stopPlaying, []);

  const said = noMic ? t('record.noMic') : recording ? t('record.recording') : result ? t(`record.${result}`) : t('record.say');
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(said);
  }, [said, tries]);

  const main = recording ? (
    <Button size="emergency" icon="stop" label={t('record.stop')} onPress={stop} />
  ) : complete ? (
    <Button size="emergency" label={t(mine ? 'action.done' : 'record.nextPhrase')} onPress={goOn} />
  ) : (
    <Button
      size="emergency"
      icon="microphone"
      label={t(!result ? 'record.record' : good ? 'record.next' : 'record.again')}
      onPress={start}
    />
  );

  return (
    <Screen
      top={<TopBar title={t('record.take', { n: Math.min(takes + 1, TAKES), total: TAKES })} />}
      footer={
        <>
          {main}
          <View style={{ flexDirection: 'row', gap: space[12] }}>
            <Button grow variant="neutral" icon="volume-high" label={t('record.hear')} disabled={!good || !last} onPress={() => last && play(last)} />
            {!complete && <Button grow variant="neutral" label={t('record.skip')} disabled={recording} onPress={goOn} />}
          </View>
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <Text role="title" tone="secondary">
          {t(noMic ? 'record.noMic' : recording ? 'record.recording' : 'record.say')}
        </Text>
        <Text role="display" weight={700} accessibilityRole="header">
          {phrase.text}
        </Text>
      </View>
      <Takes n={takes} />
      {/* Above the hill, so it is seen on a small phone without scrolling. */}
      {result && (
        <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
          <Icon name={good ? 'check-circle' : 'alert-circle'} size={40} tone={good ? 'ok' : 'warn'} />
          <View style={{ flex: 1 }}>
            <Text role="title" weight={600}>
              {t(`record.${result}`)}
            </Text>
          </View>
        </View>
      )}
      <View style={{ marginHorizontal: -size.edge }}>
        <VoiceHill
          level={mic.level}
          state={recording ? 'listening' : good ? 'understood' : result ? 'unsure' : 'idle'}
          windowLit={recording || good}
          height={Math.round(height * 0.26)}
        />
      </View>
    </Screen>
  );
}

export default function Record() {
  const { phrase } = useLocalSearchParams<{ phrase?: string }>();
  // Keyed, so the next phrase starts clean.
  return (
    <Night>
      <Recorder key={phrase} />
    </Night>
  );
}
