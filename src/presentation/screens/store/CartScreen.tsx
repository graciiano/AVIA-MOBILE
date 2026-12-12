import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';

import { changeQuantity, clearCart, refreshCart } from '@/application/cart/cartSlice';
import { selectCart, useAppDispatch, useAppSelector } from '@/application/store';
import { missingForMinimum, subtotal } from '@/domain/entities/Cart';
import { formatMoney } from '@/domain/entities/Store';
import { AppText, Button, Screen, Stepper } from '@/presentation/components';
import { useCloseSheet } from '@/presentation/navigation/CartSheetStack';
import { storeHref } from '@/presentation/navigation/routes';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { EmptyState } from '../storefront/EmptyState';
import { makeStyles } from './StoreScreens.styles';

/** Sacola (Figma D1/D2): itens de uma loja, quantidade, subtotal e o caminho do checkout. */
export function CartScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const cart = useAppSelector(selectCart);
  // "Pedir de novo" chega com o aviso do que ficou de fora ou mudou de preço.
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const closeSheet = useCloseSheet();

  useEffect(() => {
    dispatch(refreshCart());
  }, [dispatch]);

  if (!cart) {
    return (
      <Screen>
        <EmptyState
          title="Sua sacola está vazia"
          text="Escolha uma loja e adicione o que quiser pedir."
        >
          <Button title="Ver lojas" variant="ghost" onPress={closeSheet} />
        </EmptyState>
      </Screen>
    );
  }

  const hasUnavailable = cart.items.some((item) => item.unavailable);
  const confirmClear = () =>
    Alert.alert('Esvaziar a sacola?', `Os itens de ${cart.storeName} saem da sacola.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Esvaziar', style: 'destructive', onPress: () => dispatch(clearCart()) },
    ]);
  const missing = missingForMinimum(cart);
  // Fecha a folha e abre a loja na aba Início (se a pessoa veio dela, é a mesma tela de antes).
  const addMore = () => {
    closeSheet();
    router.navigate(storeHref('inicio', cart.storeId));
  };
  return (
    <Screen style={styles.flex}>
      <FlatList
        showsVerticalScrollIndicator={false}
        data={cart.items}
        keyExtractor={(item) => item.key}
        ListHeaderComponent={
          <View>
            {notice ? (
              <View style={styles.banner} accessibilityLiveRegion="polite">
                <AppText variant="bodyMd">{notice}</AppText>
              </View>
            ) : null}
            <View style={styles.storeRow}>
              <View style={styles.logo}>
                <Ionicons
                  name="storefront-outline"
                  size={20}
                  color={theme.colors.onTangerineTint}
                />
              </View>
              <View style={styles.grow}>
                <AppText variant="titleMd">{cart.storeName}</AppText>
                <Pressable accessibilityRole="link" onPress={addMore} hitSlop={8}>
                  <AppText variant="labelMd" color="onTangerineTint">
                    Adicionar mais itens
                  </AppText>
                </Pressable>
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.cartRow, item.unavailable && styles.productOff]}>
            <Stepper
              small
              label={item.name}
              value={item.quantity}
              onChange={(quantity) => dispatch(changeQuantity({ key: item.key, quantity }))}
            />
            <View style={styles.grow}>
              <AppText variant="titleMd">{item.name}</AppText>
              {item.summary ? (
                <AppText variant="bodyMd" color="onSurfaceVariant">
                  {item.summary}
                </AppText>
              ) : null}
              {item.unavailable && (
                <AppText variant="bodyMd" color="error">
                  Esgotado: tire da sacola para continuar.
                </AppText>
              )}
            </View>
            <AppText variant="labelLg">{formatMoney(item.unitPrice * item.quantity)}</AppText>
          </View>
        )}
        ListFooterComponent={
          <View style={styles.totals}>
            <View style={styles.totalRow}>
              <AppText variant="bodyLg">Subtotal</AppText>
              <AppText variant="labelLg">{formatMoney(subtotal(cart))}</AppText>
            </View>
            {missing > 0 ? (
              <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
                Pedido mínimo de {formatMoney(cart.minOrderValue ?? 0)}: faltam{' '}
                {formatMoney(missing)}.
              </AppText>
            ) : (
              <AppText variant="bodyMd" color="onSurfaceVariant">
                Entrega, cupom e gorjeta entram no próximo passo.
              </AppText>
            )}
            <Button title="Esvaziar sacola" variant="ghost" onPress={confirmClear} />
          </View>
        }
      />
      <View style={styles.footer}>
        <Button
          style={styles.grow}
          title={`Continuar · ${formatMoney(subtotal(cart))}`}
          disabled={hasUnavailable || missing > 0}
          onPress={() => router.push('/sacola/pagamento')}
        />
      </View>
    </Screen>
  );
}
