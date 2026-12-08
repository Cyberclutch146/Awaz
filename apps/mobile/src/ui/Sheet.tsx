import { color, holdPresses, pressesHeld, radius, space } from '@awaz/shared';
import { useEffect, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocale } from '../theme/LocaleProvider';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from './Text';

type Props = { visible: boolean; onClose: () => void; title: string; children: ReactNode };

/** Closes on system Back and on a tap outside. */
export function Sheet({ visible, onClose, title, children }: Props) {
  const { colors, scheme } = useTheme();
  const { t } = useLocale();
  const { bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  useEffect(() => {
    if (visible) holdPresses();
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('action.close')}
          onPress={() => {
            if (!pressesHeld()) onClose();
          }}
          // Dark ink in both themes.
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: `${color.light.text}99` }}
        />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: '85%',
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            borderColor: colors.hairline,
            borderTopWidth: 1,
            elevation: scheme === 'light' ? 8 : 0,
          }}
        >
          <ScrollView contentContainerStyle={{ padding: space[24], paddingBottom: space[24] + bottom, gap: space[12] }}>
            <Text role="title" weight={500} accessibilityRole="header">
              {title}
            </Text>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
