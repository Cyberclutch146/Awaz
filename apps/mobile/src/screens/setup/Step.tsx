// One step of the first setup, or the same form opened again from settings.
import { space } from '@awaz/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale } from '../../theme/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { Button, Screen, Text, TopBar } from '../../ui';

export const steps = ['/language', '/welcome', '/consent', '/profile', '/contacts', '/medical', '/permissions'] as const;
export type StepPath = (typeof steps)[number];

/** Opened from settings with ?edit=1: saving goes back there and no step is counted. */
export function useStep(path: StepPath) {
  const router = useRouter();
  const editing = useLocalSearchParams<{ edit?: string }>().edit === '1';
  const index = steps.indexOf(path);
  const next = () => {
    if (editing) router.back();
    else router.push(steps[index + 1] ?? '/enroll');
  };
  return { editing, index, next };
}

type Props = {
  path: StepPath;
  title: string;
  hint?: string;
  children: ReactNode;
  /** The primary action; "Next", or "Save" from settings, when it is left out. */
  action?: { label?: string; onPress?: () => void; disabled?: boolean };
  /** Under the primary action, as easy to press. */
  second?: ReactNode;
};

export function Step({ path, title, hint, children, action, second }: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const { editing, index, next } = useStep(path);
  return (
    <Screen
      top={
        <>
          <TopBar title={editing ? undefined : t('setup.step', { n: index + 1, total: steps.length })} />
          {!editing && (
            <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: space[4], paddingHorizontal: space[20] }}>
              {steps.map((s, i) => (
                <View key={s} style={{ flex: 1, height: space[8], borderRadius: space[4], backgroundColor: i <= index ? colors.action : colors.raised }} />
              ))}
            </View>
          )}
        </>
      }
      footer={
        <Button
          label={action?.label ?? t(editing ? 'action.save' : 'action.next')}
          disabled={action?.disabled}
          onPress={action?.onPress ?? next}
        />
      }
      second={second}
    >
      <Text role="headline" weight={700} accessibilityRole="header">
        {title}
      </Text>
      {hint && <Text tone="secondary">{hint}</Text>}
      {children}
    </Screen>
  );
}
