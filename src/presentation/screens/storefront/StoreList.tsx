import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  View,
  type ListRenderItem,
} from 'react-native';
import { useContext, useEffect, useState, type ReactElement } from 'react';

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
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './StoreScreens.styles';
import { StoreCardView } from './StoreCardView';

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
  onRefresh: () => void;
}) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  // iOS: se a atualização termina com a tela escondida (a pessoa entrou numa loja), o
  // indicador nativo fica girando para sempre. Recriar o controle ao voltar à tela resolve.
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
      onOpen={(store) => router.push({ pathname: '/lojas/[id]', params: { id: store.id } })}
      onToggleFavorite={(store) =>
        dispatch(toggleFavorite({ storeId: store.id, favorite: !store.favorite }))
      }
    />
  );
  return (
    <FlatList
      showsVerticalScrollIndicator={false}
      data={feed.items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListHeaderComponent={header}
      ListEmptyComponent={
        feed.status === 'loading' ? <ListSkeleton label="Carregando lojas" /> : (empty ?? undefined)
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
          refreshing={feed.status === 'refreshing'}
          onRefresh={onRefresh}
          tintColor={theme.colors.primary}
        />
      }
      keyboardShouldPersistTaps="handled"
    />
  );
}
