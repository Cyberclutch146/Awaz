import { radius, space } from '@awaz/shared';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

/** Cards never nest. */
export function Card({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.card,
        padding: space[16],
        gap: space[12],
      }}
    >
      {children}
    </View>
  );
}
