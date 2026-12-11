import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    content: { gap: theme.spacing.lg, paddingBottom: theme.spacing.xl },
    section: { gap: theme.spacing.sm },
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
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
    highlight: {
      gap: theme.spacing.xs,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.primaryContainer,
      alignItems: 'center',
    },
    code: { letterSpacing: 12 },
    map: { height: 220 },
    step: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 32 },
    bullet: {
      width: 12,
      height: 12,
      borderRadius: theme.radius.full,
      borderWidth: 2,
      borderColor: theme.colors.outline,
    },
    bulletDone: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primary },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
    banner: {
      gap: theme.spacing.xs,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.tangerineTint,
    },
    messages: { gap: theme.spacing.sm, paddingVertical: theme.spacing.md },
    bubble: {
      maxWidth: '80%',
      gap: theme.spacing.xs,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      alignSelf: 'flex-start',
      backgroundColor: theme.colors.surfaceContainerHigh,
    },
    mine: { alignSelf: 'flex-end', backgroundColor: theme.colors.primaryContainer },
    composer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.outlineVariant,
    },
  });
