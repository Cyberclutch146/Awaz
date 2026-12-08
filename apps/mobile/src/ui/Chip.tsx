import { radius, space } from '@awaz/shared';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text, type Tone } from './Text';
import { Touchable } from './Touchable';

type Props = {
  label: string;
  onPress: () => void;
  selected?: boolean;
  icon?: IconName;
  iconTone?: Tone;
};

export function Chip({ label, onPress, selected, icon, iconTone }: Props) {
  const { colors } = useTheme();
  return (
    <Touchable
      label={label}
      onPress={onPress}
      selected={selected}
      hug
      radius={radius.control}
      surface={{
        flexDirection: 'row',
        gap: space[8],
        paddingHorizontal: space[16],
        paddingVertical: space[8],
        backgroundColor: colors.raised,
        borderWidth: 2,
        borderColor: selected ? colors.text : colors.hairline,
      }}
    >
      {icon && <Icon name={icon} tone={iconTone} />}
      <Text role="body" weight={500}>
        {label}
      </Text>
    </Touchable>
  );
}
