import { grid, space, type PhraseId } from '@awaz/shared';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useApp, useVoiceReady } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Button, Chip, Screen, Text, Tile, TopBar, useLargeText } from '../../ui';
import { FlowTop, StillThere } from './Flow';

const ids = grid.map((g) => g.phraseId);

export function Grid() {
  const { t } = useLocale();
  const { machine, dispatch, note } = useApp();
  const voice = useVoiceReady();
  // Three columns split words at large text sizes.
  const columns = useLargeText() ? 2 : 3;
  // What was already heard comes in ticked, and can be un-ticked here.
  const heard = machine.chosen.map((c) => c.phraseId);
  const [picked, setPicked] = useState<PhraseId[]>(() => heard.filter((id) => ids.includes(id)));
  const others = machine.chosen.filter((c) => !ids.includes(c.phraseId));
  const count = picked.length + others.length;

  const toggle = (id: PhraseId) => {
    const on = picked.includes(id);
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
      second={
          <View style={{ flexDirection: 'row', gap: space[12] }}>
            {voice && <Button grow variant="neutral" label={t('grid.back')} onPress={speak} />}
            <Button grow variant="neutral" label={t('action.cancel')} onPress={cancel} />
          </View>
      }
    >
      <Text role="body" tone="secondary">
        {t('grid.hint')}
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
    </Screen>
  );
}
