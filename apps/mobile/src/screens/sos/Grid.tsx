import { grid, space, TRIES_BEFORE_PICTURES, type PhraseId } from '@awaz/shared';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions, View } from 'react-native';
import { useApp, useVoiceReady } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Button, Chip, Screen, Text, Tile, TopBar, useLargeText } from '../../ui';
import { FlowTop, StillThere } from './Flow';
import { useSpeech } from './useSpeech';

/** Three tiles of 116 with their gaps and the edges of the screen. */
const THREE_FROM = 412;
const ids = grid.map((g) => g.phraseId);

export function Grid() {
  const { t } = useLocale();
  const { machine, dispatch, note } = useApp();
  const voice = useVoiceReady();
  const { say } = useSpeech();
  const { width } = useWindowDimensions();
  // Three columns split words at large text sizes, and are too narrow for an unsteady hand on a small phone.
  const columns = useLargeText() || width < THREE_FROM ? 2 : 3;
  /** Awaz came here by itself, because it understood nothing. */
  const hint = t(machine.utterances.length >= TRIES_BEFORE_PICTURES && !machine.chosen.length ? 'grid.notUnderstood' : 'grid.hint');
  useEffect(() => AccessibilityInfo.announceForAccessibility(hint), [hint]);
  // What was already heard comes in ticked, and can be un-ticked here.
  const heard = machine.chosen.map((c) => c.phraseId);
  const [picked, setPicked] = useState<PhraseId[]>(() => heard.filter((id) => ids.includes(id)));
  const others = machine.chosen.filter((c) => !ids.includes(c.phraseId));
  const count = picked.length + others.length;

  /** Heard as well as seen. Whoever uses a screen reader hears it already. */
  const sayPicked = async (id: PhraseId) => {
    if (picked.includes('danger') || picked.includes('thief')) return;
    if (!(await AccessibilityInfo.isScreenReaderEnabled())) say(t(`phrase.${id}`));
  };
  const toggle = (id: PhraseId) => {
    const on = picked.includes(id);
    // Not the two that mean somebody may be listening.
    if (!on && id !== 'danger' && id !== 'thief') sayPicked(id);
    const next = on ? picked.filter((x) => x !== id) : [...picked, id];
    setPicked(next);
    note({ pictures: next });
    AccessibilityInfo.announceForAccessibility(t(on ? 'grid.unpicked' : 'grid.picked', { phrase: t(`phrase.${id}`) }));
  };
  const done = () =>
    dispatch({ type: 'ICON_CHOSEN', phraseIds: picked, removed: heard.filter((id) => ids.includes(id) && !picked.includes(id)) });
  const cancel = () => dispatch({ type: 'CANCEL' });
  const speak = () => dispatch({ type: 'CHANGE' });

  return (
    <Screen
      top={
        <FlowTop>
          {/* Back does what the button at the bottom says, so nothing chosen by voice is lost. */}
          <TopBar title={t('grid.title')} onBack={voice ? speak : cancel} />
          <StillThere />
        </FlowTop>
      }
      footer={
        <Button label={count ? t('grid.doneCount', { count }) : t('action.done')} disabled={!count} onPress={done} />
      }
    >
      <Text role="body" tone="secondary">
        {hint}
      </Text>
      {/* Heard, but with no picture of its own: shown, so the count below adds up. */}
      {others.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[12] }}>
          {others.map(({ phraseId }) => (
            <Chip key={phraseId} icon="check" label={t(`phrase.${phraseId}`)} accessibilityLabel={t('listening.chipHeard', { phrase: t(`phrase.${phraseId}`) })} />
          ))}
        </View>
      )}
      {Array.from({ length: Math.ceil(grid.length / columns) }, (_, row) => (
        <View key={row} style={{ flexDirection: 'row', gap: space[12] }}>
          {grid.slice(row * columns, (row + 1) * columns).map(({ phraseId }) => (
            <Tile
              key={phraseId}
              picture={phraseId}
              label={t(`phrase.${phraseId}`)}
              selected={picked.includes(phraseId)}
              onPress={() => toggle(phraseId)}
            />
          ))}
        </View>
      ))}
      {/* After the pictures, which need the room. The arrow at the top does the same. */}
      <View style={{ flexDirection: 'row', gap: space[12], marginTop: space[16] }}>
        {voice && <Button grow variant="neutral" label={t('grid.back')} onPress={speak} />}
        <Button grow variant="neutral" label={t('action.cancel')} onPress={cancel} />
      </View>
    </Screen>
  );
}
