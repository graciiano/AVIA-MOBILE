import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { loadHistory } from '@/application/aftercare/aftercareSlice';
import {
  selectAftercare,
  selectConnectivity,
  useAppDispatch,
  useAppSelector,
} from '@/application/store';
import { shortDate, STATUS_LABELS } from '@/domain/entities/Aftercare';
import { formatMoney } from '@/domain/entities/Store';
import { isActive } from '@/domain/entities/Tracking';
import { AppText, Button, ListSkeleton, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './AftercareScreens.styles';
import { ReorderPanel, useReorder } from './ReorderPanel';

/**
 * Meus pedidos (Figma F3, RN 5): lista paginada com status. Tocar abre o pedido (acompanhamento
 * se ainda está andando); pedido terminado tem "Pedir de novo".
 */
export function OrdersScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const { history } = useAppSelector(selectAftercare);
  const reorderState = useReorder();
  const { reconnects } = useAppSelector(selectConnectivity);

  useEffect(() => {
    dispatch(loadHistory({ reset: true }));
  }, [dispatch, reconnects]);

  if (history.status === 'error' && history.items.length === 0) {
    return (
      <Screen centered>
        <AppText variant="bodyLg">
          {history.error?.message ?? 'Não deu para ver seus pedidos.'}
        </AppText>
        <Button title="Tentar de novo" onPress={() => dispatch(loadHistory({ reset: true }))} />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        showsVerticalScrollIndicator={false}
        data={history.items}
        keyExtractor={(order) => order.id}
        contentContainerStyle={styles.list}
        onEndReached={() => dispatch(loadHistory())}
        onEndReachedThreshold={0.4}
        refreshing={false}
        onRefresh={() => dispatch(loadHistory({ reset: true }))}
        ListHeaderComponent={
          <View style={styles.section}>
            <AppText accessibilityRole="header" variant="headlineLg">
              Pedidos
            </AppText>
            <ReorderPanel state={reorderState} />
          </View>
        }
        ListEmptyComponent={
          history.status === 'ready' ? (
            <AppText variant="bodyLg" color="onSurfaceVariant">
              Você ainda não fez pedidos. Quando fizer, eles aparecem aqui.
            </AppText>
          ) : (
            <ListSkeleton label="Carregando pedidos" />
          )
        }
        renderItem={({ item: order }) => (
          <View style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${order.storeName ?? 'Loja'}, ${STATUS_LABELS[order.status]}, ${formatMoney(order.total)}`}
              onPress={() => router.push({ pathname: '/pedido/[id]', params: { id: order.id } })}
              style={styles.section}
            >
              <View style={styles.between}>
                <AppText variant="titleMd" style={styles.grow}>
                  {order.storeName ?? 'Loja'}
                </AppText>
                <AppText variant="titleMd">{formatMoney(order.total)}</AppText>
              </View>
              <AppText variant="bodyMd" color={isActive(order) ? 'primary' : 'onSurfaceVariant'}>
                {STATUS_LABELS[order.status]} · {shortDate(order.placedAt ?? order.createdAt)}
              </AppText>
              <AppText variant="bodyMd" color="onSurfaceVariant" numberOfLines={1}>
                {order.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
              </AppText>
            </Pressable>
            {!isActive(order) ? (
              <Button
                title="Pedir de novo"
                variant="secondary"
                loading={reorderState.busy === order.id}
                disabled={!!reorderState.busy}
                onPress={() => reorderState.run(order)}
              />
            ) : null}
          </View>
        )}
        ListFooterComponent={
          history.status === 'loading' && history.items.length > 0 ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : undefined
        }
      />
    </Screen>
  );
}
