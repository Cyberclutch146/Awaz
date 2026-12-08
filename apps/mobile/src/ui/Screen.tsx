import { holdPresses, size, space } from '@awaz/shared';
import { useEffect, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';

type Props = {
  children: ReactNode;
  /** Top app bar or banner, outside the scrolling body. */
  top?: ReactNode;
  /** Primary actions, pinned to the bottom. */
  footer?: ReactNode;
  scroll?: boolean;
};

export function Screen({ children, top, footer, scroll = true }: Props) {
  const { colors } = useTheme();
  useEffect(() => holdPresses(), []);
  const body = { flexGrow: 1, padding: size.edge, gap: space[12] };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {top}
        {scroll ? (
          <ScrollView contentContainerStyle={body} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={[body, { flex: 1 }]}>{children}</View>
        )}
        {footer && <View style={{ padding: size.edge, paddingTop: space[12], gap: space[12] }}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
