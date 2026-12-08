import { size, space } from '@awaz/shared';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text, type Tone } from './Text';

type Props = { label: string; icon: IconName; tone?: Tone; action?: { label: string; onPress: () => void } };

export function Banner({ label, icon, tone = 'primary', action }: Props) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignSelf: 'stretch',
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space[12],
        // The action is already 64 high, so it needs little padding of its own.
        paddingVertical: action ? space[4] : space[12],
        paddingHorizontal: size.edge,
        backgroundColor: colors.raised,
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
      }}
    >
      <View
        accessible
        accessibilityLabel={label}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space[12], flexGrow: 1, flexShrink: 1 }}
      >
        <Icon name={icon} tone={tone} />
        <Text role="body" weight={500} tone={tone}>
          {label}
        </Text>
      </View>
      {action && <Button variant="quiet" hug label={action.label} onPress={action.onPress} />}
    </View>
  );
}
