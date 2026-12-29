// What on this phone already keeps a message or a call from leaving, said where the person is about to send it.
import { locales } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { REAL_112, REAL_CONTACTS } from '../../lib/config';
import { useReadiness, type Check } from '../../lib/phone';
import { useApp } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Group, Row, StatusRow, Text, type IconName } from '../../ui';

const icons: Partial<Record<Check['key'], IconName>> = { contacts: 'account-group', sim: 'sim-outline', sms: 'message-text-outline', phone: 'phone-outline' };

/** `sent`: the message is on its way, so it is tried again as soon as SMS is allowed. The calls have their own card. */
export function Obstacles({ sent = false }: { sent?: boolean }) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const { practice, isExample, allowed, tryAgain } = useApp();
  const { checks } = useReadiness((path) => router.push(path));
  const before = useRef(allowed.sms);
  useEffect(() => {
    if (sent && before.current !== 'yes' && allowed.sms === 'yes') tryAgain();
    before.current = allowed.sms;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed.sms]);

  if (practice || isExample || !(REAL_CONTACTS || REAL_112)) return null;
  const wrong = checks.filter((c) => c.ok === false && icons[c.key] && !(sent && c.key === 'phone'));
  if (!wrong.length) return null;
  return (
    <Group>
      {wrong.map(({ key, name, wrong: why, fix }) => (
        <StatusRow
          key={key}
          icon={icons[key]!}
          name={t(name)}
          status={t(why, { language: locales[locale].nativeName })}
          statusIcon="alert-circle"
          tone="warn"
          // Whoever is added after Send is not in the message any more.
          action={fix && !(sent && key === 'contacts') ? { label: t('ready.fix'), onPress: fix } : undefined}
        />
      ))}
      <RestrictedHint />
    </Group>
  );
}

/** Android keeps SMS from apps that were installed from a file, until the person lifts that by hand. */
export function RestrictedHint() {
  const { t } = useLocale();
  const { allowed } = useApp();
  if (allowed.sms !== 'blocked') return null;
  return (
    <Row>
      <Text role="body">{t('permissions.restricted')}</Text>
    </Row>
  );
}
