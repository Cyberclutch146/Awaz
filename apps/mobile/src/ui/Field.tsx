import { locales, radius, size, space, type as scale } from '@awaz/shared';
import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { families } from '../theme/fonts';
import { useLocale } from '../theme/LocaleProvider';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { Text } from './Text';

type Props = Omit<TextInputProps, 'style' | 'onFocus' | 'onBlur'> & {
  label: string;
  helper?: string;
  error?: string;
};

export function Field({ label, helper, error, ...input }: Props) {
  const { colors } = useTheme();
  const { locale } = useLocale();
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: space[8] }}>
      <Text role="body" weight={500}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error ?? helper}
        maxFontSizeMultiplier={2}
        cursorColor={colors.info}
        selectionColor={`${colors.info}55`}
        {...input}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          minHeight: size.action,
          paddingHorizontal: space[16],
          borderRadius: radius.control,
          backgroundColor: colors.raised,
          color: colors.text,
          fontFamily: families[locales[locale].fontKey][400],
          fontSize: scale.bodyLarge.size,
          // A hairline is too faint to be an input's only outline.
          borderWidth: 2,
          borderColor: error ? colors.warn : focused ? colors.info : colors.textMuted,
        }}
      />
      {error ? (
        <View style={{ flexDirection: 'row', gap: space[8] }}>
          <Icon name="alert-circle-outline" tone="warn" />
          <Text role="body" tone="warn">
            {error}
          </Text>
        </View>
      ) : (
        helper && (
          <Text role="caption" tone="secondary">
            {helper}
          </Text>
        )
      )}
    </View>
  );
}
