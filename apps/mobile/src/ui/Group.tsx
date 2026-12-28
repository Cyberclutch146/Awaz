// Rows that belong together, joined into one block: readiness, channels, settings, history.
import { radius, size, space } from '@awaz/shared';
import { Children, type ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text, type Tone } from './Text';
import { useLargeText } from './Screen';
import { Touchable } from './Touchable';

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ gap: space[8] }}>
      {title && (
        <Text role="body" weight={700} tone="secondary" accessibilityRole="header">
          {title}
        </Text>
      )}
      <View style={{ borderRadius: radius.card, overflow: 'hidden', gap: 2 }}>{Children.toArray(children)}</View>
    </View>
  );
}

/** A plain row of a group. */
export function Row({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        minHeight: size.action,
        paddingVertical: space[12],
        paddingHorizontal: space[16],
        justifyContent: 'center',
        gap: space[8],
      }}
    >
      {children}
    </View>
  );
}

type RowButtonProps = {
  label: string;
  /** What is set now, or what the row is about. */
  detail?: string;
  detailTone?: Tone;
  detailIcon?: IconName;
  icon?: IconName;
  /** Colours the icon, and makes it large, for a row that says how things stand. */
  iconTone?: Tone;
  onPress: () => void;
  /** A switch instead of a way to another screen. */
  on?: boolean;
  onWord?: string;
  accessibilityLabel?: string;
};

/** A row that opens something, or turns something on. */
export function RowButton(props: RowButtonProps) {
  const { label, detail, detailTone = 'secondary', detailIcon, icon, iconTone, onPress, on, onWord } = props;
  const { colors } = useTheme();
  const isSwitch = on !== undefined;
  // With large text the words need the whole width, so the switch goes under them.
  const stacked = useLargeText();
  return (
    <Touchable
      label={props.accessibilityLabel ?? [label, detail].filter(Boolean).join(', ')}
      onPress={onPress}
      role={isSwitch ? 'switch' : undefined}
      checked={on}
      radius={0}
      surface={{
        backgroundColor: colors.surface,
        minHeight: size.action,
        paddingVertical: space[12],
        paddingHorizontal: space[16],
        flexDirection: stacked ? 'column' : 'row',
        gap: space[12],
      }}
    >
      {icon && !stacked && <Icon name={icon} tone={iconTone} size={iconTone ? 40 : 24} />}
      <View style={{ ...(stacked ? { alignSelf: 'stretch' } : { flex: 1 }), gap: space[4] }}>
        <Text weight={600}>{label}</Text>
        {detail && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[8] }}>
            {detailIcon && <Icon name={detailIcon} tone={detailTone} />}
            <Text role="body" tone={detailTone} weight={detailIcon ? 600 : 400}>
              {detail}
            </Text>
          </View>
        )}
      </View>
      {isSwitch ? <Switch on={on} word={onWord} wide={stacked} /> : !stacked && <Icon name="chevron-right" tone="secondary" />}
    </Touchable>
  );
}

/** Drawn, not pressed: the whole row is the target. The word is there because colour alone is not enough. */
function Switch({ on, word, wide }: { on: boolean; word?: string; wide?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={
        wide
          ? { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: space[12] }
          : { alignItems: 'center', gap: space[4], maxWidth: 104 }
      }
    >
      <View
        style={{
          width: 56,
          height: 32,
          borderRadius: space[16],
          borderWidth: 2,
          borderColor: on ? colors.action : colors.border,
          backgroundColor: on ? colors.action : colors.bg,
          alignItems: on ? 'flex-end' : 'flex-start',
          justifyContent: 'center',
          paddingHorizontal: 2,
        }}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: space[12],
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: on ? colors.lamp : colors.border,
          }}
        >
          {on && <Icon name="check" size={16} tone="onLamp" />}
        </View>
      </View>
      {word && (
        <Text role="caption" weight={600} tone="secondary" align="center">
          {word}
        </Text>
      )}
    </View>
  );
}
