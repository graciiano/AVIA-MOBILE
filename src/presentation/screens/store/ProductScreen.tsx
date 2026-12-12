import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { addToCart } from '@/application/cart/cartSlice';
import { selectCatalog, useAppDispatch, useAppSelector } from '@/application/store';
import {
  canAdd,
  defaultSelection,
  findProduct,
  groupProblem,
  groupRule,
  optionIds,
  selectionSummary,
  unitPrice,
  type MenuGroup,
  type MenuProduct,
  type Selection,
} from '@/domain/entities/Menu';
import { formatMoney, type StoreDetail } from '@/domain/entities/Store';
import { AppText, Button, Input, Screen, Stepper } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './StoreScreens.styles';

/** Produto e complementos (Figma C5): mín./máx. por grupo, observação, quantidade e preço ao vivo. */
export function ProductScreen() {
  const { id, productId } = useLocalSearchParams<{ id: string; productId: string }>();
  const data = useAppSelector(selectCatalog).byStore[id];
  const product = data ? findProduct(data.menu, productId) : null;
  if (!data || !product) {
    return (
      <Screen centered>
        <AppText variant="bodyLg">Produto não encontrado.</AppText>
      </Screen>
    );
  }
  return <ProductForm key={product.id} store={data.store} product={product} />;
}

function ProductForm({ store, product }: { store: StoreDetail; product: MenuProduct }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const [selection, setSelection] = useState<Selection>(() => defaultSelection(product));
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const price = unitPrice(product, selection, store.halfPizzaRule);
  const valid = canAdd(product, selection) && store.open;

  const close = () => {
    if (router.canGoBack()) router.back();
  };

  async function add(replace = false) {
    setBusy(true);
    const result = await dispatch(
      addToCart({
        replace,
        store: {
          storeId: store.id,
          storeName: store.name,
          halfPizzaRule: store.halfPizzaRule,
          minOrderValue: store.minOrderValue,
        },
        item: {
          productId: product.id,
          name: product.name,
          quantity,
          optionIds: optionIds(product, selection),
          summary: [selectionSummary(product, selection), notes.trim()].filter(Boolean).join(' · '),
          notes: notes.trim() || null,
          unitPrice: price,
          adultOnly: product.adultOnly,
        },
      }),
    ).unwrap();
    setBusy(false);
    if (result.status === 'added') {
      close();
      return;
    }
    Alert.alert(
      'Esvaziar a sacola e começar de novo?',
      `Sua sacola tem itens da ${result.currentStore}. Um pedido é de uma loja só.`,
      [
        { text: 'Manter sacola', style: 'cancel' },
        { text: 'Esvaziar e adicionar', style: 'destructive', onPress: () => add(true) },
      ],
    );
  }

  return (
    <Screen style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.cover}>
            <Ionicons name="bag-handle-outline" size={40} color={theme.colors.onSurfaceVariant} />
            <View style={styles.coverActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                onPress={close}
                style={styles.roundButton}
              >
                <Ionicons name="close" size={22} color={theme.colors.onSurface} />
              </Pressable>
            </View>
          </View>
          <View style={styles.info}>
            {product.adultOnly && (
              <View style={[styles.pill, styles.pillAdult]}>
                <AppText variant="labelMd" color="onError">
                  +18 · venda só para maiores
                </AppText>
              </View>
            )}
            <AppText accessibilityRole="header" variant="headlineLg">
              {product.name}
            </AppText>
            {product.description ? (
              <AppText variant="bodyMd" color="onSurfaceVariant">
                {product.description}
              </AppText>
            ) : null}
            <AppText variant="labelLg">{formatMoney(product.currentPrice)}</AppText>
          </View>
          {product.optionGroups.map((group) => (
            <GroupPicker
              key={group.id}
              group={group}
              picks={selection[group.id] ?? []}
              onChange={(picks) => setSelection((current) => ({ ...current, [group.id]: picks }))}
            />
          ))}
          <View style={styles.notes}>
            <Input
              label="Observação"
              placeholder="Ex.: sem cebola"
              value={notes}
              onChangeText={setNotes}
              maxLength={300}
            />
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Stepper value={quantity} onChange={setQuantity} min={1} max={50} label="unidades" />
          <Button
            style={styles.grow}
            title={`Adicionar · ${formatMoney(price * quantity)}`}
            disabled={!valid}
            loading={busy}
            onPress={() => add()}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** Grupo: rádio quando o máximo é 1; contador por opção quando é maior. */
function GroupPicker({
  group,
  picks,
  onChange,
}: {
  group: MenuGroup;
  picks: string[];
  onChange: (picks: string[]) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const single = group.maxSelect === 1;
  const full = picks.length >= group.maxSelect;
  const missing = picks.length < group.minSelect;
  const problem = groupProblem(group, picks);

  return (
    <View accessibilityLabel={group.name}>
      <View style={styles.groupHeader}>
        <View>
          <AppText variant="titleMd">{group.name}</AppText>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {groupRule(group)}
          </AppText>
        </View>
        <AppText variant="labelMd" color={missing ? 'error' : 'onSurfaceVariant'}>
          {group.minSelect > 0 && missing ? 'OBRIGATÓRIO' : `${picks.length}/${group.maxSelect}`}
        </AppText>
      </View>
      {group.options.map((option) => {
        const count = picks.filter((id) => id === option.id).length;
        const extra = option.extraPrice > 0 ? `+ ${formatMoney(option.extraPrice)}` : '';
        const price = (
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {option.available ? extra : 'Esgotado'}
          </AppText>
        );
        if (single) {
          const on = count > 0;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityLabel={option.name}
              accessibilityState={{ checked: on, disabled: !option.available }}
              disabled={!option.available}
              onPress={() => onChange([option.id])}
              style={[styles.option, !option.available && styles.productOff]}
            >
              <View style={[styles.mark, styles.radio, on && styles.markOn]}>
                {on && <View style={styles.dot} />}
              </View>
              <AppText variant="bodyLg" style={styles.grow}>
                {option.name}
              </AppText>
              {price}
            </Pressable>
          );
        }
        return (
          <View key={option.id} style={[styles.option, !option.available && styles.productOff]}>
            {count > 0 ? (
              <Stepper
                small
                label={option.name}
                value={count}
                max={full ? count : group.maxSelect}
                onChange={(next) => {
                  const others = picks.filter((id) => id !== option.id);
                  onChange([...others, ...Array<string>(next).fill(option.id)]);
                }}
              />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Adicionar ${option.name}`}
                accessibilityState={{ disabled: !option.available || full }}
                disabled={!option.available || full}
                onPress={() => onChange([...picks, option.id])}
                style={[styles.mark, styles.box]}
              >
                <Ionicons name="add" size={16} color={theme.colors.onSurfaceVariant} />
              </Pressable>
            )}
            <AppText variant="bodyLg" style={styles.grow}>
              {option.name}
            </AppText>
            {price}
          </View>
        );
      })}
      {problem && !missing ? (
        <AppText variant="bodyMd" color="error" style={styles.notes}>
          {problem}
        </AppText>
      ) : null}
    </View>
  );
}
