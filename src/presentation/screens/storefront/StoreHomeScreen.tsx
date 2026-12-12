import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { loadAddresses, selectDefaultAddress } from '@/application/address/addressSlice';
import { hydrateCart } from '@/application/cart/cartSlice';
import { loadStores } from '@/application/storefront/storefrontSlice';
import {
  selectAddresses,
  selectStorefront,
  useAppDispatch,
  useAppSelector,
  selectConnectivity,
} from '@/application/store';
import { STORE_CATEGORIES, type StoreCategory } from '@/domain/entities/Store';
import { AppText, Button, Chip, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { EmptyState } from './EmptyState';
import { FavoriteNotice } from './FavoriteNotice';
import { CartBar } from '../store/CartBar';
import { StoreList } from './StoreList';
import { makeStyles } from './StoreScreens.styles';

const HOME_CATEGORIES: StoreCategory[] = [
  'PIZZERIA',
  'SNACK_BAR',
  'RESTAURANT',
  'MARKET',
  'ACAI_ICE_CREAM',
  'DRINKS',
];

/** Início do cliente (Figma C1): endereço padrão, categorias e lojas perto (RN 3, RN 5). */
export function StoreHomeScreen() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const address = useAppSelector(selectDefaultAddress);
  const { status: addressStatus } = useAppSelector(selectAddresses);
  const feed = useAppSelector(selectStorefront).home;
  const [category, setCategory] = useState<StoreCategory | null>(null);
  // A internet voltou: recarrega (Figma F5).
  const { reconnects } = useAppSelector(selectConnectivity);

  useEffect(() => {
    dispatch(loadAddresses());
    dispatch(hydrateCart());
  }, [dispatch]);

  const addressId = address?.id ?? null;
  useEffect(() => {
    if (addressId) dispatch(loadStores({ feed: 'home', filter: { category } }));
  }, [dispatch, addressId, category, reconnects]);

  if (addressStatus === 'ready' && !address) {
    return (
      <Screen>
        <EmptyState
          title="Onde vamos entregar?"
          text="Adicione um endereço para ver as lojas que entregam aí."
        >
          <Link href="/enderecos/novo" asChild>
            <Button title="Adicionar endereço" />
          </Link>
        </EmptyState>
      </Screen>
    );
  }

  const header = (
    <View style={styles.header}>
      <Link href="/enderecos" asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Trocar o endereço de entrega"
          style={styles.addressButton}
        >
          <AppText variant="labelMd" color="onSurfaceVariant">
            ENTREGAR EM
          </AppText>
          <View style={styles.addressRow}>
            <AppText variant="titleMd" numberOfLines={1}>
              {address
                ? `${address.label ?? 'Endereço'} · ${address.street}, ${address.number}`
                : '…'}
            </AppText>
            <Ionicons name="chevron-down" size={18} color={theme.colors.onSurface} />
          </View>
        </Pressable>
      </Link>
      <Link href="/cliente/busca" asChild>
        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Buscar lojas"
          style={styles.searchBox}
        >
          <Ionicons name="search" size={20} color={theme.colors.onSurfaceVariant} />
          <AppText variant="bodyLg" color="onSurfaceVariant">
            Buscar lojas
          </AppText>
        </Pressable>
      </Link>
      <ScrollView
        showsVerticalScrollIndicator={false}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label="Todos"
          role="radio"
          selected={category === null}
          onPress={() => setCategory(null)}
        />
        {HOME_CATEGORIES.map((key) => (
          <Chip
            key={key}
            label={STORE_CATEGORIES[key]}
            role="radio"
            selected={category === key}
            onPress={() => setCategory(key)}
          />
        ))}
      </ScrollView>
      <FavoriteNotice />
      <AppText accessibilityRole="header" variant="titleLg">
        Perto de você
      </AppText>
    </View>
  );

  return (
    <Screen>
      <StoreList
        feedKey="home"
        feed={feed}
        header={header}
        onRefresh={() =>
          dispatch(loadStores({ feed: 'home', filter: { category }, refresh: true }))
        }
        empty={
          feed.status === 'error' ? (
            <EmptyState
              title="Não deu para carregar"
              text={feed.error?.message ?? 'Tente de novo.'}
            >
              <Button
                title="Tentar de novo"
                variant="ghost"
                onPress={() => dispatch(loadStores({ feed: 'home', filter: { category } }))}
              />
            </EmptyState>
          ) : feed.status === 'ready' ? (
            <EmptyState
              title={category ? 'Nada nesta categoria ainda' : 'Nenhuma loja entrega aqui ainda'}
              text="Novas lojas entram toda semana."
            />
          ) : null
        }
      />
      <CartBar />
    </Screen>
  );
}
