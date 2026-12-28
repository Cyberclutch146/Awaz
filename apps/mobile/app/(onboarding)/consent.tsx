import { useApp } from '../../src/state/AppState';
import { Step } from '../../src/screens/setup/Step';
import { useLocale } from '../../src/theme/LocaleProvider';
import { HAND_SMS } from '../../src/lib/config';
import { Group, RowButton, Text, type IconName } from '../../src/ui';

const items: { key: 'location' | 'sending' | 'voice' | 'health'; icon: IconName; needed: boolean }[] = [
  { key: 'location', icon: 'map-marker-outline', needed: true },
  { key: 'sending', icon: 'message-text-outline', needed: true },
  { key: 'voice', icon: 'microphone-outline', needed: false },
  { key: 'health', icon: 'heart-pulse', needed: false },
];

export default function Consent() {
  const { t } = useLocale();
  const { consent, setConsent } = useApp();
  const ready = consent.location && consent.sending;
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
            onPress={() => setConsent({ ...consent, [key]: !consent[key] })}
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
    </Step>
  );
}
