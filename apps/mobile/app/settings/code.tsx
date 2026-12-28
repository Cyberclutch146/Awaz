// The operator's code, which lets this phone make a live page (D67).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useApp } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Field, Group, Screen, StatusRow, Text, TopBar } from '../../src/ui';

export default function Code() {
  const router = useRouter();
  const { t } = useLocale();
  const { code, setCode, codeWorks, checkCode } = useApp();
  const [typed, setTyped] = useState(code);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(!!code);

  const save = async () => {
    const next = typed.trim().toUpperCase();
    setBusy(true);
    const works = await checkCode(next);
    setBusy(false);
    setTyped(next);
    // Kept even when it does not work: then the phone knows not to promise a page.
    setCode(next);
    setChecked(true);
    AccessibilityInfo.announceForAccessibility(t(works === 'yes' ? 'code.works' : works === 'no' ? 'code.wrong' : 'code.later'));
    if (works === 'yes') router.back();
  };
  const same = checked && typed === code;

  return (
    <Screen top={<TopBar title={t('code.title')} />} footer={<Button label={t('action.save')} disabled={busy || (!typed.trim() && !code)} onPress={save} />}>
      <Text>{t('code.body')}</Text>
      <Text>{t('code.without')}</Text>
      <Field
        label={t('code.field')}
        helper={t('code.helper')}
        value={typed}
        maxLength={24}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        onChangeText={setTyped}
        error={same && code && codeWorks === 'no' ? t('code.wrong') : undefined}
      />
      {same && codeWorks !== 'no' && (code !== '' || codeWorks === 'yes') && (
        <Group>
          <StatusRow
            icon="web"
            name={t('ready.page')}
            status={t(codeWorks === 'yes' ? (code ? 'code.works' : 'code.notNeeded') : 'code.later')}
            statusIcon={codeWorks === 'yes' ? 'check-circle' : 'help-circle-outline'}
            tone={codeWorks === 'yes' ? 'ok' : 'secondary'}
          />
        </Group>
      )}
    </Screen>
  );
}
