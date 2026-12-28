import { holdPresses, size, space } from '@awaz/shared';
import { useEffect, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';

type Props = {
  children: ReactNode;
  /** Top app bar or banner, outside the scrolling body. */
  top?: ReactNode;
  /** Primary actions, pinned to the bottom. */
  footer?: ReactNode;
  /** Under the footer. At large text sizes it moves to the end of the page, so the page keeps room to be read. */
  second?: ReactNode;
  scroll?: boolean;
};

/** From here on, three columns become two and side things move out of the way. */
export const useLargeText = () => useWindowDimensions().fontScale >= 1.5;

export function Screen({ children, top, footer, second, scroll = true }: Props) {
  const { colors } = useTheme();
  const largeText = useLargeText();
  useEffect(() => holdPresses(), []);
  const body = { flexGrow: 1, padding: size.edge, gap: space[12] };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {top}
        {scroll ? (
          <ScrollView contentContainerStyle={body} keyboardShouldPersistTaps="handled">
            {children}
            {largeText && second && <View style={{ gap: space[12], marginTop: space[16] }}>{second}</View>}
          </ScrollView>
        ) : (
          <View style={[body, { flex: 1 }]}>{children}</View>
        )}
        {footer && (
          <View style={{ padding: size.edge, paddingTop: space[12], gap: space[12] }}>
            {footer}
            {!largeText && second}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
