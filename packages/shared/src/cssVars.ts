import { color, type Theme } from './tokens';

export const cssVars = (theme: Theme): string =>
  Object.entries(color[theme])
    .map(([token, value]) => `--${token}: ${value};`)
    .join('\n');
