import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    block: { borderRadius: theme.radius.sm, backgroundColor: theme.colors.surfaceContainerHigh },
    list: { gap: theme.spacing.md },
    card: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
  });
