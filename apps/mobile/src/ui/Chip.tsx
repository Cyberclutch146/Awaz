import { radius, size, space } from '@awaz/shared';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text, type Tone } from './Text';
import { Touchable } from './Touchable';

type Props = {
  label: string;
  /** Without it the chip is a plain label, not a button. */
  onPress?: () => void;
  selected?: boolean;
  icon?: IconName;
  iconTone?: Tone;
};

export function Chip({ label, onPress, selected, icon, iconTone }: Props) {
  const { colors } = useTheme();
  const surface = {
    flexDirection: 'row' as const,
    gap: space[8],
    paddingHorizontal: space[16],
    paddingVertical: space[8],
    backgroundColor: colors.raised,
    borderWidth: 2,
    borderColor: selected ? colors.text : colors.hairline,
  };
  const content = (
    <>
      {icon && <Icon name={icon} tone={iconTone} />}
      <Text role="body" weight={500}>
        {label}
      </Text>
    </>
  );

  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={label}
        style={[surface, { alignSelf: 'flex-start', alignItems: 'center', minHeight: size.touchMin, borderRadius: radius.control }]}
      >
        {content}
      </View>
    );
  }
  return (
    <Touchable label={label} onPress={onPress} selected={selected} hug radius={radius.control} surface={surface}>
      {content}
    </Touchable>
  );
}
