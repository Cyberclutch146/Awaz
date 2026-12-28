import { edge, hasPicture, radius, size as sizes, space, type PhraseId } from '@awaz/shared';
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Pictogram } from './Pictogram';
import { useLargeText } from './Screen';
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
  /** One of Awaz's own pictures, in place of an icon. */
  picture?: PhraseId;
  disabled?: boolean;
  /** Share a row equally with its siblings. */
  grow?: boolean;
  /** Only as wide as its label. Buttons are full width otherwise. */
  hug?: boolean;
  /** Drawn behind the label of the slab. */
  backdrop?: ReactNode;
  /** When the words on the button are not enough on their own. */
  accessibilityLabel?: string;
};

export function Button(props: Props) {
  const { label, onPress, variant = 'action', size = 'standard', icon, picture, hint, disabled, grow, hug, backdrop } = props;
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  // In half a row, large words need all the room there is.
  const tight = useLargeText() && grow;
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
        neutral: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
        quiet: {},
      }[variant];
  const edgeColor = { sos: colors.sosEdge, action: colors.actionEdge, neutral: colors.border, quiet: undefined }[variant];

  return (
    <Touchable
      label={props.accessibilityLabel ?? (hint ? `${label}, ${hint}` : label)}
      onPress={onPress}
      disabled={disabled}
      grow={grow && slab ? 'down' : grow}
      hug={hug}
      radius={slab ? radius.sheet : radius.control}
      edge={edgeColor ? { depth: slab ? edge.slab : edge.key, color: edgeColor } : undefined}
      surface={{
        ...fill,
        // The slab takes the lower part of the screen, wherever the thumb is.
        minHeight: slab ? Math.max(sizes.actionEmergency, height * (height < 720 ? 0.32 : 0.4)) : emergency ? sizes.actionEmergency : sizes.action,
        paddingVertical: space[12],
        paddingHorizontal: hug ? space[16] : tight ? space[8] : space[12],
      }}
      pressedSurface={variant === 'sos' ? { backgroundColor: colors.sosPressed } : undefined}
      ripple={variant === 'sos' ? colors.sosPressed : variant === 'action' ? `${colors.onAction}33` : colors.hairline}
    >
      {slab ? (
        <>
          {backdrop}
          <View style={{ alignItems: 'center', gap: space[4] }}>
            <Text role="sos" weight={700} tone={tone}>
              {label}
            </Text>
            <Text role="title" weight={600} tone={tone} align="center">
              {hint}
            </Text>
          </View>
        </>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: picture ? space[16] : space[8] }}>
          {picture && hasPicture(picture) ? <Pictogram name={picture} size={56} /> : icon && !tight && <Icon name={icon} tone={tone} />}
          <Text role={emergency ? 'title' : 'bodyLarge'} weight={primary || emergency ? 700 : 600} tone={tone} align="center">
            {label}
          </Text>
        </View>
      )}
    </Touchable>
  );
}
