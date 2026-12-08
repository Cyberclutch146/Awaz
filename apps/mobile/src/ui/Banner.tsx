import { size, space } from '@awaz/shared';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text, type Tone } from './Text';

export function Banner({ label, icon, tone = 'primary' }: { label: string; icon: IconName; tone?: Tone }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={{
        alignSelf: 'stretch',
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[12],
        paddingVertical: space[12],
        paddingHorizontal: size.edge,
        backgroundColor: colors.raised,
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
      }}
    >
      <Icon name={icon} tone={tone} />
      <Text role="body" weight={500} tone={tone}>
        {label}
      </Text>
    </View>
  );
}
