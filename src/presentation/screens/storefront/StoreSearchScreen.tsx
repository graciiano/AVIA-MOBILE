import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { loadStores } from '@/application/storefront/storefrontSlice';
import { selectStorefront, useAppDispatch, useAppSelector } from '@/application/store';
import {
  STORE_SORTS,
  hasActiveFilters,
  type StoreFilter,
  type StoreSort,
} from '@/domain/entities/Store';
import { AppText, Button, Chip, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { EmptyState } from './EmptyState';
import { FavoriteNotice } from './FavoriteNotice';
import { CartBar } from '../store/CartBar';
import { StoreList } from './StoreList';
import { makeStyles } from './StoreScreens.styles';

const SORT_ORDER = Object.keys(STORE_SORTS) as StoreSort[];

/** Espera o texto parar de mudar (busca a cada 300 ms, não a cada letra). */
function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Busca do cliente (Figma C2/C3): texto, filtros, ordenação e "nada encontrado". */
export function StoreSearchScreen() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const feed = useAppSelector(selectStorefront).search;
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<Omit<StoreFilter, 'query'>>({});
  const query = useDebounced(text.trim());

  useEffect(() => {
    dispatch(loadStores({ feed: 'search', filter: { ...filters, query } }));
  }, [dispatch, filters, query]);

  const toggle = (key: 'openNow' | 'freeDelivery' | 'favoritesOnly') =>
    setFilters((current) => ({ ...current, [key]: !current[key] }));
  const sort = filters.sort ?? 'RELEVANCE';
  const nextSort = () =>
    setFilters((current) => ({
      ...current,
      sort: SORT_ORDER[(SORT_ORDER.indexOf(current.sort ?? 'RELEVANCE') + 1) % SORT_ORDER.length],
    }));

  const header = (
    <View style={styles.header}>
      <AppText accessibilityRole="header" variant="headlineLg">
        Buscar
      </AppText>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={20} color={theme.colors.onSurfaceVariant} />
        <TextInput
          accessibilityLabel="Buscar lojas"
          placeholder="Buscar lojas"
          placeholderTextColor={theme.colors.outline}
          value={text}
          onChangeText={setText}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
        />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label="Aberto agora"
          selected={Boolean(filters.openNow)}
          onPress={() => toggle('openNow')}
        />
        <Chip
          label="Até 30 min"
          selected={filters.maxMinutes === 30}
          onPress={() =>
            setFilters((current) => ({ ...current, maxMinutes: current.maxMinutes ? null : 30 }))
          }
        />
        <Chip
          label="Entrega grátis"
          selected={Boolean(filters.freeDelivery)}
          onPress={() => toggle('freeDelivery')}
        />
        <Chip
          label="Nota 4,5+"
          selected={filters.minRating === 4.5}
          onPress={() =>
            setFilters((current) => ({ ...current, minRating: current.minRating ? null : 4.5 }))
          }
        />
        <Chip
          label="Favoritos"
          selected={Boolean(filters.favoritesOnly)}
          onPress={() => toggle('favoritesOnly')}
        />
        <Chip
          label={`Ordenar: ${STORE_SORTS[sort]}`}
          selected={sort !== 'RELEVANCE'}
          onPress={nextSort}
        />
      </ScrollView>
      <FavoriteNotice />
      {feed.status === 'ready' && feed.total > 0 && (
        <AppText variant="bodyMd" color="onSurfaceVariant">
          {feed.total} {feed.total === 1 ? 'loja' : 'lojas'}
          {query ? ` para “${query}”` : ''}
        </AppText>
      )}
    </View>
  );

  const filtered = hasActiveFilters(filters);
  return (
    <Screen>
      <StoreList
        feedKey="search"
        feed={feed}
        header={header}
        onRefresh={() =>
          dispatch(loadStores({ feed: 'search', filter: { ...filters, query }, refresh: true }))
        }
        empty={
          feed.status === 'error' ? (
            <EmptyState
              title="Não deu para buscar"
              text={feed.error?.message ?? 'Tente de novo.'}
            />
          ) : feed.status === 'ready' ? (
            <EmptyState
              title={query ? `Nada encontrado para “${query}”` : 'Nenhuma loja com esses filtros'}
              text="Tente outro nome ou tire os filtros. Novas lojas entram toda semana."
            >
              {filtered && (
                <Button title="Limpar filtros" variant="ghost" onPress={() => setFilters({})} />
              )}
            </EmptyState>
          ) : null
        }
      />
      <CartBar />
    </Screen>
  );
}
