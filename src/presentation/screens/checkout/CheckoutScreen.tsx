import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { loadAddresses, selectDefaultAddress } from '@/application/address/addressSlice';
import { hydrateCart } from '@/application/cart/cartSlice';
import { loadStoreMenu } from '@/application/catalog/catalogSlice';
import { placeOrder, previewCheckout } from '@/application/checkout/checkoutSlice';
import { savePhone } from '@/application/session/sessionSlice';
import {
  selectCart,
  selectCatalog,
  selectCheckout,
  selectSession,
  useAppDispatch,
  useAppSelector,
} from '@/application/store';
import { addressLine } from '@/domain/entities/Address';
import {
  awaitsPix,
  changeProblem,
  checkoutRequest,
  emptyDraft,
  isCouponError,
  MAX_TIP,
  needsAdultConfirmation,
  parseMoney,
  PAYMENT_LABELS,
  paymentOptions,
  roughPreview,
  TIP_OPTIONS,
  type CheckoutDraft,
  type PaymentMethod,
} from '@/domain/entities/Order';
import { formatMoney } from '@/domain/entities/Store';
import { maskBrazilianPhone, normalizeBrazilianPhone } from '@/domain/value-objects/Phone';
import { AppText, Button, Checkbox, Chip, Input, Screen } from '@/presentation/components';
import { useCloseSheet } from '@/presentation/navigation/CartSheetStack';
import { useThemedStyles } from '@/presentation/theme';

import { EmptyState } from '../storefront/EmptyState';
import { makeStyles } from './CheckoutScreens.styles';

const PREVIEW_DELAY_MS = 400;

/** Checkout (Figma D3): entrega, pagamento, gorjeta, cupom e o total do servidor (RN 7). */
export function CheckoutScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const closeSheet = useCloseSheet();
  const styles = useThemedStyles(makeStyles);
  const cart = useAppSelector(selectCart);
  const catalog = useAppSelector(selectCatalog);
  const address = useAppSelector(selectDefaultAddress);
  const addressStatus = useAppSelector((state) => state.addresses.status);
  const user = useAppSelector(selectSession).user;
  const checkout = useAppSelector(selectCheckout);
  const store = cart ? catalog.byStore[cart.storeId]?.store : undefined;

  const [draft, setDraft] = useState<CheckoutDraft>(() => emptyDraft(null));
  const [couponText, setCouponText] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [customTip, setCustomTip] = useState<string | null>(null);
  const [changeText, setChangeText] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [savingPhone, setSavingPhone] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  useEffect(() => {
    dispatch(hydrateCart());
  }, [dispatch]);

  useEffect(() => {
    if (addressStatus === 'idle') dispatch(loadAddresses());
  }, [dispatch, addressStatus]);

  useEffect(() => {
    // A loja é cotada para o endereço padrão: espera os endereços.
    if (cart && !store && addressStatus === 'ready') dispatch(loadStoreMenu(cart.storeId));
  }, [dispatch, cart, store, addressStatus]);

  // Entrega vai sempre para o endereço padrão (que muda em "Trocar").
  const addressId = address?.id ?? null;

  const options = useMemo(() => paymentOptions(store?.paymentMethods ?? []), [store]);
  const method: PaymentMethod | null = draft.paymentMethod ?? null;

  // Prévia com os valores do servidor (RN 7.2). Troco e +18 não mudam valores: ficam fora.
  const buildPreview = (next: CheckoutDraft) => {
    if (!cart || !store) return null;
    const previewMethod = next.paymentMethod ?? options[0];
    if (!previewMethod) return null;
    if (next.type === 'DELIVERY' && !addressId) return null;
    return checkoutRequest(cart, {
      ...next,
      addressId,
      paymentMethod: previewMethod,
      changeFor: null,
      adultConfirmed: true,
    });
  };
  const previewRequest = buildPreview(draft);
  const previewKey = previewRequest ? JSON.stringify(previewRequest) : null;

  useEffect(() => {
    if (!previewRequest) return;
    const timer = setTimeout(() => dispatch(previewCheckout(previewRequest)), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave já resume o corpo
  }, [dispatch, previewKey]);

  const previewError = checkout.previewError;

  if (!cart) {
    return (
      <Screen>
        <EmptyState title="Sua sacola está vazia" text="Adicione itens antes de fechar o pedido.">
          <Button title="Ver lojas" variant="ghost" onPress={closeSheet} />
        </EmptyState>
      </Screen>
    );
  }

  // Sem a loja não há prévia: o erro aparece com como tentar de novo (antes ficava "calculando…").
  const storeError =
    !store && catalog.status[cart.storeId] === 'error'
      ? (catalog.errors[cart.storeId]?.message ?? 'Não deu para carregar a loja.')
      : null;
  const fresh = checkout.previewStatus === 'ready' && checkout.preview;
  const values = fresh ? checkout.preview! : roughPreview(cart, draft.tip);
  const blockingError =
    checkout.previewStatus === 'error' && previewError && !isCouponError(previewError.code)
      ? previewError.message
      : null;
  const changeFor = method === 'CASH' ? parseMoney(changeText) : null;
  const changeError = method === 'CASH' ? changeProblem(changeFor, values.total) : null;
  const adult = needsAdultConfirmation(cart);
  const canPlaceOrders = user?.canPlaceOrders ?? false;
  const ready =
    !!fresh &&
    !blockingError &&
    !!method &&
    canPlaceOrders &&
    (!adult || draft.adultConfirmed) &&
    !changeError &&
    (draft.type === 'PICKUP' || !!addressId);

  const update = (patch: Partial<CheckoutDraft>) => {
    setPlaceError(null);
    setDraft((current) => ({ ...current, ...patch }));
  };

  /** Cupom só entra no pedido depois que a prévia aceita; recusado, fica a mensagem no campo. */
  async function applyCoupon() {
    const next = { ...draft, couponCode: couponText.trim().toUpperCase() };
    const request = buildPreview(next);
    if (!request) return;
    const result = await dispatch(previewCheckout(request));
    if (
      previewCheckout.rejected.match(result) &&
      result.payload &&
      isCouponError(result.payload.code)
    ) {
      setCouponError(result.payload.message);
      const current = buildPreview(draft);
      if (current) dispatch(previewCheckout(current));
      return;
    }
    update({ couponCode: next.couponCode });
  }

  async function submitPhone() {
    const normalized = normalizeBrazilianPhone(phone);
    if (!normalized) {
      setPhoneError('Informe um celular com DDD.');
      return;
    }
    setSavingPhone(true);
    const result = await dispatch(savePhone(normalized));
    setSavingPhone(false);
    if (savePhone.rejected.match(result)) setPhoneError(result.payload?.message ?? 'Não deu.');
  }

  async function submit() {
    if (!cart || !method) return;
    setPlaceError(null);
    const result = await dispatch(
      placeOrder(checkoutRequest(cart, { ...draft, addressId, paymentMethod: method, changeFor })),
    );
    if (placeOrder.rejected.match(result)) {
      // O toque duplo é barrado no caso de uso (sem payload): não é erro para mostrar.
      if (result.payload) setPlaceError(result.payload.message);
      return;
    }
    const order = result.payload;
    // Pedido feito: a folha da sacola fecha, a aba Pedidos fica ativa e o pedido (ou o Pix) abre
    // por cima dela. Voltar leva aos Pedidos, e não a telas que não fazem mais sentido.
    router.dismissTo('/cliente/pedidos');
    router.push(
      awaitsPix(order)
        ? { pathname: '/pix/[id]', params: { id: order.id } }
        : { pathname: '/pedido/[id]', params: { id: order.id } },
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
          {!canPlaceOrders && (
            <View style={styles.warning}>
              <AppText variant="titleMd">Telefone de contato</AppText>
              <AppText variant="bodyMd">
                A loja e o entregador usam para falar com você sobre o pedido.
              </AppText>
              <Input
                label="Celular com DDD"
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                value={phone}
                onChangeText={(text) => {
                  setPhone(maskBrazilianPhone(text));
                  setPhoneError(null);
                }}
                error={phoneError ?? undefined}
              />
              <Button
                title="Salvar telefone"
                variant="secondary"
                loading={savingPhone}
                disabled={!phone}
                onPress={submitPhone}
              />
            </View>
          )}

          <View style={styles.section}>
            <AppText accessibilityRole="header" variant="titleLg">
              Como receber
            </AppText>
            <View style={styles.chips}>
              <Chip
                role="radio"
                label="Entrega"
                selected={draft.type === 'DELIVERY'}
                onPress={() => update({ type: 'DELIVERY' })}
              />
              {store?.allowsPickup && (
                <Chip
                  role="radio"
                  label="Retirar na loja"
                  selected={draft.type === 'PICKUP'}
                  onPress={() => update({ type: 'PICKUP' })}
                />
              )}
            </View>
            {draft.type === 'DELIVERY' && (
              <View style={[styles.card, styles.row]}>
                <View style={styles.grow}>
                  <AppText variant="titleMd">{address?.label ?? 'Endereço'}</AppText>
                  <AppText variant="bodyMd" color="onSurfaceVariant">
                    {address ? addressLine(address) : 'Escolha onde entregar.'}
                  </AppText>
                </View>
                <Button title="Trocar" variant="ghost" onPress={() => router.push('/enderecos')} />
              </View>
            )}
          </View>

          <View style={styles.section}>
            <AppText accessibilityRole="header" variant="titleLg">
              Pagamento
            </AppText>
            {store && options.length === 0 && (
              <AppText variant="bodyMd" color="error">
                Essa loja ainda não aceita nenhuma forma de pagamento pelo app.
              </AppText>
            )}
            {options.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityLabel={PAYMENT_LABELS[option]}
                accessibilityState={{ checked: method === option }}
                onPress={() => update({ paymentMethod: option })}
                style={styles.option}
              >
                <View style={[styles.radio, method === option && styles.radioOn]}>
                  {method === option && <View style={styles.dot} />}
                </View>
                <AppText variant="bodyLg">{PAYMENT_LABELS[option]}</AppText>
              </Pressable>
            ))}
            {method === 'CASH' && (
              <Input
                label="Troco para quanto? (opcional)"
                placeholder="Ex.: 100"
                keyboardType="decimal-pad"
                value={changeText}
                onChangeText={setChangeText}
                error={changeText ? (changeError ?? undefined) : undefined}
              />
            )}
          </View>

          <View style={styles.section}>
            <AppText accessibilityRole="header" variant="titleLg">
              Gorjeta para o entregador
            </AppText>
            <View style={styles.chips}>
              {TIP_OPTIONS.map((tip) => (
                <Chip
                  key={tip}
                  role="radio"
                  label={tip === 0 ? 'Sem gorjeta' : formatMoney(tip)}
                  selected={customTip === null && draft.tip === tip}
                  onPress={() => {
                    setCustomTip(null);
                    update({ tip });
                  }}
                />
              ))}
              <Chip
                role="radio"
                label="Outro valor"
                selected={customTip !== null}
                onPress={() => setCustomTip(customTip ?? '')}
              />
            </View>
            {customTip !== null && (
              <Input
                label="Valor da gorjeta"
                keyboardType="decimal-pad"
                value={customTip}
                onChangeText={(text) => {
                  setCustomTip(text);
                  const value = parseMoney(text);
                  update({
                    tip: value && Number.isFinite(value) ? Math.min(value, MAX_TIP) : 0,
                  });
                }}
              />
            )}
          </View>

          <View style={styles.section}>
            <AppText accessibilityRole="header" variant="titleLg">
              Cupom
            </AppText>
            <View style={styles.row}>
              <View style={styles.grow}>
                <Input
                  label="Código do cupom"
                  autoCapitalize="characters"
                  value={couponText}
                  onChangeText={(text) => {
                    setCouponText(text);
                    setCouponError(null);
                  }}
                  error={couponError ?? undefined}
                />
              </View>
              {draft.couponCode ? (
                <Button
                  title="Remover"
                  variant="ghost"
                  onPress={() => {
                    setCouponText('');
                    update({ couponCode: null });
                  }}
                />
              ) : (
                <Button
                  title="Aplicar"
                  variant="ghost"
                  disabled={!couponText.trim()}
                  onPress={applyCoupon}
                />
              )}
            </View>
          </View>

          {adult && (
            <View style={styles.warning}>
              <Checkbox
                checked={draft.adultConfirmed}
                onChange={(adultConfirmed) => update({ adultConfirmed })}
                label="Tenho 18 anos ou mais"
              >
                <AppText variant="bodyMd">
                  Tenho 18 anos ou mais. A sacola tem itens só para maiores, e o entregador pode
                  pedir um documento.
                </AppText>
              </Checkbox>
            </View>
          )}

          <Input
            label="Observação para a loja (opcional)"
            value={draft.notes}
            onChangeText={(notes) => update({ notes })}
            maxLength={500}
          />

          <View style={styles.card} accessibilityLabel="Resumo do pedido">
            <TotalRow label="Subtotal" value={values.subtotal} />
            {values.discount > 0 && <TotalRow label="Desconto" value={-values.discount} />}
            {draft.type === 'DELIVERY' && (
              <TotalRow label="Entrega" value={fresh ? values.deliveryFee : null} />
            )}
            {values.serviceFee > 0 && (
              <TotalRow label="Taxa de serviço" value={values.serviceFee} />
            )}
            {values.tip > 0 && <TotalRow label="Gorjeta" value={values.tip} />}
            <View style={styles.divider} />
            <TotalRow label="Total" value={fresh ? values.total : null} strong />
            {fresh && values.estimatedMinMinutes != null && (
              <AppText variant="bodyMd" color="onSurfaceVariant">
                Chega em {values.estimatedMinMinutes}–{values.estimatedMaxMinutes} min.
              </AppText>
            )}
          </View>
          {storeError && (
            <View style={styles.problem}>
              <AppText variant="bodyMd" color="error" accessibilityRole="alert">
                {storeError}
              </AppText>
              <Button
                title="Tentar de novo"
                variant="secondary"
                onPress={() => cart && dispatch(loadStoreMenu(cart.storeId))}
              />
            </View>
          )}
          {blockingError && (
            <View style={styles.problem}>
              <AppText variant="bodyMd" color="error" accessibilityRole="alert">
                {blockingError}
              </AppText>
              {previewError?.code === 'BELOW_MINIMUM_ORDER' ? (
                <Button
                  title="Voltar para a sacola"
                  variant="secondary"
                  onPress={() => router.back()}
                />
              ) : (
                <Button
                  title="Tentar de novo"
                  variant="secondary"
                  onPress={() => previewRequest && dispatch(previewCheckout(previewRequest))}
                />
              )}
            </View>
          )}
          {placeError && (
            <AppText variant="bodyMd" color="error" accessibilityRole="alert">
              {placeError}
            </AppText>
          )}
        </ScrollView>
        <View style={styles.footer}>
          <Button
            title={fresh ? `Fazer pedido · ${formatMoney(values.total)}` : 'Fazer pedido'}
            disabled={!ready}
            loading={checkout.placing}
            onPress={submit}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function TotalRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: number | null;
  strong?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const text =
    value == null ? 'calculando…' : value < 0 ? `− ${formatMoney(-value)}` : formatMoney(value);
  return (
    <View style={styles.totalRow}>
      <AppText variant={strong ? 'titleMd' : 'bodyLg'}>{label}</AppText>
      <AppText variant={strong ? 'titleMd' : 'labelLg'}>{text}</AppText>
    </View>
  );
}
