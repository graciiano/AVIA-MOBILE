import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, View, type DimensionValue } from 'react-native';

import { useThemedStyles } from '../../theme';
import { makeStyles } from './Skeleton.styles';

/** Bloco cinza que pulsa enquanto o conteúdo carrega (Figma F6). Parado com "reduzir movimento". */
export function Skeleton({
  width = '100%',
  height = 16,
}: {
  width?: DimensionValue;
  height?: number;
}) {
  const styles = useThemedStyles(makeStyles);
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (reduce || !active) return;
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
          ]),
        );
        loop.start();
      })
      .catch(() => undefined);
    return () => {
      active = false;
      loop?.stop();
    };
  }, [opacity]);

  return <Animated.View style={[styles.block, { width, height, opacity }]} />;
}

/** Lista de cartões em esqueleto: o formato padrão das listas carregando. */
export function ListSkeleton({
  rows = 4,
  label = 'Carregando',
}: {
  rows?: number;
  label?: string;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View accessible accessibilityLabel={label} accessibilityRole="progressbar" style={styles.list}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.card}>
          <Skeleton width="60%" height={18} />
          <Skeleton width="90%" />
          <Skeleton width="40%" />
        </View>
      ))}
    </View>
  );
}
