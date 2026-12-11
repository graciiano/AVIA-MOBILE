import { StyleSheet } from 'react-native';

import type { Theme } from '../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    centered: { textAlign: 'center' },
    actions: { gap: theme.spacing.sm },
    link: { textDecorationLine: 'underline' },
  });
