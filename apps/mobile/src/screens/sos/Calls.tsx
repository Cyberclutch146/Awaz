// Calls: to the emergency number, which the person starts, and to the contacts, which Awaz makes one after another.
import { space, statusKey } from '@awaz/shared';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { REAL_112, REAL_CONTACTS, SIMULATED_112 } from '../../lib/config';
import { useApp, useNumberName } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Button, Card, Text } from '../../ui';

/** Opens the phone's dialer with the number ready. Practice shows the button but opens nothing. */
export function EmergencyCall({ big }: { big?: boolean }) {
  const { t } = useLocale();
  const { callEmergency, practice } = useApp();
  const number = useNumberName();
  // Where the contacts are real and this call is not, it must not look like the one to press.
  const loud = big && !REAL_CONTACTS;
  return (
    <View style={{ gap: space[4] }}>
      <Button
        variant={loud ? 'action' : 'neutral'}
        size={loud ? 'emergency' : 'standard'}
        icon="phone"
        label={t('emergency.call', { number })}
        disabled={practice}
        onPress={callEmergency}
      />
      {big && (
        <Text role="body" tone="secondary">
          {t(practice ? 'practice.banner' : REAL_112 || SIMULATED_112 ? 'emergency.callHint' : 'settings.numberNote')}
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
  const { ringing, allowed, askFor } = useApp();
  const ringer = useRingButtons();
  const said = !ringing
    ? ''
    : ringing.step === 'calling'
      ? t('ring.calling', { name: ringing.name })
      : ringing.step === 'held'
        ? t('ring.held')
        : ringing.step === 'ask'
        ? t('ring.ask', { name: ringing.name })
        : '';
  useEffect(() => {
    if (said) AccessibilityInfo.announceForAccessibility(said);
  }, [said]);

  if (!ringing) return null;
  if (ringing.step === 'over' && ringing.why) {
    const ask = ringing.why === 'notAllowed' && allowed.phone !== 'yes';
    return (
      <Card>
        <Text role="title" weight={700}>
          {t(statusKey({ channel: 'caregiverCall', status: 'failed', why: ringing.why }))}
        </Text>
        <Button
          icon={ask ? 'phone' : 'phone-refresh'}
          label={ask ? t('permissions.allowName', { name: t('permissions.phone') }) : t('ring.again')}
          onPress={ask ? () => void askFor('phone') : ringer.again}
        />
      </Card>
    );
  }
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

/** Every press is a sign of life, so it also holds back "Person not responding". */
function useRingButtons() {
  const { ringer, stillHere } = useApp();
  const alive = <A extends unknown[]>(press: (...a: A) => void) => (...a: A) => {
    stillHere();
    press(...a);
  };
  return { stop: alive(ringer.stop), now: alive(ringer.now), again: alive(ringer.again), answered: alive(ringer.answered) };
}

function Soon({ name, until }: { name: string; until: number }) {
  const { t } = useLocale();
  const ringer = useRingButtons();
  const seconds = useSecondsTo(until);
  return (
    <Card>
      <Text role="title" weight={700} accessibilityRole="header">
        {t('ring.soon', { name, seconds })}
      </Text>
      {/* Side by side, so that 112 below stays in view on a small phone. */}
      <View style={{ flexDirection: 'row', gap: space[12] }}>
        <Button grow size="emergency" variant="neutral" label={t('ring.stop')} onPress={ringer.stop} />
        <Button grow size="emergency" variant="neutral" label={t('ring.now')} onPress={ringer.now} />
      </View>
    </Card>
  );
}

function Ask({ until }: { until: number }) {
  const { t } = useLocale();
  const ringer = useRingButtons();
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
