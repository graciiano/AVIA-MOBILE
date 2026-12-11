import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    list: { paddingBottom: theme.spacing.lg },
    separator: { height: theme.spacing.md },
    header: { gap: theme.spacing.md, paddingBottom: theme.spacing.md },
    addressButton: { gap: 2 },
    addressRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      minHeight: 48,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.surfaceContainer,
    },
    searchInput: { flex: 1, ...theme.typography.bodyLg, color: theme.colors.onSurface },
    chips: { gap: theme.spacing.sm },
    empty: { alignItems: 'center', gap: theme.spacing.md, paddingTop: theme.spacing.xl },
    badge: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.tangerineTint,
    },
    centered: { textAlign: 'center' },
    notice: {
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surfaceContainerHigh,
    },
  });
