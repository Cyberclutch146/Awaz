import { MAX_UTTERANCES, scenarios, space, UNSURE_AT, type Candidate } from '@awaz/shared';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions, View } from 'react-native';
import { useMockLevel } from '../../dev/useMockLevel';
import { useApp } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { Button, Chip, Screen, Text, TopBar, VoiceHill } from '../../ui';

/** Stands in for one utterance, and for the pause after an understood one. */
const BEAT_MS = 2000;
// Where the back rule of the flat hill is, as a share of its height. Chips sit on it.
const FIRST_RULE = 0.35;

function Markers({ used }: { used: number }) {
  const { colors } = useTheme();
  const { t } = useLocale();
  return (
    <View style={{ flexDirection: 'row', gap: space[8] }}>
      {Array.from({ length: MAX_UTTERANCES }, (_, i) => (
        <View
          key={i}
          accessible
          accessibilityLabel={t(i < used ? 'listening.markerUsed' : 'listening.markerFree', {
            n: i + 1,
            total: MAX_UTTERANCES,
          })}
          style={{
            width: space[32],
            height: space[8],
            borderRadius: space[4],
            borderWidth: 1,
            borderColor: i < used ? colors.text : colors.textMuted,
            backgroundColor: i < used ? colors.text : undefined,
          }}
        />
      ))}
    </View>
  );
}

export function Listening() {
  const { t } = useLocale();
  const { machine, dispatch, fake } = useApp();
  const { utterances, chosen, awaitingPick } = machine;
  const level = useMockLevel();
  const { height } = useWindowDimensions();

  // The utterance list whose result has already been shown and put away.
  const [seen, setSeen] = useState(utterances);
  const last: Candidate[] | undefined = utterances[utterances.length - 1];
  const heard = last?.find((c) => chosen.some((x) => x.phraseId === c.phraseId))?.phraseId;
  const fresh = utterances !== seen && last !== undefined;

  const phase = awaitingPick
    ? 'unsure'
    : fresh && last[0].confidence < UNSURE_AT
      ? 'notHeard'
      : fresh && heard
        ? 'understood'
        : 'waiting';

  const title =
    phase === 'unsure'
      ? t('listening.whichOne')
      : phase === 'notHeard'
        ? t('listening.notHeard')
        : phase === 'understood'
          ? t(`phrase.${heard!}`)
          : t('listening.title');

  const next = scenarios[fake.scenario][utterances.length];

  // The fake microphone. With nothing left to say, the screen stays as it is.
  useEffect(() => {
    if (!next || (phase !== 'waiting' && phase !== 'understood')) return;
    const id = setTimeout(() => {
      if (phase === 'waiting') dispatch({ type: 'HEARD', candidates: next });
      else setSeen(utterances);
    }, BEAT_MS);
    return () => clearTimeout(id);
  }, [phase, utterances, next, dispatch]);

  useEffect(() => {
    if (phase !== 'waiting') AccessibilityInfo.announceForAccessibility(title);
  }, [phase, title, utterances]);

  const cancel = () => dispatch({ type: 'CANCEL' });
  const pick = (phraseId: Candidate['phraseId'] | null) => {
    dispatch({ type: 'PICK', phraseId });
    if (!phraseId) setSeen(utterances);
  };

  // The three candidates need the room, so the hill is short while they show.
  const hillHeight = phase === 'unsure' ? space[96] : Math.round(height * 0.34);
  const sky = Math.round(hillHeight * FIRST_RULE);

  const chips = chosen.length > 0 && (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[12] }}>
      {chosen.map(({ phraseId, by }) => (
        <Chip
          key={phraseId}
          icon={by === 'voice' ? 'check' : 'gesture-tap'}
          iconTone={by === 'voice' ? 'ok' : undefined}
          label={t(`phrase.${phraseId}`)}
        />
      ))}
    </View>
  );

  return (
    <Screen
      top={<TopBar title={t('home.sos')} onBack={cancel} />}
      footer={
        <>
          <Button label={t('action.done')} disabled={!chosen.length} onPress={() => dispatch({ type: 'DONE' })} />
          <View style={{ flexDirection: 'row', gap: space[12] }}>
            <Button grow variant="neutral" label={t('listening.showPictures')} onPress={() => dispatch({ type: 'SHOW_GRID' })} />
            <Button grow variant="quiet" label={t('action.cancel')} onPress={cancel} />
          </View>
        </>
      }
    >
      <View>
        {/* The chips take the sky above the hill, and push it down if they need more than that. */}
        <View style={{ minHeight: sky, justifyContent: 'flex-end', zIndex: 1 }}>{chips}</View>
        <View style={{ marginTop: -sky }}>
          <VoiceHill
            level={level}
            state={phase === 'waiting' ? 'listening' : phase === 'notHeard' ? 'unsure' : phase}
            windowLit
            height={hillHeight}
          />
        </View>
      </View>
      <Text role="headline" weight={500} accessibilityRole="header">
        {title}
      </Text>
      <Markers used={utterances.length} />

      {phase === 'unsure' && (
        <>
          {last!.slice(0, 3).map(({ phraseId }) => (
            <Button key={phraseId} variant="neutral" size="emergency" label={t(`phrase.${phraseId}`)} onPress={() => pick(phraseId)} />
          ))}
          <Button variant="quiet" label={t('listening.noneOfThese')} onPress={() => pick(null)} />
        </>
      )}
      {/* "Show pictures", the other way out, is in the footer just below. */}
      {phase === 'notHeard' && (
        <Button variant="neutral" size="emergency" label={t('listening.sayAgain')} onPress={() => setSeen(utterances)} />
      )}
    </Screen>
  );
}
