import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    map: { flex: 1, minHeight: 200, borderRadius: theme.radius.lg, overflow: 'hidden' },
    fallback: {
      flex: 1,
      minHeight: 200,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surfaceContainerLow,
      gap: theme.spacing.xs,
    },
    marker: {
      width: 20,
      height: 20,
      borderRadius: theme.radius.full,
      borderWidth: 3,
      borderColor: theme.colors.surface,
      backgroundColor: theme.colors.primary,
    },
    markerSecondary: { backgroundColor: theme.colors.secondary },
  });
