import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    actions: { flexDirection: 'row', gap: theme.spacing.sm, flexWrap: 'wrap' },
  });
