import { makeTake, MAX_UTTERANCES, PRESELECT_AT, scenarios, size, space, UNSURE_AT, type Candidate, type Heard, type PhraseId, type Take } from '@awaz/shared';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions, View } from 'react-native';
import { useMockLevel } from '../../dev/useMockLevel';
import { forgetSaid, recognise, remember } from '../../speech/voice';
import { useMicrophone } from '../../speech/useMicrophone';
import { PAUSES, useApp, useVoiceReady } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Night, useTheme } from '../../theme/ThemeProvider';
import { Button, Chip, Screen, Text, TopBar, VoiceHill } from '../../ui';
import { FlowTop, StillThere } from './Flow';

/** Stands in for one utterance, and for the pause after an understood one. */
const BEAT_MS = 2000;
// Where the back rule of the flat hill is, as a share of its height. Chips sit on it.
const FIRST_RULE = 0.35;

function Markers({ used }: { used: number }) {
  const { colors } = useTheme();
  const { t } = useLocale();
  return (
    <View
      accessible
      accessibilityLabel={t('listening.markers', { used, total: MAX_UTTERANCES })}
      style={{ flexDirection: 'row', gap: space[8] }}
    >
      {Array.from({ length: MAX_UTTERANCES }, (_, i) => (
        <View
          key={i}
          style={{
            width: space[40],
            height: space[12],
            borderRadius: 6,
            borderWidth: 2,
            borderColor: i < used ? colors.lamp : colors.border,
            backgroundColor: i < used ? colors.lamp : undefined,
          }}
        />
      ))}
    </View>
  );
}

/** "Ask me more often", and the other way: how sure Awaz has to be before it stops asking. */
const PRESELECT = { more: 0.9, normal: PRESELECT_AT, less: 0.6 };

type Result = { take: Take; candidates: Heard<PhraseId>[] } | null;
async function listenTo(samples: Float32Array): Promise<Result> {
  const take = makeTake(samples);
  return take && { take, candidates: await recognise(take, 'emergency') };
}

/** The night hill: dark in both themes, so the lit window and the moving line are all there is to look at. */
export const Listening = () => (
  <Night>
    <Panel />
  </Night>
);

function Panel() {
  const { t } = useLocale();
  const { machine, dispatch, fake, scripted, settings } = useApp();
  const { utterances, chosen, awaitingPick, heard } = machine;
  const voice = useVoiceReady();
  const { height } = useWindowDimensions();

  // The utterance list whose result has already been shown and put away.
  const [seen, setSeen] = useState(utterances);
  const last: Candidate[] | undefined = utterances[utterances.length - 1];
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

  // The dev panel's scripted caller, until a voice has been recorded. With nothing left to say, the screen stays as it is.
  const next = scripted ? scenarios[fake.scenario][utterances.length] : undefined;
  const goesOn = scripted ? !!next : utterances.length < MAX_UTTERANCES;
  useEffect(() => {
    if (!goesOn || (phase !== 'waiting' && phase !== 'understood')) return;
    if (phase === 'waiting' && !next) return;
    const id = setTimeout(() => {
      if (phase === 'waiting') dispatch({ type: 'HEARD', candidates: next! });
      else setSeen(utterances);
    }, BEAT_MS);
    return () => clearTimeout(id);
  }, [phase, utterances, next, goesOn, dispatch]);

  // The person's own voice, against their own recordings.
  const guess = useRef<Promise<Result> | null>(null);
  const mic = useMicrophone({
    on: !scripted && voice && !awaitingPick,
    pauseMs: PAUSES[settings.pause],
    // Starts in the pause after a phrase, so the answer is there when the pause has run out.
    onPause: (samples) => {
      guess.current = listenTo(samples);
    },
    onPhrase: async (samples, paused) => {
      const result = await (paused && guess.current ? guess.current : listenTo(samples));
      guess.current = null;
      if (!result?.candidates.length) return;
      remember(utterances.length + 1, result.take);
      dispatch({ type: 'HEARD', candidates: result.candidates, preselect: PRESELECT[settings.ask] });
    },
  });
  const mock = useMockLevel();
  const level = scripted ? mock : mic.level;
  useEffect(() => {
    // A new incident, or "Change": what was said before no longer counts.
    if (!utterances.length) forgetSaid();
  }, [utterances.length]);
  // Without a microphone there are always the pictures.
  const noMic = mic.state === 'refused' || mic.state === 'broken';
  useEffect(() => {
    if (!noMic) return;
    AccessibilityInfo.announceForAccessibility(t('listening.noMic'));
    dispatch({ type: 'SHOW_GRID' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noMic]);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(title);
  }, [phase, title, utterances]);

  const cancel = () => dispatch({ type: 'CANCEL' });
  const pick = (phraseId: Candidate['phraseId'] | null) => {
    dispatch({ type: 'PICK', phraseId });
    if (!phraseId) setSeen(utterances);
  };

  // The three candidates need the room, so the hill is short while they show.
  const hillHeight = phase === 'unsure' ? space[96] : Math.round(height * 0.36);
  const sky = Math.round(hillHeight * FIRST_RULE);

  const chips = chosen.length > 0 && (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[12] }}>
      {chosen.map(({ phraseId, by }) => (
        <Chip
          key={phraseId}
          icon={by === 'voice' ? 'check' : 'gesture-tap'}
          label={t(`phrase.${phraseId}`)}
          accessibilityLabel={t(by === 'voice' ? 'listening.chipHeard' : 'listening.chipPicked', { phrase: t(`phrase.${phraseId}`) })}
        />
      ))}
    </View>
  );

  return (
    <Screen
      top={
        <FlowTop>
          <TopBar onBack={cancel} />
          <StillThere />
        </FlowTop>
      }
      footer={
        <>
          {/* While it asks, the way out of the question has the place of Done, so it is never under the fold. */}
          {phase === 'unsure' ? (
            <Button variant="neutral" icon="close" label={t('listening.noneOfThese')} onPress={() => pick(null)} />
          ) : (
            <Button label={t('action.done')} disabled={!chosen.length} onPress={() => dispatch({ type: 'DONE' })} />
          )}
          <View style={{ flexDirection: 'row', gap: space[12] }}>
            <Button grow variant="neutral" icon="image-multiple" label={t('listening.showPictures')} onPress={() => dispatch({ type: 'SHOW_GRID' })} />
            <Button grow variant="neutral" label={t('action.cancel')} onPress={cancel} />
          </View>
        </>
      }
    >
      {/* The hill runs from edge to edge. */}
      <View style={{ marginHorizontal: -size.edge }}>
        {/* The chips take the sky above the hill, and push it down if they need more than that. */}
        <View style={{ minHeight: sky, justifyContent: 'flex-end', zIndex: 1, paddingHorizontal: size.edge }}>{chips}</View>
        <View style={{ marginTop: -sky }}>
          <VoiceHill
            level={level}
            state={phase === 'waiting' ? 'listening' : phase === 'notHeard' ? 'unsure' : phase}
            windowLit
            height={hillHeight}
          />
        </View>
      </View>
      <View style={{ gap: space[4] }}>
        <Text role={phase === 'unsure' ? 'headline' : 'display'} weight={700} accessibilityRole="header">
          {title}
        </Text>
        {(phase === 'waiting' || phase === 'understood') && (
          <Text role="title" tone="secondary">
            {t(chosen.length ? 'listening.more' : 'listening.hint')}
          </Text>
        )}
      </View>
      <Markers used={utterances.length} />

      {phase === 'unsure' && (
        <>
          {last!.slice(0, 3).map(({ phraseId }) => (
            <Button key={phraseId} variant="neutral" size="emergency" picture={phraseId} label={t(`phrase.${phraseId}`)} onPress={() => pick(phraseId)} />
          ))}
        </>
      )}
      {/* "Show pictures", the other way out, is in the footer just below. */}
      {phase === 'notHeard' && (
        <Button size="emergency" icon="microphone" label={t('listening.sayAgain')} onPress={() => setSeen(utterances)} />
      )}
    </Screen>
  );
}
