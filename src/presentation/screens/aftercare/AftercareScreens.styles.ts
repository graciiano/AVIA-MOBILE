import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    content: { gap: theme.spacing.lg, paddingBottom: theme.spacing.xl },
    list: { gap: theme.spacing.md, paddingBottom: theme.spacing.xl },
    section: { gap: theme.spacing.sm },
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
    between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    grow: { flex: 1 },
    card: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.surfaceContainerLow,
    },
    banner: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.tangerineTint,
    },
    stars: { flexDirection: 'row', gap: theme.spacing.xs },
    star: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    photos: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    photo: { width: 88, height: 88, borderRadius: theme.radius.md },
  });
