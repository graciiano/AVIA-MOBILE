import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: theme.colors.surface },
    content: { flex: 1, padding: theme.spacing.md, gap: theme.spacing.md },
    centered: { justifyContent: 'center' },
  });
