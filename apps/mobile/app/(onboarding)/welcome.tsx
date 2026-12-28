import { space } from '@awaz/shared';
import { View } from 'react-native';
import { Step, useStep } from '../../src/screens/setup/Step';
import { useLocale } from '../../src/theme/LocaleProvider';
import { HillStill, Icon, Text } from '../../src/ui';

export default function Welcome() {
  const { t } = useLocale();
  const { next } = useStep('/welcome');
  return (
    <Step path="/welcome" title={t('welcome.title')} action={{ label: t('setup.start'), onPress: next }}>
      <HillStill short />
      <Text>{t('welcome.does')}</Text>
      <Text weight={600}>{t('welcome.doesNot')}</Text>
      <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
        <Icon name="account-multiple" />
        <Text role="body" tone="secondary">
          {t('welcome.helper')}
        </Text>
      </View>
    </Step>
  );
}
