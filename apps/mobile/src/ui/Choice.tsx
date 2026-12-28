// A short list where one, or several, can be chosen. One tap each; nothing to drag.
import { edge, radius, size, space } from '@awaz/shared';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { Text } from './Text';
import { Touchable } from './Touchable';

type Props<T extends string> = {
  label?: string;
  options: { value: T; label: string }[];
  value: T | T[] | null;
  onChange: (value: T) => void;
};

export function Choice<T extends string>({ label, options, value, onChange }: Props<T>) {
  const { colors } = useTheme();
  const many = Array.isArray(value);
  return (
    <View style={{ gap: space[8] }}>
      {label && (
        <Text role="body" weight={700} accessibilityRole="header">
          {label}
        </Text>
      )}
      <View accessibilityRole={many ? undefined : 'radiogroup'} style={{ gap: space[12] }}>
        {options.map((o) => {
          const on = many ? value.includes(o.value) : value === o.value;
          return (
            <Touchable
              key={o.value}
              label={label ? `${label}, ${o.label}` : o.label}
              role={many ? 'checkbox' : 'radio'}
              checked={on}
              onPress={() => onChange(o.value)}
              radius={radius.control}
              edge={{ depth: edge.key, color: on ? colors.text : colors.border }}
              surface={{
                minHeight: size.touchMin + space[8],
                paddingHorizontal: space[16],
                paddingVertical: space[8],
                flexDirection: 'row',
                justifyContent: 'flex-start',
                gap: space[12],
                backgroundColor: on ? colors.lamp : colors.surface,
                borderWidth: 2,
                borderColor: on ? colors.text : colors.border,
              }}
            >
              <Icon
                name={many ? (on ? 'checkbox-marked' : 'checkbox-blank-outline') : on ? 'radiobox-marked' : 'radiobox-blank'}
                tone={on ? 'onLamp' : 'primary'}
              />
              <Text weight={600} tone={on ? 'onLamp' : 'primary'}>
                {o.label}
              </Text>
            </Touchable>
          );
        })}
      </View>
    </View>
  );
}
