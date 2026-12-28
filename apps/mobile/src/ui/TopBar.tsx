import { radius, size, space } from '@awaz/shared';
import { useCanGoBack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, View } from 'react-native';
import { useLocale } from '../theme/LocaleProvider';
import { Icon } from './Icon';
import { Text } from './Text';
import { Touchable } from './Touchable';

/** `onBack` replaces both this button and the system Back, so the two never differ. */
export function TopBar({ title, onBack }: { title?: string; onBack?: () => void }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { t } = useLocale();

  useEffect(() => {
    if (!onBack) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);

  const back = onBack ?? (canGoBack ? router.back : undefined);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[12],
        minHeight: size.action,
        paddingVertical: space[8],
        paddingHorizontal: space[8],
      }}
    >
      {back && (
        <View>
          <Touchable label={t('action.back')} onPress={back} hug radius={radius.sheet} surface={{}}>
            <Icon name="arrow-left" />
          </Touchable>
        </View>
      )}
      <View style={{ flex: 1, paddingLeft: back ? 0 : space[12] }}>
        {title && (
          <Text role="title" weight={700} accessibilityRole="header">
            {title}
          </Text>
        )}
      </View>
    </View>
  );
}
