import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

/** Raio médio para o que contém (tokens: radius-lg). */
export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surfaceContainerLow,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
  });
