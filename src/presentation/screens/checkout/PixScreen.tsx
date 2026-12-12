import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import {
  confirmFakePix,
  loadPix,
  placeOrder,
  refreshOrder,
} from '@/application/checkout/checkoutSlice';
import { selectCheckout, useAppDispatch, useAppSelector } from '@/application/store';
import { awaitsPix, formatCountdown, secondsLeft } from '@/domain/entities/Order';
import { formatMoney } from '@/domain/entities/Store';
import { AppText, Button, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './CheckoutScreens.styles';

/** Confere o pagamento a cada 5 s (o Pix real chega pelo provedor, não pelo app). */
const POLL_MS = 5000;

/**
 * Confirmação falsa do Pix: só em desenvolvimento, e a API também precisa estar com
 * `avia.order.fake-payments` (senão responde PAYMENT_PROVIDER_UNAVAILABLE).
 */
const FAKE_PAYMENTS = __DEV__ || process.env.EXPO_PUBLIC_FAKE_PAYMENTS === 'true';

/** Pix (Figma D4/D5): QR, copia-e-cola, contador de 15 min e o Pix vencido (RN 6.2). */
export function PixScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const checkout = useAppSelector(selectCheckout);
  const order = checkout.order?.id === id ? checkout.order : null;
  const pix = order ? checkout.pix : null;
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dispatch(loadPix(id)).then((result) => {
      if (loadPix.rejected.match(result)) setError(result.payload?.message ?? 'Não deu.');
    });
  }, [dispatch, id]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(() => dispatch(refreshOrder(id)), POLL_MS);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [dispatch, id]);

  // Pago: o pedido foi para a loja.
  const paid = !!order && order.status !== 'CREATED' && order.status !== 'CANCELED';
  useEffect(() => {
    if (paid) router.replace({ pathname: '/pedido/[id]', params: { id } });
  }, [paid, router, id]);

  if (!order) {
    return (
      <Screen centered>
        <AppText variant="bodyLg">Pedido não encontrado.</AppText>
        <Button
          title="Ver pedidos"
          variant="ghost"
          onPress={() => router.navigate('/cliente/pedidos')}
        />
      </Screen>
    );
  }

  const left = pix ? secondsLeft(pix.expiresAt, now) : null;
  const expired = order.status === 'CANCELED' || left === 0;

  async function regenerate() {
    if (!checkout.lastRequest) return;
    setBusy(true);
    const result = await dispatch(placeOrder(checkout.lastRequest));
    setBusy(false);
    if (placeOrder.fulfilled.match(result) && awaitsPix(result.payload)) {
      router.replace({ pathname: '/pix/[id]', params: { id: result.payload.id } });
    } else if (placeOrder.rejected.match(result)) {
      setError(result.payload?.message ?? 'Não deu para gerar outro Pix.');
    }
  }

  async function copy() {
    if (!pix) return;
    await Clipboard.setStringAsync(pix.copyPaste);
    setCopied(true);
  }

  async function simulate() {
    setBusy(true);
    const result = await dispatch(confirmFakePix(id));
    setBusy(false);
    if (confirmFakePix.rejected.match(result)) setError(result.payload?.message ?? 'Não deu.');
  }

  if (expired) {
    return (
      <Screen>
        <View style={[styles.flex, styles.centered]}>
          <AppText accessibilityRole="header" variant="headlineLg">
            O Pix venceu
          </AppText>
          <AppText variant="bodyLg" color="onSurfaceVariant">
            O pedido {order.code} foi cancelado porque o pagamento não chegou em 15 minutos. Sua
            sacola continua aqui.
          </AppText>
          {error && (
            <AppText variant="bodyMd" color="error" accessibilityRole="alert">
              {error}
            </AppText>
          )}
        </View>
        <View style={styles.section}>
          <Button
            title="Gerar novo Pix"
            loading={busy}
            disabled={!checkout.lastRequest}
            onPress={regenerate}
          />
          <Button
            title="Trocar a forma de pagamento"
            variant="ghost"
            onPress={() => router.replace('/sacola/pagamento')}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, styles.centered]}
      >
        <AppText accessibilityRole="header" variant="headlineLg">
          Pague {formatMoney(order.total)} com Pix
        </AppText>
        <AppText variant="bodyLg" color="onSurfaceVariant">
          Pedido {order.code} · {order.storeName ?? ''}
        </AppText>
        {error ? (
          <>
            <AppText variant="bodyMd" color="error" accessibilityRole="alert">
              {error}
            </AppText>
            <Button
              title="Trocar a forma de pagamento"
              variant="ghost"
              onPress={() => router.replace('/sacola/pagamento')}
            />
          </>
        ) : !pix ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : (
          <>
            <AppText
              variant="headlineLg"
              accessibilityLabel={`Vence em ${formatCountdown(left ?? 0)}`}
            >
              {formatCountdown(left ?? 0)}
            </AppText>
            <View style={styles.qr} accessibilityLabel="QR code do Pix">
              <QRCode value={pix.copyPaste} size={200} />
            </View>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              Abra o app do seu banco, escolha Pix e leia o QR code ou cole o código.
            </AppText>
            <View style={styles.code}>
              <AppText variant="bodyMd" numberOfLines={2} selectable>
                {pix.copyPaste}
              </AppText>
            </View>
            <Button title={copied ? 'Código copiado' : 'Copiar código Pix'} onPress={copy} />
            {FAKE_PAYMENTS && (
              <Button
                title="Simular pagamento (dev)"
                variant="ghost"
                loading={busy}
                onPress={simulate}
              />
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
