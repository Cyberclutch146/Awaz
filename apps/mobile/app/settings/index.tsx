import { locales, space, type Locale } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSpeech } from '../../src/screens/sos/useSpeech';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Choice, Group, Row, RowButton, Screen, Sheet, StatusRow, Text, TopBar } from '../../src/ui';

const STEP = 15;
const [LEAST, MOST] = [30, 180];

/** Two keys and a number: a slider would need a steady drag. */
function Stepper() {
  const { t } = useLocale();
  const { settings, setSettings } = useApp();
  const value = settings.timerSeconds;
  const set = (timerSeconds: number) => setSettings({ ...settings, timerSeconds });
  return (
    <Row>
      <Text role="body" tone="secondary">
        {t('settings.timerAfter')}
      </Text>
      <Text role="title" weight={700} accessibilityLiveRegion="polite">
        {t('settings.seconds', { seconds: value })}
      </Text>
      <View style={{ flexDirection: 'row', gap: space[12] }}>
        <Button grow variant="neutral" icon="minus" label={t('settings.less')} disabled={value <= LEAST} onPress={() => set(value - STEP)} />
        <Button grow variant="neutral" icon="plus" label={t('settings.more')} disabled={value >= MOST} onPress={() => set(value + STEP)} />
      </View>
    </Row>
  );
}

export default function Settings() {
  const router = useRouter();
  const { t, locale, setLocale } = useLocale();
  const { settings, setSettings, dispatch, person, contacts, history, deleteEverything, live, consent } = useApp();
  const { speak } = useSpeech();
  const [sheet, setSheet] = useState<'language' | 'rate' | 'ask' | 'delete' | null>(null);
  const close = () => setSheet(null);
  const word = (on: boolean) => t(on ? 'settings.on' : 'settings.off');
  const askLabel = { more: 'settings.askMore', normal: 'settings.askNormal', less: 'settings.askLess' } as const;

  return (
    <Screen top={<TopBar title={t('home.settings')} />}>
      <Group title={t('settings.emergency')}>
        <StatusRow
          icon="phone-outline"
          name={t('home.simulatedNumber')}
          status={t('settings.numberNote')}
          statusIcon="lock-outline"
          tone="secondary"
        />
        <RowButton
          icon="phone-in-talk-outline"
          label={t('settings.callToo')}
          on={settings.callToo}
          onWord={word(settings.callToo)}
          onPress={() => setSettings({ ...settings, callToo: !settings.callToo })}
        />
        <RowButton
          icon="timer-outline"
          label={t('settings.timer')}
          detail={t('settings.timerBody')}
          on={settings.timer}
          onWord={word(settings.timer)}
          onPress={() => {
            dispatch({ type: 'OPT_IN', on: !settings.timer });
            setSettings({ ...settings, timer: !settings.timer });
          }}
        />
        {settings.timer && <Stepper />}
      </Group>

      <Group title={t('settings.language')}>
        <RowButton icon="translate" label={locales[locale].nativeName} onPress={() => setSheet('language')} />
      </Group>

      <Group title={t('settings.voice')}>
        <RowButton icon="speedometer" label={t('settings.rate')} detail={t(`settings.${settings.rate}`)} onPress={() => setSheet('rate')} />
        <RowButton icon="help-circle-outline" label={t('settings.threshold')} detail={t(askLabel[settings.ask])} onPress={() => setSheet('ask')} />
      </Group>

      <Group title={t('settings.you')}>
        <RowButton icon="account-outline" label={t('profile.title')} detail={person.name} onPress={() => router.push('/profile?edit=1')} />
        <RowButton
          icon="account-multiple-outline"
          label={t('contacts.title')}
          detail={contacts.map((c) => c.name).join(', ')}
          onPress={() => router.push('/contacts?edit=1')}
        />
        <RowButton icon="heart-pulse" label={t('medical.title')} onPress={() => router.push('/medical?edit=1')} />
      </Group>

      <Group title={t('settings.yourVoice')}>
        <RowButton icon="microphone-outline" label={t('settings.rerecord')} onPress={() => router.push(consent.voice ? '/enroll/phrases' : '/consent?edit=1')} />
      </Group>

      <Group title={t('settings.history')}>
        <RowButton icon="history" label={t('settings.history')} detail={String(history.length)} onPress={() => router.push('/history')} />
      </Group>

      <View style={{ marginTop: space[32] }}>
        <Button variant="neutral" icon="alert-circle-outline" label={t('settings.delete')} onPress={() => setSheet('delete')} />
      </View>

      <Sheet visible={sheet === 'language'} onClose={close} title={t('settings.language')}>
        <Choice<Locale>
          options={(Object.keys(locales) as Locale[]).map((value) => ({ value, label: locales[value].nativeName }))}
          value={locale}
          onChange={setLocale}
        />
        <Button label={t('action.done')} onPress={close} />
      </Sheet>
      <Sheet visible={sheet === 'rate'} onClose={close} title={t('settings.rate')}>
        <Choice
          options={(['slow', 'normal', 'fast'] as const).map((value) => ({ value, label: t(`settings.${value}`) }))}
          value={settings.rate}
          onChange={(rate) => setSettings({ ...settings, rate })}
        />
        <Button variant="neutral" icon="volume-high" label={t('settings.sample')} onPress={() => speak(t('settings.sampleText'))} />
        <Button label={t('action.done')} onPress={close} />
      </Sheet>
      <Sheet visible={sheet === 'ask'} onClose={close} title={t('settings.threshold')}>
        <Choice
          options={(['more', 'normal', 'less'] as const).map((value) => ({ value, label: t(askLabel[value]) }))}
          value={settings.ask}
          onChange={(ask) => setSettings({ ...settings, ask })}
        />
        <Button label={t('action.done')} onPress={close} />
      </Sheet>
      <Sheet visible={sheet === 'delete'} onClose={close} title={t('settings.deleteTitle')}>
        <Text>{t(live ? 'settings.deleteBusy' : 'settings.deleteBody')}</Text>
        <Button label={t('settings.keep')} onPress={close} />
        <Button
          variant="neutral"
          icon="alert-circle-outline"
          label={t('settings.delete')}
          disabled={live}
          onPress={() => {
            deleteEverything();
            router.dismissTo('/');
            router.push('/language');
          }}
        />
      </Sheet>
    </Screen>
  );
}
