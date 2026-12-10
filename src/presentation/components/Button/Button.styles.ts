import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

/** Pílula para o que se toca (tokens: radius-full). Altura mínima de 48 (toque confortável). */
export const makeStyles = (theme: Theme) => {
  const { colors } = theme;
  return {
    variants: {
      primary: { background: colors.primary, label: colors.onPrimary, border: colors.primary },
      secondary: {
        background: colors.secondaryContainer,
        label: colors.onSecondaryContainer,
        border: colors.secondaryContainer,
      },
      ghost: { background: 'transparent', label: colors.onSurface, border: colors.outline },
    } satisfies Record<ButtonVariant, { background: string; label: string; border: string }>,
    styles: StyleSheet.create({
      base: {
        minHeight: 48,
        borderRadius: theme.radius.full,
        borderWidth: 1,
        paddingHorizontal: theme.spacing.lg,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: theme.spacing.sm,
      },
      pressed: { opacity: 0.85 },
      disabled: { opacity: 0.5 },
    }),
  };
};
