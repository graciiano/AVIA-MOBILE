import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { storeSummary, type StoreCard } from '@/domain/entities/Store';
import { AppText } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './StoreCardView.styles';

/** Card de loja da vitrine (Figma C1/C2): estado, nota, tempo, taxa e favorito. */
export function StoreCardView({
  store,
  onToggleFavorite,
  onOpen,
}: {
  store: StoreCard;
  onToggleFavorite: (store: StoreCard) => void;
  onOpen?: (store: StoreCard) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const summary = storeSummary(store);
  return (
    <Pressable
      style={[styles.card, !store.open && styles.closed]}
      accessibilityRole="button"
      onPress={() => onOpen?.(store)}
      accessibilityLabel={`${store.name}, ${store.open ? 'aberto' : 'fechado'}, ${summary}`}
    >
      <View style={styles.cover} />
      <View style={styles.heart}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            store.favorite ? `Tirar ${store.name} dos favoritos` : `Favoritar ${store.name}`
          }
          accessibilityState={{ selected: store.favorite }}
          hitSlop={6}
          onPress={() => onToggleFavorite(store)}
          style={styles.heartButton}
        >
          <Ionicons
            name={store.favorite ? 'heart' : 'heart-outline'}
            size={20}
            color={store.favorite ? theme.colors.primary : theme.colors.onSurface}
          />
        </Pressable>
      </View>
      <View style={styles.body}>
        <View style={styles.logo}>
          <Ionicons name="storefront-outline" size={22} color={theme.colors.onTangerineTint} />
        </View>
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <AppText variant="titleMd" numberOfLines={1} style={styles.title}>
              {store.name}
            </AppText>
            <View style={[styles.pill, store.open ? styles.pillOpen : styles.pillClosed]}>
              <AppText variant="labelMd" color={store.open ? 'onEmeraldTint' : 'onSurfaceVariant'}>
                {store.open ? 'ABERTO' : 'FECHADO'}
              </AppText>
            </View>
          </View>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            ★ {summary}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}
