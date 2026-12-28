import { useState } from 'react';
import { useApp } from '../../src/state/AppState';
import { Step, useStep } from '../../src/screens/setup/Step';
import { dropVoice } from '../../src/speech/voice';
import { useLocale } from '../../src/theme/LocaleProvider';
import { HAND_SMS } from '../../src/lib/config';
import { Button, Group, RowButton, Sheet, Text, type IconName } from '../../src/ui';

const items: { key: 'location' | 'sending' | 'voice' | 'health'; icon: IconName; needed: boolean }[] = [
  { key: 'location', icon: 'map-marker-outline', needed: true },
  { key: 'sending', icon: 'message-text-outline', needed: true },
  { key: 'voice', icon: 'microphone-outline', needed: false },
  { key: 'health', icon: 'heart-pulse', needed: false },
];

export default function Consent() {
  const { t } = useLocale();
  const { consent, setConsent, enrolment, scripted } = useApp();
  const { editing } = useStep('/consent');
  const [stop, setStop] = useState<'sending' | 'voice' | null>(null);
  // Later on, location may be taken back alone: the message then has the home address.
  const ready = consent.sending && (editing || consent.location);
  const recorded = !scripted && Object.keys(enrolment).length > 0;
  const press = (key: keyof typeof consent) => {
    if (editing && consent[key] && (key === 'sending' || (key === 'voice' && recorded))) setStop(key);
    else setConsent({ ...consent, [key]: !consent[key] });
  };
  const close = () => setStop(null);
  const group = (needed: boolean) => (
    <Group title={t(needed ? 'setup.required' : 'setup.optional')}>
      {items
        .filter((i) => i.needed === needed)
        .map(({ key, icon }) => (
          <RowButton
            key={key}
            icon={icon}
            label={t(`consent.${key}`)}
            detail={t(key === 'sending' && HAND_SMS ? 'consent.sendingBodyHand' : `consent.${key}Body`)}
            on={consent[key]}
            onWord={t(consent[key] ? 'consent.allowed' : 'consent.notAllowed')}
            onPress={() => press(key)}
          />
        ))}
    </Group>
  );
  return (
    <Step
      path="/consent"
      title={t('consent.title')}
      action={{ disabled: !ready }}
      second={
        ready ? undefined : (
          <Text role="body" tone="secondary">
            {t('consent.need')}
          </Text>
        )
      }
    >
      {group(true)}
      {group(false)}
      <Sheet visible={stop === 'sending'} onClose={close} title={t('consent.sending')}>
        <Text>{t('consent.sendingStop')}</Text>
        <Button label={t('consent.keep')} onPress={close} />
      </Sheet>
      <Sheet visible={stop === 'voice'} onClose={close} title={t('consent.voiceStop')}>
        <Text>{t('consent.voiceStopBody')}</Text>
        <Button label={t('consent.keep')} onPress={close} />
        <Button
          variant="neutral"
          icon="alert-circle-outline"
          label={t('consent.voiceStopYes')}
          onPress={() => {
            dropVoice();
            setConsent({ ...consent, voice: false });
            close();
          }}
        />
      </Sheet>
    </Step>
  );
}
