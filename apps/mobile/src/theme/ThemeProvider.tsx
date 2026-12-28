import { color, type Theme } from '@awaz/shared';
import { StatusBar } from 'expo-status-bar';
import { createContext, use, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

type ThemeValue = {
  scheme: Theme;
  colors: (typeof color)[Theme];
  /** Dev only: null follows the system. */
  setOverride: (scheme: Theme | null) => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [override, setOverride] = useState<Theme | null>(null);
  const scheme: Theme = override ?? (system === 'dark' ? 'dark' : 'light');

  return (
    <ThemeContext value={{ scheme, colors: color[scheme], setOverride }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeContext>
  );
}

/** Night colours whatever the theme: the listening and recording screens, where the hill is the microphone. */
export function Night({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <ThemeContext value={{ ...theme, scheme: 'dark', colors: color.dark }}>
      <StatusBar style="light" />
      {children}
    </ThemeContext>
  );
}

export function useTheme() {
  const theme = use(ThemeContext);
  if (!theme) throw new Error('useTheme needs ThemeProvider');
  return theme;
}
