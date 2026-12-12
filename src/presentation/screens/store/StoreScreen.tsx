import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import { NavigationContext } from 'expo-router/react-navigation';
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, Pressable, ScrollView, SectionList, View } from 'react-native';

import { hydrateCart } from '@/application/cart/cartSlice';
import { loadStoreMenu } from '@/application/catalog/catalogSlice';
import { toggleFavorite } from '@/application/storefront/storefrontSlice';
import { selectCatalog, useAppDispatch, useAppSelector } from '@/application/store';
import type { MenuProduct } from '@/domain/entities/Menu';
import { formatMoney, storeDetailLine } from '@/domain/entities/Store';
import { AppText, Button, Chip, Screen } from '@/presentation/components';
import { productHref, shopTabOf } from '@/presentation/navigation/routes';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { CartBar } from './CartBar';
import { makeStyles } from './StoreScreens.styles';

/** Loja (Figma C4): estado, nota, tempo, taxa, categorias e itens (RN 4.3, RN 4.4). */
export function StoreScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const tab = shopTabOf(useSegments());
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const catalog = useAppSelector(selectCatalog);
  const data = catalog.byStore[id];
  const status = catalog.status[id];
  const error = catalog.errors[id];
  const [favorite, setFavorite] = useState<boolean | null>(null);
  const [activeCategory, setActiveCategory] = useState(0);
  const list = useRef<SectionList<MenuProduct>>(null);

  useEffect(() => {
    dispatch(loadStoreMenu(id));
    dispatch(hydrateCart());
  }, [dispatch, id]);

  const sections = useMemo(
    () =>
      (data?.menu.categories ?? [])
        .filter((category) => category.products.length > 0)
        .map((category) => ({ key: category.id, title: category.name, data: category.products })),
    [data],
  );

  const isFavorite = favorite ?? data?.store.favorite ?? false;
  const flipFavorite = useCallback(async () => {
    setFavorite(!isFavorite);
    const result = await dispatch(toggleFavorite({ storeId: id, favorite: !isFavorite }));
    if (toggleFavorite.rejected.match(result)) setFavorite(isFavorite);
  }, [dispatch, id, isFavorite]);

  // Cabeçalho nativo da pilha da aba: seta de voltar do sistema, nome da loja e favorito. As
  // seções ficam logo abaixo dele, fixas, e nunca passam por baixo da barra de status.
  // Contexto direto: nos testes a tela é desenhada fora da navegação.
  const navigation = useContext(NavigationContext);
  const storeName = data?.store.name;
  useLayoutEffect(() => {
    navigation?.setOptions({
      title: storeName ?? '',
      headerRight: storeName
        ? () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isFavorite ? 'Tirar dos favoritos' : 'Favoritar'}
              accessibilityState={{ selected: isFavorite }}
              hitSlop={8}
              onPress={flipFavorite}
            >
              <Ionicons
                name={isFavorite ? 'heart' : 'heart-outline'}
                size={24}
                color={isFavorite ? theme.colors.primary : theme.colors.onSurface}
              />
            </Pressable>
          )
        : undefined,
    });
  }, [navigation, storeName, isFavorite, flipFavorite, theme]);

  if (!data) {
    return (
      <Screen centered>
        {status === 'error' ? (
          <>
            <AppText variant="bodyLg">{error?.message ?? 'Não deu para abrir a loja.'}</AppText>
            <Button
              title="Tentar de novo"
              variant="ghost"
              onPress={() => dispatch(loadStoreMenu(id))}
            />
          </>
        ) : (
          <ActivityIndicator color={theme.colors.primary} />
        )}
      </Screen>
    );
  }

  const { store } = data;
  // O produto abre na mesma aba (Início ou Busca) em que a loja está.
  const openProduct = (product: MenuProduct) => router.push(productHref(tab, id, product.id));

  const header = (
    <View>
      <View style={styles.cover}>
        <Ionicons name="storefront-outline" size={40} color={theme.colors.onSurfaceVariant} />
      </View>
      <View style={styles.info}>
        <AppText accessibilityRole="header" variant="headlineLg">
          {store.name}
        </AppText>
        <View style={styles.pills}>
          <View style={[styles.pill, store.open ? styles.pillOpen : styles.pillClosed]}>
            <AppText variant="labelMd" color={store.open ? 'onEmeraldTint' : 'onSurfaceVariant'}>
              {store.open ? 'ABERTO' : 'FECHADO'}
            </AppText>
          </View>
        </View>
        <AppText variant="bodyMd" color="onSurfaceVariant">
          {storeDetailLine(store)}
        </AppText>
      </View>
      {!store.open && (
        <View style={styles.banner}>
          <AppText variant="bodyMd">
            Loja fechada agora. Dá para ver o cardápio, mas não pedir.
          </AppText>
        </View>
      )}
    </View>
  );

  return (
    <Screen style={styles.flex}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsBar}
        contentContainerStyle={styles.tabs}
      >
        {sections.map((section, index) => (
          <Chip
            key={section.key}
            role="radio"
            label={section.title}
            selected={index === activeCategory}
            onPress={() => {
              setActiveCategory(index);
              list.current?.scrollToLocation({ sectionIndex: index, itemIndex: 0, viewOffset: 0 });
            }}
          />
        ))}
      </ScrollView>
      <SectionList
        showsVerticalScrollIndicator={false}
        ref={list}
        sections={sections}
        keyExtractor={(product) => product.id}
        ListHeaderComponent={header}
        stickySectionHeadersEnabled={false}
        onViewableItemsChanged={({ viewableItems }) => {
          const first = viewableItems.find((item) => item.section);
          const index = sections.findIndex((section) => section.key === first?.section?.key);
          if (index >= 0) setActiveCategory(index);
        }}
        onScrollToIndexFailed={() => undefined}
        renderSectionHeader={({ section }) => (
          <AppText accessibilityRole="header" variant="titleLg" style={styles.sectionTitle}>
            {section.title}
          </AppText>
        )}
        renderItem={({ item }) => (
          <ProductRow product={item} canOrder={store.open} onOpen={() => openProduct(item)} />
        )}
      />
      <CartBar storeId={id} />
    </Screen>
  );
}

function ProductRow({
  product,
  canOrder,
  onOpen,
}: {
  product: MenuProduct;
  canOrder: boolean;
  onOpen: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const enabled = product.available && canOrder;
  const promo = product.promoPrice != null && product.currentPrice < product.price;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatMoney(product.currentPrice)}${product.available ? '' : ', esgotado'}`}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onOpen}
      style={[styles.product, !product.available && styles.productOff]}
    >
      <View style={styles.productText}>
        {product.adultOnly && (
          <View style={[styles.pill, styles.pillAdult]}>
            <AppText variant="labelMd" color="onError">
              +18
            </AppText>
          </View>
        )}
        <AppText variant="titleMd">{product.name}</AppText>
        {product.description ? (
          <AppText variant="bodyMd" color="onSurfaceVariant" numberOfLines={2}>
            {product.description}
          </AppText>
        ) : null}
        <View style={styles.priceRow}>
          <AppText variant="labelLg" color={promo ? 'secondary' : 'onSurface'}>
            {formatMoney(product.currentPrice)}
          </AppText>
          {promo && (
            <AppText variant="bodyMd" color="onSurfaceVariant" style={styles.strike}>
              {formatMoney(product.price)}
            </AppText>
          )}
          {!product.available && (
            <AppText variant="labelMd" color="onSurfaceVariant">
              Esgotado
            </AppText>
          )}
        </View>
      </View>
      <View>
        <View style={styles.thumb} />
        {enabled && (
          <View style={styles.plus}>
            <Ionicons name="add" size={20} color={theme.colors.onPrimary} />
          </View>
        )}
      </View>
    </Pressable>
  );
}
