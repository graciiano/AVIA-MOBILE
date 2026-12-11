import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    scroll: { gap: theme.spacing.md, paddingBottom: theme.spacing.lg },
    result: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.outlineVariant,
    },
    resultText: { flex: 1 },
    mapBox: { height: 220 },
    pin: {
      position: 'absolute',
      top: '50%',
      left: '50%',
      marginLeft: -18,
      marginTop: -36,
    },
    hint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surfaceContainer,
    },
    hintText: { flex: 1 },
    row: { flexDirection: 'row', gap: theme.spacing.sm },
    grow: { flex: 1 },
    number: { width: 110 },
    chips: { flexDirection: 'row', gap: theme.spacing.sm, flexWrap: 'wrap' },
    chip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.surfaceContainer,
    },
    chipSelected: { backgroundColor: theme.colors.primary },
    notServed: { alignItems: 'center', gap: theme.spacing.md, paddingTop: theme.spacing.xl },
    badge: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.tangerineTint,
    },
    centered: { textAlign: 'center' },
    full: { alignSelf: 'stretch' },
  });
