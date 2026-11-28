import { useColorScheme } from 'nativewind';

/**
 * The same colours as src/global.css, as values. Screens use the named
 * classes (bg-background, text-foreground…). This file is only for the few
 * places that take a colour value and not a class: the tab bar, an icon's
 * colour, a spinner. Keep the two files in step.
 */
const light = {
  background: '#f5f4f0',
  card: '#fdfdfb',
  muted: '#eceae3',
  foreground: '#1a1916',
  mutedForeground: '#6f6a62',
  faint: '#736d65',
  primary: '#000000',
  primaryForeground: '#ffffff',
  border: '#e5e1d8',
  success: '#16a34a',
  warning: '#b45309',
  destructive: '#dc2626',
};

const dark: typeof light = {
  background: '#14130f',
  card: '#1c1b16',
  muted: '#26241e',
  foreground: '#f2f0ea',
  mutedForeground: '#a8a299',
  faint: '#8e887e',
  primary: '#f2f0ea',
  primaryForeground: '#14130f',
  border: '#2e2b25',
  success: '#4ade80',
  warning: '#fbbf24',
  destructive: '#f87171',
};

export type Colors = typeof light;

/** The colours for the theme that is showing now. */
export function useColors(): Colors {
  const { colorScheme } = useColorScheme();
  return colorScheme === 'dark' ? dark : light;
}
