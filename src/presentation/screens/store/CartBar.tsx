import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';

import { selectCart, useAppSelector } from '@/application/store';
import { itemCount, subtotal } from '@/domain/entities/Cart';
import { formatMoney } from '@/domain/entities/Store';
import { AppText } from '@/presentation/components';
import { CART_SHEET } from '@/presentation/navigation/routes';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './CartBar.styles';

/**
 * Barra da sacola (Figma L1/MiniCart): fica no pé da tela, acima das abas, em Início, Busca e
 * Loja. Toque abre a folha da Sacola. Na loja, só aparece se a sacola for dela.
 */
export function CartBar({ storeId }: { storeId?: string }) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const cart = useAppSelector(selectCart);
  if (!cart || (storeId && cart.storeId !== storeId)) return null;
  const count = itemCount(cart);
  const items = `${count} ${count === 1 ? 'item' : 'itens'}`;
  const total = formatMoney(subtotal(cart));
  return (
    <View style={styles.wrap}>
      <Link href={CART_SHEET} asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver sacola: ${items} de ${cart.storeName}, ${total}`}
          style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
        >
          <View style={styles.badge}>
            <Ionicons name="bag-handle-outline" size={18} color={theme.colors.onPrimary} />
          </View>
          <View style={styles.text}>
            <AppText variant="labelLg" color="onPrimary" numberOfLines={1}>
              {items} · {cart.storeName}
            </AppText>
            <AppText variant="labelMd" color="onPrimary">
              Ver sacola
            </AppText>
          </View>
          <AppText variant="titleMd" color="onPrimary">
            {total}
          </AppText>
          <Ionicons name="chevron-forward" size={20} color={theme.colors.onPrimary} />
        </Pressable>
      </Link>
    </View>
  );
}
