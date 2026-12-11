import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    content: { gap: theme.spacing.lg, paddingBottom: theme.spacing.xl },
    section: { gap: theme.spacing.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.md },
    grow: { flex: 1 },
    card: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.surfaceContainerLow,
    },
    urgent: { borderColor: theme.colors.primary, borderWidth: 2 },
    alert: {
      gap: theme.spacing.xs,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.primaryContainer,
    },
    sheet: { flex: 1, padding: theme.spacing.lg, backgroundColor: theme.colors.surface },
    option: { paddingLeft: theme.spacing.md },
  });
