// Dev only: every primitive in every variant. Exempt from the t() rule.
// ?locale=bn and ?theme=dark preset the switches for screenshots.
import { grid, locales, space, type as scale, type Locale, type Theme } from '@awaz/shared';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useLocale } from '../../src/theme/LocaleProvider';
import { useTheme } from '../../src/theme/ThemeProvider';
import {
  Banner, Button, Card, Chip, Field, Icon, Screen, Sheet, StatusRow, Text, Tile, TopBar, type IconName,
} from '../../src/ui';

const Row = ({ children }: { children: ReactNode }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[12] }}>{children}</View>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ gap: space[12], marginTop: space[24] }}>
    <Text role="headline" weight={500} accessibilityRole="header">
      {title}
    </Text>
    {children}
  </View>
);

export default function Gallery() {
  const params = useLocalSearchParams<{ locale?: Locale; theme?: Theme }>();
  const { locale, setLocale, t } = useLocale();
  const { scheme, setOverride } = useTheme();
  const [sends, setSends] = useState(0);
  const [picked, setPicked] = useState<string[]>(['fire']);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    if (params.locale && params.locale in locales) setLocale(params.locale);
    if (params.theme) setOverride(params.theme);
    // The setters are not stable; only a new link should apply.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.locale, params.theme]);

  const toggle = (id: string) => setPicked((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));
  const nothing = () => {};
  // Three columns split words at large text sizes (plan 1.9).
  const columns = useWindowDimensions().fontScale >= 1.5 ? 2 : 3;

  return (
    <Screen top={<TopBar title="Gallery" />} footer={<Button variant="sos" size="emergency" label={t('action.send')} onPress={() => setSends((n) => n + 1)} />}>
      <Row>
        {(['light', 'dark'] as const).map((s) => (
          <Chip key={s} label={s} selected={scheme === s} onPress={() => setOverride(s)} />
        ))}
        {(Object.keys(locales) as Locale[]).map((l) => (
          <Chip key={l} label={locales[l].nativeName} selected={locale === l} onPress={() => setLocale(l)} />
        ))}
      </Row>

      <Section title={t('phrase.chest_pain')}>
        {(Object.keys(scale) as (keyof typeof scale)[]).map((role) => (
          <Text key={role} role={role}>
            {t('phrase.cant_breathe')} · {role}
          </Text>
        ))}
        <Row>
          {(['secondary', 'muted', 'ok', 'warn', 'info'] as const).map((tone) => (
            <Text key={tone} tone={tone} role="body">
              {tone}
            </Text>
          ))}
        </Row>
        <Text mono>22.4989, 88.3185 · 14:03</Text>
      </Section>

      <Section title="Button">
        <Button label={t('action.next')} onPress={nothing} />
        <Button variant="neutral" icon="grid" label={t('action.change')} onPress={nothing} />
        <Button variant="quiet" label={t('action.cancel')} onPress={nothing} />
        <Button label={t('action.save')} onPress={nothing} disabled />
        <Row>
          <Button grow variant="neutral" label={t('action.yes')} onPress={nothing} />
          <Button grow variant="neutral" label={t('action.no')} onPress={nothing} />
        </Row>
        <Text role="body">Send pressed {sends} times</Text>
      </Section>

      <Section title="Tile">
        {Array.from({ length: Math.ceil(6 / columns) }, (_, row) => (
          <Row key={row}>
            {grid.slice(row * columns, (row + 1) * columns).map((item) => (
              <Tile
                key={item.phraseId}
                icon={item.icon as IconName}
                label={t(`phrase.${item.phraseId}`)}
                selected={picked.includes(item.phraseId)}
                onPress={() => toggle(item.phraseId)}
              />
            ))}
          </Row>
        ))}
        <Row>
          <Tile size="reply" icon="check" label={t('reply.yes')} onPress={nothing} />
          <Tile size="reply" icon="run-fast" label={t('reply.faster')} onPress={nothing} />
        </Row>
      </Section>

      <Section title="Chip">
        <Row>
          <Chip icon="check" iconTone="ok" label={t('phrase.chest_pain')} onPress={nothing} />
          <Chip icon="gesture-tap" label={t('phrase.alone')} selected onPress={nothing} />
        </Row>
      </Section>

      <Section title="Status">
        <StatusRow icon="message-text-outline" name="Simulated 112" status={t('status.delivered')} statusIcon="check-circle-outline" tone="ok" />
        <StatusRow icon="phone-outline" name="Mitali" status={t('status.retrying', { seconds: 5 })} statusIcon="refresh" tone="warn" />
        <StatusRow
          icon="web"
          name="Live page"
          status={t('status.failed')}
          statusIcon="alert-circle-outline"
          tone="warn"
          action={{ label: t('action.send'), onPress: nothing }}
        />
        <StatusRow icon="message-outline" name="Mitali" status={t('status.queued')} statusIcon="clock-outline" tone="secondary" />
      </Section>

      <Section title="Banner">
        <Banner icon="school-outline" label="Practice" tone="info" />
        <Banner icon="information-outline" label="Simulated 112" />
        <Banner icon="alert-outline" label="Incident active" tone="warn" />
      </Section>

      <Section title="Card and Field">
        <Card>
          <Text role="title" weight={500}>
            {t('phrase.alone')}
          </Text>
          <Text tone="secondary">{t('phrase.not_alone')}</Text>
        </Card>
        <Field label="Name" helper="As it should be read out" defaultValue="Arun Mukherjee" />
        <Field label="Age" error="Enter a number" defaultValue="fifty" />
      </Section>

      <Section title="Sheet and Icon">
        <Button variant="neutral" label="Sheet" onPress={() => setSheet(true)} />
        <Row>
          <Icon name="ambulance" />
          <Icon name="ambulance" size={40} />
        </Row>
      </Section>

      <Sheet visible={sheet} onClose={() => setSheet(false)} title={t('action.send')}>
        <Text>{t('phrase.someone_hurt')}</Text>
        <Button variant="neutral" label={t('action.cancel')} onPress={() => setSheet(false)} />
      </Sheet>
    </Screen>
  );
}
