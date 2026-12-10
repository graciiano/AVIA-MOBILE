import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme';

export const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    scroll: { flexGrow: 1, justifyContent: 'center', gap: theme.spacing.md },
    code: { ...theme.typography.monoLg, textAlign: 'center', letterSpacing: 8 },
    link: { textDecorationLine: 'underline' },
  });
