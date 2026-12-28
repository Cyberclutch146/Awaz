// What every screen of the emergency flow shares: the practice strip, times and channel names.
import { statusKey, type Channel, type ChannelAttempt } from '@awaz/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { firstName, useApp, useNumberName } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Banner, Group, StatusRow, type IconName, type Tone } from '../../ui';

/** Stays at the top of every screen and sheet while practising. */
export function PracticeStrip() {
  const { t } = useLocale();
  const { practice } = useApp();
  return practice ? <Banner icon="school-outline" tone="lamp" label={t('practice.banner')} /> : null;
}

/** "Are you there?" with the seconds left. It counts by itself, so nothing else is drawn again each second. */
export function StillThere() {
  const { until } = useApp();
  return until === null ? null : <Countdown key={until} until={until} />;
}

function Countdown({ until }: { until: number }) {
  const { t } = useLocale();
  const { stillHere, unsentYet } = useApp();
  const [left, setLeft] = useState(() => Math.ceil((until - Date.now()) / 1000));
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 1000);
    return () => clearInterval(id);
  }, [until]);
  return (
    <Banner
      icon="timer-outline"
      tone="lamp"
      label={t(unsentYet ? 'timer.sending' : 'active.timer', { seconds: left })}
      action={{ label: t(unsentYet ? 'timer.notYet' : 'active.here'), onPress: stillHere }}
    />
  );
}

export const FlowTop = ({ children }: { children?: ReactNode }) => (
  <>
    <PracticeStrip />
    {children}
  </>
);

/** 14:03, in the phone's own time zone. */
export const clock = (iso: string) => {
  const at = new Date(iso);
  return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
};

/** 28.12.2026: figures only, so it reads the same in every language. */
export const day = (iso: string) => {
  const at = new Date(iso);
  return [at.getDate(), at.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('.') + `.${at.getFullYear()}`;
};

const channelIcon: Record<Channel, IconName> = {
  sms112: 'message-text-outline',
  caregiverCall: 'phone-outline',
  caregiverSms: 'message-outline',
  incidentPage: 'web',
  call112: 'phone-in-talk-outline',
};

const statusLook: Record<ChannelAttempt['status'], { icon: IconName; tone: Tone }> = {
  queued: { icon: 'clock-outline', tone: 'secondary' },
  sending: { icon: 'arrow-up-circle-outline', tone: 'info' },
  delivered: { icon: 'check-circle', tone: 'ok' },
  retrying: { icon: 'refresh', tone: 'warn' },
  failed: { icon: 'alert-circle', tone: 'warn' },
};

const ORDER: Channel[] = ['sms112', 'caregiverCall', 'caregiverSms', 'incidentPage', 'call112'];

export function Channels({ list, onSendYourself, title }: { list: ChannelAttempt[]; onSendYourself?: () => void; title?: string }) {
  const { t } = useLocale();
  const { contacts, practice } = useApp();
  const number = useNumberName();
  return (
    <Group title={title}>
      {list
        // No one to call yet: say nothing about calling.
        .filter((c) => contacts.length > 0 || !c.channel.startsWith('caregiver'))
        .sort((a, b) => ORDER.indexOf(a.channel) - ORDER.indexOf(b.channel))
        .map((attempt) => {
          const { channel, status, retryInSeconds, name, pretend, arrived, rang } = attempt;
          // One tick for "it left", a full one for "it is there" and "they answered".
          const left = status === 'delivered' && !arrived && (channel === 'sms112' || channel === 'caregiverSms');
          return (
          <StatusRow
            key={channel}
            icon={channelIcon[channel]}
            name={t(`channel.${channel}`, { number, name: name ?? firstName(contacts) })}
            status={practice ? t('sending.practice') : t(statusKey(attempt), { seconds: retryInSeconds ?? 5 })}
            statusIcon={practice ? 'school-outline' : pretend ? 'test-tube' : left ? 'check' : rang ? 'phone-missed' : statusLook[status].icon}
            tone={practice || pretend ? 'secondary' : statusLook[status].tone}
            action={
              onSendYourself && (channel === 'sms112' || channel === 'caregiverSms') && (status === 'failed' || status === 'retrying')
                ? { label: t('sending.sendYourself'), onPress: onSendYourself }
                : undefined
            }
          />
          );
        })}
    </Group>
  );
}
