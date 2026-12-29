import { locales, regionIds, regions, type RegionId } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useReadiness } from '../../src/lib/phone';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Choice, Group, RowButton, Screen, Sheet, StatusRow, Text, TopBar } from '../../src/ui';
import { RestrictedHint } from '../../src/screens/sos/Obstacles';
import { Headline } from '../../src/screens/sos/Sending';

/** Everything that could stop a message, looked at before it matters. */
export default function Ready() {
  const router = useRouter();
  const { t, locale } = useLocale();
  const { settings, setSettings } = useApp();
  const { checks, wrong, look } = useReadiness((path) => router.push(path));
  const [choosing, setChoosing] = useState(false);
  const { region } = settings;
  const unknown = checks.some((c) => c.ok === null);

  return (
    <Screen top={<TopBar title={t('ready.title')} />} footer={<Button variant="neutral" icon="refresh" label={t('ready.check')} onPress={look} />}>
      <Headline
        icon={wrong.length ? 'alert-circle' : unknown ? 'help-circle-outline' : 'check-circle'}
        tone={wrong.length ? 'warn' : unknown ? 'secondary' : 'ok'}
        title={wrong.length ? t('ready.count', { count: wrong.length }) : t(unknown ? 'ready.some' : 'ready.all')}
      />
      <Group>
        {/* What is wrong comes first. */}
        {[...checks].sort((a, b) => Number(a.ok !== false) - Number(b.ok !== false)).map(({ key, name, ok, wrong: why, fix }) => (
          <StatusRow
            key={key}
            icon={icons[key]}
            name={t(name)}
            status={ok === null ? t('ready.unknown') : ok ? t('ready.fine') : t(why, { language: locales[locale].nativeName })}
            statusIcon={ok === null ? 'help-circle-outline' : ok ? 'check-circle' : 'alert-circle'}
            tone={ok === null ? 'secondary' : ok ? 'ok' : 'warn'}
            action={ok === false && fix ? { label: t('ready.fix'), onPress: fix } : undefined}
          />
        ))}
        <RestrictedHint />
      </Group>
      <Group title={t('settings.region')}>
        <RowButton icon="map-outline" label={t(region ? `region.${region}` : 'region.none')} onPress={() => setChoosing(true)} />
      </Group>
      {region && (
        <Text role="body" tone="secondary">
          {t(`region.${regions[region].certainty}`)}
        </Text>
      )}
      <Sheet visible={choosing} onClose={() => setChoosing(false)} title={t('settings.region')}>
        <Choice<RegionId>
          options={regionIds.map((value) => ({ value, label: t(`region.${value}`) }))}
          value={region}
          onChange={(value) => setSettings({ ...settings, region: value })}
        />
        <Button label={t('action.done')} onPress={() => setChoosing(false)} />
      </Sheet>
    </Screen>
  );
}

const icons = {
  sim: 'sim-outline', mic: 'microphone-outline', location: 'map-marker-outline', sms: 'message-text-outline', phone: 'phone-outline',
  contacts: 'account-multiple-outline', voice: 'account-voice', battery: 'battery-outline', phrases: 'waveform', page: 'web',
} as const;
