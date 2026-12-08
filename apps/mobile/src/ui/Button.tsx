import { radius, size as sizes, space } from '@awaz/shared';
import { useWindowDimensions, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text, type Tone } from './Text';
import { Touchable } from './Touchable';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'sos' | 'action' | 'neutral' | 'quiet';
  size?: 'slab' | 'emergency' | 'standard';
  /** Second line under the label, for the SOS slab. */
  hint?: string;
  icon?: IconName;
  disabled?: boolean;
  /** Share a row equally with its siblings. */
  grow?: boolean;
  /** Only as wide as its label. Buttons are full width otherwise. */
  hug?: boolean;
};

export function Button({ label, onPress, variant = 'action', size = 'standard', icon, hint, disabled, grow, hug }: Props) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const slab = size === 'slab';
  const emergency = size === 'emergency';
  const primary = variant === 'sos' || variant === 'action';
  const tone: Tone = disabled ? 'muted' : variant === 'sos' ? 'onSos' : variant === 'action' ? 'onAction' : 'primary';

  // Disabled is a flat step with a muted label, not a fade: fading made the label unreadable in dark.
  const fill = disabled
    ? { backgroundColor: variant === 'quiet' ? undefined : colors.raised }
    : {
        sos: { backgroundColor: colors.sos },
        action: { backgroundColor: colors.action },
        neutral: { backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.hairline },
        quiet: {},
      }[variant];

  return (
    <Touchable
      label={hint ? `${label}, ${hint}` : label}
      onPress={onPress}
      disabled={disabled}
      grow={grow}
      hug={hug}
      radius={slab ? radius.card : radius.control}
      surface={{
        ...fill,
        // The slab takes the lower 45% of the screen.
        minHeight: slab ? Math.max(sizes.actionEmergency, height * 0.45) : emergency ? sizes.actionEmergency : sizes.action,
        paddingVertical: space[12],
        paddingHorizontal: space[20],
      }}
      pressedSurface={variant === 'sos' ? { backgroundColor: colors.sosPressed } : undefined}
      ripple={variant === 'sos' ? colors.sosPressed : variant === 'action' ? `${colors.onAction}33` : colors.hairline}
    >
      {slab ? (
        <View style={{ alignItems: 'center', gap: space[8] }}>
          <Text role="display" weight={600} tone={tone}>
            {label}
          </Text>
          <Text role="title" weight={500} tone={tone} align="center">
            {hint}
          </Text>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[8] }}>
          {icon && <Icon name={icon} tone={tone} />}
          <Text role={emergency ? 'title' : 'bodyLarge'} weight={primary ? 600 : 500} tone={tone} align="center">
            {label}
          </Text>
        </View>
      )}
    </Touchable>
  );
}
