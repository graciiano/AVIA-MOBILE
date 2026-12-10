import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    field: { gap: theme.spacing.xs },
    input: {
      ...theme.typography.bodyLg,
      minHeight: 48,
      borderWidth: 1,
      borderColor: theme.colors.outline,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing.md,
      color: theme.colors.onSurface,
      backgroundColor: theme.colors.surfaceContainerLow,
    },
    inputError: { borderColor: theme.colors.error },
  });
