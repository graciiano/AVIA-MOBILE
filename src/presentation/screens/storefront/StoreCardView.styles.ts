import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.surfaceContainerLow,
      overflow: 'hidden',
    },
    closed: { opacity: 0.6 },
    cover: { height: 96, backgroundColor: theme.colors.surfaceContainerHigh },
    body: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
    logo: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.tangerineTint,
    },
    text: { flex: 1, gap: theme.spacing.xs },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    title: { flex: 1 },
    pill: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.radius.full,
    },
    pillOpen: { backgroundColor: theme.colors.emeraldTint },
    pillClosed: { backgroundColor: theme.colors.surfaceContainerHigh },
    heart: { position: 'absolute', top: theme.spacing.sm, right: theme.spacing.sm },
    heartButton: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceContainerLow,
    },
  });
