import { HeaderShownContext } from 'expo-router/react-navigation';
import { BottomTabBarHeightContext } from 'expo-router/tabs';
import { useContext, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useThemedStyles } from '../../theme';
import { makeStyles } from './Screen.styles';

/**
 * Moldura de tela: fundo `surface`, margem padrão e só a área segura que ninguém cuidou.
 * O cabeçalho nativo já cuida do topo e a barra de abas já cuida do rodapé; somar o recuo de
 * novo deixava uma faixa vazia da cor do fundo acima do cabeçalho e das abas.
 */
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
  const headerShown = useContext(HeaderShownContext);
  // Dentro das abas existe a altura da barra; fora, o contexto é undefined (também nos testes).
  const inTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const edges: Edge[] = ['left', 'right'];
  if (!headerShown) edges.push('top');
  if (!inTabs) edges.push('bottom');
  return (
    <SafeAreaView style={styles.safeArea} edges={edges}>
      <View style={[styles.content, centered && styles.centered, style]}>{children}</View>
    </SafeAreaView>
  );
}
