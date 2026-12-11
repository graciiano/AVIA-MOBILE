import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    list: { gap: theme.spacing.sm, paddingBottom: theme.spacing.lg },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.surfaceContainerLow,
    },
    rowSelected: { borderColor: theme.colors.primary, borderWidth: 2 },
    rowText: { flex: 1, gap: theme.spacing.xs },
    radio: {
      width: 22,
      height: 22,
      borderRadius: theme.radius.full,
      borderWidth: 2,
      borderColor: theme.colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioSelected: { borderColor: theme.colors.primary },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.primary,
    },
    footer: { gap: theme.spacing.sm, paddingTop: theme.spacing.md },
    empty: { textAlign: 'center' },
  });
