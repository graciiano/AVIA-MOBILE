import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useThemedStyles } from '../../theme';
import { makeStyles } from './Screen.styles';

/** Moldura de tela: área segura, fundo `surface` e margem padrão do mobile. */
export function Screen({
  children,
  centered = false,
  style,
}: {
  children: ReactNode;
  centered?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={[styles.content, centered && styles.centered, style]}>{children}</View>
    </SafeAreaView>
  );
}
