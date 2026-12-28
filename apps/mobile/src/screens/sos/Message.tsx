// The message on its sign, the strip of phrases it was made from, and the link between the two.
import { hasPicture, messageLines, phraseIds, space, type MessageLine, type PhraseId, type Report } from '@awaz/shared';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useLocale } from '../../theme/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { Chip, Pictogram, Sign, Text, useLargeText } from '../../ui';

/** `marked` is the phrase whose lines get the bar. */
export function MessageSign({ report, caption, marked, big, pictured = true }: {
  report: Report; caption?: string; marked?: PhraseId | null; big?: boolean; pictured?: boolean;
}) {
  const { colors } = useTheme();
  const { locale } = useLocale();
  const lines = messageLines(locale, report);
  const pictures = pictured ? phraseIds(report).filter(hasPicture).slice(0, 4) : [];
  // Steps down for a long message, never below 28.
  const largeText = useLargeText();
  const long = largeText || lines.reduce((n, l) => n + l.text.length, 0) > 90;
  return (
    <Sign>
      {caption && (
        <Text role="body" weight={600} tone="onSign">
          {caption}
        </Text>
      )}
      {pictures.length > 0 && (
        <View style={{ flexDirection: 'row', gap: space[12] }}>
          {pictures.map((id) => (
            <Pictogram key={id} name={id} size={big ? 56 : 40} on="sign" />
          ))}
        </View>
      )}
      <View style={{ gap: space[8] }}>
        {lines.map((line, i) => {
          const on = !!marked && line.from?.includes(marked);
          return (
            <View
              key={i}
              style={{ paddingLeft: marked ? space[12] : 0, borderLeftWidth: marked ? space[8] : 0, borderLeftColor: on ? colors.lamp : colors.sign }}
            >
              <Text role={big ? (long ? 'headline' : 'message') : 'title'} weight={700} tone="onSign">
                {line.text}
              </Text>
            </View>
          );
        })}
      </View>
    </Sign>
  );
}

/** "What I heard": pressing a phrase marks the line it made. */
export function HeardStrip({ chosen, lines, marked, onMark }: {
  chosen: { phraseId: PhraseId; by: 'voice' | 'user' }[];
  lines: MessageLine[];
  marked: PhraseId | null;
  onMark: (id: PhraseId | null) => void;
}) {
  const { t } = useLocale();
  if (!chosen.length) return null;
  const mark = (id: PhraseId) => {
    if (marked === id) return onMark(null);
    onMark(id);
    const line = lines.find((l) => l.from?.includes(id))?.text ?? '';
    AccessibilityInfo.announceForAccessibility(t('confirm.linked', { phrase: t(`phrase.${id}`), line }));
  };
  return (
    <View style={{ gap: space[8] }}>
      <Text role="body" weight={700} tone="secondary" accessibilityRole="header">
        {t(chosen.some((c) => c.by === 'voice') ? 'confirm.whatHeard' : 'confirm.whatChosen')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[12] }}>
        {chosen.map(({ phraseId, by }) => (
          <Chip
            key={phraseId}
            icon={by === 'voice' ? 'check' : 'gesture-tap'}
            iconTone={by === 'voice' ? 'ok' : undefined}
            label={t(`phrase.${phraseId}`)}
            accessibilityLabel={t(by === 'voice' ? 'listening.chipHeard' : 'listening.chipPicked', { phrase: t(`phrase.${phraseId}`) })}
            selected={marked === phraseId}
            onPress={() => mark(phraseId)}
          />
        ))}
      </View>
    </View>
  );
}

export function useMark() {
  return useState<PhraseId | null>(null);
}
