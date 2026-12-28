import { size, space } from '@awaz/shared';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Props = {
  label: string;
  icon: IconName;
  /** `lamp` for what needs a look, `plain` for what is only good to know. */
  tone?: 'lamp' | 'plain';
  action?: { label: string; onPress: () => void };
};

export function Banner({ label, icon, tone = 'plain', action }: Props) {
  const { colors } = useTheme();
  const lit = tone === 'lamp';
  const ink = lit ? 'onLamp' : 'primary';
  return (
    <View
      style={{
        alignSelf: 'stretch',
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space[12],
        paddingVertical: space[8],
        paddingHorizontal: size.edge,
        minHeight: size.touchMin,
        backgroundColor: lit ? colors.lamp : colors.raised,
      }}
    >
      <View
        accessible
        accessibilityLabel={label}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space[12], flexGrow: 1, flexShrink: 1 }}
      >
        <Icon name={icon} tone={ink} />
        <Text role="body" weight={600} tone={ink}>
          {label}
        </Text>
      </View>
      {action && <Button variant="neutral" hug label={action.label} onPress={action.onPress} />}
    </View>
  );
}
