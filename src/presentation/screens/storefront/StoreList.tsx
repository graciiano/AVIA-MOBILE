import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  View,
  type ListRenderItem,
} from 'react-native';
import { useContext, useEffect, useRef, useState, type ReactElement } from 'react';

import {
  loadMoreStores,
  toggleFavorite,
  type Feed,
  type FeedKey,
} from '@/application/storefront/storefrontSlice';
import { useRouter } from 'expo-router';
import { NavigationContext } from 'expo-router/react-navigation';

import { useAppDispatch } from '@/application/store';
import type { StoreCard } from '@/domain/entities/Store';
import { ListSkeleton } from '@/presentation/components';
import { storeHref } from '@/presentation/navigation/routes';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './StoreScreens.styles';
import { StoreCardView } from './StoreCardView';

/** Cada lista abre a loja na pilha da própria aba: a barra de abas continua à vista. */
const STORE_TAB = { home: 'inicio', search: 'pesquisa' } as const;

/** Lista da vitrine com puxar para atualizar e rolagem infinita. */
export function StoreList({
  feedKey,
  feed,
  header,
  empty,
  onRefresh,
}: {
  feedKey: FeedKey;
  feed: Feed;
  header?: ReactElement;
  empty?: ReactElement | null;
  onRefresh: () => Promise<unknown> | void;
}) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  // O indicador do "puxar para atualizar" segue o pedido de quem puxou, e não o estado da lista:
  // se outro carregamento tomava a vez, o estado nunca voltava e o indicador girava para sempre.
  const [pulling, setPulling] = useState(false);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  async function refresh() {
    setPulling(true);
    try {
      await onRefresh();
    } finally {
      if (mounted.current) setPulling(false);
    }
  }
  // iOS: se a atualização termina com a tela escondida (a pessoa entrou numa loja), o
  // indicador nativo fica girando. Recriar o controle ao voltar à tela resolve.
  const [focusCount, setFocusCount] = useState(0);
  // Contexto direto: nos testes a lista é desenhada fora da navegação.
  const navigation = useContext(NavigationContext);
  useEffect(
    () => navigation?.addListener('focus', () => setFocusCount((count) => count + 1)),
    [navigation],
  );
  const renderItem: ListRenderItem<StoreCard> = ({ item }) => (
    <StoreCardView
      store={item}
      onOpen={(store) => router.push(storeHref(STORE_TAB[feedKey], store.id))}
      onToggleFavorite={(store) =>
        dispatch(toggleFavorite({ storeId: store.id, favorite: !store.favorite }))
      }
    />
  );
  // Antes do primeiro pedido (endereço ainda chegando) a lista mostra o esqueleto, não um vazio.
  const waiting = feed.status === 'loading' || feed.status === 'idle';
  return (
    <FlatList
      testID={`lista-${feedKey}`}
      showsVerticalScrollIndicator={false}
      data={feed.items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListHeaderComponent={header}
      ListEmptyComponent={
        waiting ? <ListSkeleton label="Carregando lojas" /> : (empty ?? undefined)
      }
      ListFooterComponent={
        feed.status === 'loadingMore' ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : undefined
      }
      onEndReachedThreshold={0.5}
      onEndReached={() => dispatch(loadMoreStores({ feed: feedKey }))}
      refreshControl={
        <RefreshControl
          key={focusCount}
          refreshing={pulling}
          onRefresh={refresh}
          tintColor={theme.colors.primary}
        />
      }
      keyboardShouldPersistTaps="handled"
    />
  );
}
