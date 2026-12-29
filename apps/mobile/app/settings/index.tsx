import { locales, space, type Locale } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSpeech } from '../../src/screens/sos/useSpeech';
import { API_URL, HAND_SMS, REAL_112 } from '../../src/lib/config';
import { appVersion } from '../../src/lib/phone';
import { useApp, useNumberName } from '../../src/state/AppState';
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
  const { settings, setSettings, dispatch, person, contacts, history, deleteEverything, live, consent, own, code, codeWorks } = useApp();
  const { speak } = useSpeech();
  const number = useNumberName();
  const [sheet, setSheet] = useState<'language' | 'rate' | 'ask' | 'pause' | 'delete' | null>(null);
  const close = () => setSheet(null);
  const word = (on: boolean) => t(on ? 'settings.on' : 'settings.off');
  const askLabel = { more: 'settings.askMore', normal: 'settings.askNormal', less: 'settings.askLess' } as const;
  const pauseLabel = { short: 'settings.pauseShort', normal: 'settings.pauseNormal', long: 'settings.pauseLong' } as const;

  return (
    <Screen top={<TopBar title={t('home.settings')} />}>
      <Group title={t('settings.emergency')}>
        <RowButton icon="clipboard-check-outline" label={t('ready.title')} onPress={() => router.push('/ready')} />
        <StatusRow
          icon="phone-outline"
          name={number}
          status={t(REAL_112 ? 'emergency.callHint' : 'settings.numberNote')}
          statusIcon="lock-outline"
          tone="secondary"
        />
        <RowButton
          icon="phone-outgoing-outline"
          label={t('settings.callContacts')}
          detail={t('settings.callContactsBody')}
          on={settings.callContacts}
          onWord={word(settings.callContacts)}
          onPress={() => setSettings({ ...settings, callContacts: !settings.callContacts })}
        />
        {settings.callContacts && (
          <RowButton
            icon="account-voice"
            label={t('settings.sayInCall')}
            detail={t('settings.sayInCallBody')}
            on={settings.sayInCall}
            onWord={word(settings.sayInCall)}
            onPress={() => setSettings({ ...settings, sayInCall: !settings.sayInCall })}
          />
        )}
        <RowButton
          icon="phone-in-talk-outline"
          label={t('settings.callToo', { number })}
          detail={t('settings.callTooBody')}
          on={settings.callToo}
          onWord={word(settings.callToo)}
          onPress={() => setSettings({ ...settings, callToo: !settings.callToo })}
        />
        <RowButton
          icon="timer-outline"
          label={t('settings.timer')}
          detail={t(HAND_SMS ? 'settings.timerBodyHand' : 'settings.timerBody')}
          on={settings.timer}
          onWord={word(settings.timer)}
          onPress={() => {
            dispatch({ type: 'OPT_IN', on: !settings.timer });
            setSettings({ ...settings, timer: !settings.timer });
          }}
        />
        {settings.timer && <Stepper />}
        {!!API_URL && (
          <RowButton
            icon="web"
            label={t('code.title')}
            detail={t(codeWorks === 'yes' ? (code ? 'code.works' : 'code.notNeeded') : !code ? 'code.none' : codeWorks === 'no' ? 'ready.pageBad' : 'ready.unknown')}
            onPress={() => router.push('/settings/code')}
          />
        )}
      </Group>

      <Group title={t('settings.language')}>
        <RowButton icon="translate" label={locales[locale].nativeName} onPress={() => setSheet('language')} />
      </Group>

      <Group title={t('settings.voice')}>
        <RowButton
          icon="volume-off"
          label={t('settings.quiet')}
          detail={t('settings.quietBody')}
          on={settings.quiet}
          onWord={word(settings.quiet)}
          onPress={() => setSettings({ ...settings, quiet: !settings.quiet })}
        />
        <RowButton icon="timer-sand" label={t('settings.pause')} detail={t(pauseLabel[settings.pause])} onPress={() => setSheet('pause')} />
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
        <RowButton icon="shield-check-outline" label={t('consent.title')} onPress={() => router.push('/consent?edit=1')} />
      </Group>

      <Group title={t('settings.yourVoice')}>
        <RowButton icon="microphone-outline" label={t('settings.rerecord')} onPress={() => router.push(consent.voice ? '/enroll/phrases' : '/consent?edit=1')} />
        <RowButton icon="message-text-outline" label={t('own.title')} detail={own.length ? own.map((p) => p.text).join(', ') : undefined} onPress={() => router.push('/settings/phrases')} />
      </Group>

      <Group title={t('settings.history')}>
        <RowButton icon="history" label={t('settings.history')} detail={String(history.length)} onPress={() => router.push('/history')} />
      </Group>

      <View style={{ marginTop: space[32] }}>
        <Button variant="neutral" icon="alert-circle-outline" label={t('settings.delete')} onPress={() => setSheet('delete')} />
      </View>

      {appVersion && (
        <Text role="caption" tone="secondary">
          {appVersion}
        </Text>
      )}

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
      <Sheet visible={sheet === 'pause'} onClose={close} title={t('settings.pause')}>
        <Choice
          options={(['short', 'normal', 'long'] as const).map((value) => ({ value, label: t(pauseLabel[value]) }))}
          value={settings.pause}
          onChange={(pause) => setSettings({ ...settings, pause })}
        />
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
