// The sign: an enamel plate that carries the message, the same from confirming to the end of the incident.
import { radius, space } from '@awaz/shared';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export function Sign({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.sign, borderRadius: radius.card, padding: space[4] }}>
      <View
        style={{
          borderWidth: 2,
          borderColor: `${colors.onSign}59`,
          borderRadius: radius.control,
          padding: space[16],
          gap: space[12],
        }}
      >
        {children}
      </View>
    </View>
  );
}
