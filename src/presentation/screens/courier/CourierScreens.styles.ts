import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    content: { gap: theme.spacing.lg, paddingBottom: theme.spacing.xl },
    section: { gap: theme.spacing.sm },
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
    docRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outlineVariant,
    },
    camera: { flex: 1, minHeight: 480, gap: theme.spacing.md },
    preview: { flex: 1, minHeight: 360, borderRadius: theme.radius.lg, overflow: 'hidden' },
    guideLayer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 220,
      alignItems: 'center',
      justifyContent: 'center',
    },
    guideFace: {
      width: 220,
      height: 280,
      borderRadius: 140,
      borderWidth: 3,
      borderColor: theme.colors.onPrimary,
    },
    guideCard: {
      width: '85%',
      aspectRatio: 1.45,
      borderRadius: theme.radius.md,
      borderWidth: 3,
      borderColor: theme.colors.onPrimary,
    },
    cameraActions: { gap: theme.spacing.sm },
    map: { height: 260, borderRadius: theme.radius.lg, overflow: 'hidden' },
    offer: {
      flex: 1,
      gap: theme.spacing.lg,
      padding: theme.spacing.lg,
      justifyContent: 'center',
      backgroundColor: theme.colors.surface,
    },
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.md },
    countdown: { alignSelf: 'center' },
  });
