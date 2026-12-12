import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Switch, View } from 'react-native';

import { loadStock, setAvailability } from '@/application/storeStaff/storeOperationSlice';
import { selectStoreOperation, useAppDispatch, useAppSelector } from '@/application/store';
import { searchStock } from '@/domain/entities/StoreOperation';
import { AppText, Button, Input, ListSkeleton, Screen } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './StoreStaff.styles';

/**
 * H7 · Esgotados: chave de disponível ou esgotado em cada produto e opção, com busca. O item
 * esgotado some do pedido no app do cliente na hora (RN 2.3).
 */
export function StoreStockScreen() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const stock = useAppSelector(selectStoreOperation);
  const [query, setQuery] = useState('');

  useEffect(() => {
    dispatch(loadStock());
  }, [dispatch]);

  if (stock.stockStatus === 'idle' || stock.stockStatus === 'loading') {
    return (
      <Screen>
        <ListSkeleton rows={5} label="Carregando cardápio" />
      </Screen>
    );
  }

  if (stock.stockStatus === 'error') {
    return (
      <Screen>
        <View style={styles.content}>
          <AppText variant="bodyLg">
            {stock.error?.message ?? 'Não deu para carregar o cardápio.'}
          </AppText>
          <Button title="Tentar de novo" onPress={() => dispatch(loadStock())} />
        </View>
      </Screen>
    );
  }

  const products = searchStock(stock.products, query);
  const soldOut = stock.products.filter((product) => !product.available).length;

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={() => void dispatch(loadStock())} />
        }
      >
        <Input
          label="Buscar produto ou opção"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />
        <AppText variant="bodyMd" color="onSurfaceVariant">
          {soldOut === 0
            ? 'Nenhum produto esgotado.'
            : soldOut === 1
              ? '1 produto esgotado.'
              : `${soldOut} produtos esgotados.`}
        </AppText>
        {stock.error ? (
          <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
            {stock.error.message}
          </AppText>
        ) : null}
        {products.length === 0 ? (
          <AppText variant="bodyMd" color="onSurfaceVariant">
            Nada encontrado.
          </AppText>
        ) : (
          products.map((product) => (
            <View key={product.id} style={styles.card}>
              <Toggle
                label={product.name}
                available={product.available}
                onChange={(available) =>
                  dispatch(setAvailability({ kind: 'product', id: product.id, available }))
                }
              />
              {product.options.map((option) => (
                <View key={option.id} style={styles.option}>
                  <Toggle
                    label={`${option.groupName}: ${option.name}`}
                    available={option.available}
                    small
                    onChange={(available) =>
                      dispatch(setAvailability({ kind: 'option', id: option.id, available }))
                    }
                  />
                </View>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function Toggle({
  label,
  available,
  small = false,
  onChange,
}: {
  label: string;
  available: boolean;
  small?: boolean;
  onChange: (available: boolean) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <AppText variant={small ? 'bodyMd' : 'titleMd'}>{label}</AppText>
        <AppText variant="labelMd" color={available ? 'onSurfaceVariant' : 'error'}>
          {available ? 'Disponível' : 'Esgotado'}
        </AppText>
      </View>
      <Switch
        accessibilityLabel={`${label}: disponível`}
        value={available}
        onValueChange={onChange}
      />
    </View>
  );
}
