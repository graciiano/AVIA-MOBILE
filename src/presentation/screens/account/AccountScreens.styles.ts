import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    content: { gap: theme.spacing.lg, paddingBottom: theme.spacing.xl },
    section: { gap: theme.spacing.sm },
    between: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
    grow: { flex: 1 },
    card: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.surfaceContainerLow,
    },
    notice: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surfaceContainerHigh,
    },
    danger: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.tangerineTint,
    },
  });
