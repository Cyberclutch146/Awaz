import { loadAsync, useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppStateProvider } from '../src/state/AppState';
import { firstFonts, otherFonts } from '../src/theme/fonts';
import { LocaleProvider, startLocale } from '../src/theme/LocaleProvider';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync();

const fonts = firstFonts(startLocale());

function Screens() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}

export default function RootLayout() {
  const [loaded, error] = useFonts(fonts);
  // A font that fails to load must not leave an emergency app stuck on the splash screen.
  const ready = loaded || !!error;

  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync();
    loadAsync(otherFonts).catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LocaleProvider>
          <AppStateProvider>
            <Screens />
          </AppStateProvider>
        </LocaleProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
