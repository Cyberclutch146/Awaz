import { edge, radius, size, space } from '@awaz/shared';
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
  accessibilityLabel?: string;
};

export function Chip({ label, onPress, selected, icon, iconTone, accessibilityLabel = label }: Props) {
  const { colors } = useTheme();
  // A plain chip is something Awaz heard: window yellow. A chip to press is a key until it is selected.
  const lit = selected || !onPress;
  const shown = icon ?? (selected ? 'check' : undefined);
  const surface = {
    flexDirection: 'row' as const,
    gap: space[8],
    paddingHorizontal: space[16],
    paddingVertical: space[8],
    backgroundColor: lit ? colors.lamp : colors.surface,
    borderWidth: 2,
    borderColor: selected ? colors.text : lit ? colors.lamp : colors.border,
  };
  const content = (
    <>
      {shown && <Icon name={shown} tone={lit ? 'onLamp' : iconTone} />}
      <Text role="body" weight={600} tone={lit ? 'onLamp' : 'primary'}>
        {label}
      </Text>
    </>
  );

  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={accessibilityLabel}
        style={[surface, { alignSelf: 'flex-start', alignItems: 'center', minHeight: size.touchMin, borderRadius: radius.control }]}
      >
        {content}
      </View>
    );
  }
  return (
    <Touchable
      label={accessibilityLabel}
      onPress={onPress}
      selected={!!selected}
      hug
      radius={radius.control}
      edge={{ depth: edge.key, color: selected ? colors.text : colors.border }}
      surface={surface}
    >
      {content}
    </Touchable>
  );
}
