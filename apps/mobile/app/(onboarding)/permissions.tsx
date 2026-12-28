import { space, type StringKey } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { permissionKeys, type PermissionKey } from '../../src/lib/permissions';
import { useApp } from '../../src/state/AppState';
import { Step } from '../../src/screens/setup/Step';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Group, Icon, Row, Text, type IconName } from '../../src/ui';

const items: { key: PermissionKey; name: StringKey; body: StringKey; icon: IconName }[] = [
  { key: 'mic', name: 'permissions.mic', body: 'permissions.micBody', icon: 'microphone-outline' },
  { key: 'location', name: 'home.location', body: 'permissions.locationBody', icon: 'map-marker-outline' },
  { key: 'sms', name: 'permissions.sms', body: 'permissions.smsBody', icon: 'message-text-outline' },
  { key: 'phone', name: 'permissions.phone', body: 'permissions.phoneBody', icon: 'phone-outline' },
];

export default function Permissions() {
  const router = useRouter();
  const { t } = useLocale();
  const { allowed, askFor, setOnboarded, consent } = useApp();
  const finish = () => {
    setOnboarded(true);
    // No recording without the yes given two screens ago.
    if (consent.voice) router.push('/enroll');
    else router.dismissTo('/');
  };
  return (
    <Step path="/permissions" title={t('permissions.title')} action={{ onPress: finish }}>
      <Group>
        {items.filter(({ key }) => permissionKeys.includes(key)).map(({ key, name, body, icon }) => (
          <Row key={key}>
            <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
              <Icon name={icon} />
              <View style={{ flex: 1, gap: space[4] }}>
                <Text weight={600}>{t(name)}</Text>
                <Text role="body" tone="secondary">
                  {t(body)}
                </Text>
              </View>
              {allowed[key] === 'yes' && <Icon name="check-circle" tone="ok" />}
            </View>
            {allowed[key] === 'yes' ? (
              <Text role="body" weight={600} tone="ok">
                {t('consent.allowed')}
              </Text>
            ) : (
              <Button
                variant="neutral"
                label={t(allowed[key] === 'blocked' ? 'permissions.openSettings' : 'permissions.allow')}
                accessibilityLabel={t('permissions.allowName', { name: t(name) })}
                onPress={() => askFor(key)}
              />
            )}
          </Row>
        ))}
      </Group>
    </Step>
  );
}
