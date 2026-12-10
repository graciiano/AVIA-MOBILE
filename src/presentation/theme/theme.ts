import { colors, radius, spacing, typography } from './tokens.generated';

export type ColorScheme = keyof typeof colors;
export type ThemePreference = 'system' | ColorScheme;
export type ColorToken = keyof (typeof colors)['light'];
export type TypographyToken = keyof typeof typography;

export type Theme = {
  scheme: ColorScheme;
  colors: Record<ColorToken, string>;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
};

export const buildTheme = (scheme: ColorScheme): Theme => ({
  scheme,
  colors: colors[scheme],
  spacing,
  radius,
  typography,
});
