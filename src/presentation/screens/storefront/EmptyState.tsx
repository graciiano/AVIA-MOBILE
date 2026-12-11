import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './StoreScreens.styles';

export function EmptyState({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <View style={styles.badge}>
        <Ionicons name="bag-handle-outline" size={28} color={theme.colors.onTangerineTint} />
      </View>
      <AppText accessibilityRole="header" variant="titleLg" style={styles.centered}>
        {title}
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant" style={styles.centered}>
        {text}
      </AppText>
      {children}
    </View>
  );
}
