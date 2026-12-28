import { space } from '@awaz/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Intro } from '../../src/screens/setup/Intro';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Icon, Text } from '../../src/ui';

export default function EnrollIntro() {
  const router = useRouter();
  const { t } = useLocale();
  return (
    <Intro
      title={t('enroll.title')}
      body={t('enroll.body')}
      footer={
        <>
          <Button icon="microphone" label={t('enroll.start')} onPress={() => router.push('/enroll/phrases')} />
          <Button variant="neutral" label={t('enroll.later')} onPress={() => router.dismissTo('/')} />
        </>
      }
    >
      <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
        <Icon name="clock-outline" />
        <Text role="body" tone="secondary">
          {t('enroll.time')}
        </Text>
      </View>
    </Intro>
  );
}
