// Calls: to the emergency number, which the person starts, and to the contacts, which Awaz makes one after another.
import { space } from '@awaz/shared';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useApp, useNumberName } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Button, Card, Text } from '../../ui';

/** Opens the phone's dialer with the number ready. Practice shows the button but opens nothing. */
export function EmergencyCall({ big }: { big?: boolean }) {
  const { t } = useLocale();
  const { callEmergency, practice } = useApp();
  const number = useNumberName();
  return (
    <View style={{ gap: space[4] }}>
      <Button
        variant={big ? 'action' : 'neutral'}
        size={big ? 'emergency' : 'standard'}
        icon="phone"
        label={t('emergency.call', { number })}
        disabled={practice}
        onPress={callEmergency}
      />
      {big && (
        <Text role="body" tone="secondary">
          {t(practice ? 'practice.banner' : 'emergency.callHint')}
        </Text>
      )}
    </View>
  );
}

function useSecondsTo(until: number) {
  const count = () => Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const [left, setLeft] = useState(count);
  useEffect(() => {
    const id = setInterval(() => setLeft(count()), 500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until]);
  return left;
}

/** Who is being called. Every step can be stopped with one big button. */
export function RingCard() {
  const { t } = useLocale();
  const { ringing, ringer } = useApp();
  const said = !ringing
    ? ''
    : ringing.step === 'calling'
      ? t('ring.calling', { name: ringing.name })
      : ringing.step === 'ask'
        ? t('ring.ask', { name: ringing.name })
        : '';
  useEffect(() => {
    if (said) AccessibilityInfo.announceForAccessibility(said);
  }, [said]);

  if (!ringing) return null;
  if (ringing.step === 'over') return <Button variant="neutral" icon="phone-refresh" label={t('ring.again')} onPress={ringer.again} />;
  if (ringing.step === 'soon') return <Soon key={ringing.until} name={ringing.name} until={ringing.until} />;
  return (
    <Card>
      <Text role="title" weight={700} accessibilityRole="header">
        {said}
      </Text>
      {ringing.step === 'ask' ? (
        <Ask key={ringing.until} until={ringing.until} />
      ) : (
        <Button variant="neutral" icon="phone-off" label={t('ring.stop')} onPress={ringer.stop} />
      )}
    </Card>
  );
}

function Soon({ name, until }: { name: string; until: number }) {
  const { t } = useLocale();
  const { ringer } = useApp();
  const seconds = useSecondsTo(until);
  return (
    <Card>
      <Text role="title" weight={700} accessibilityRole="header">
        {t('ring.soon', { name, seconds })}
      </Text>
      <Button size="emergency" variant="neutral" icon="phone-off" label={t('ring.stop')} onPress={ringer.stop} />
      <Button variant="neutral" icon="phone" label={t('ring.now')} onPress={ringer.now} />
    </Card>
  );
}

function Ask({ until }: { until: number }) {
  const { t } = useLocale();
  const { ringer } = useApp();
  const seconds = useSecondsTo(until);
  return (
    <>
      <View style={{ flexDirection: 'row', gap: space[12] }}>
        <Button grow size="emergency" icon="check-bold" label={t('reply.yes')} onPress={() => ringer.answered(true)} />
        <Button grow size="emergency" icon="close-thick" label={t('reply.no')} onPress={() => ringer.answered(false)} />
      </View>
      <Text role="body" tone="secondary">
        {t('ring.askHint', { seconds })}
      </Text>
    </>
  );
}
