import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, ScrollView, View } from 'react-native';

import { loadReview } from '@/application/aftercare/aftercareSlice';
import {
  selectAftercare,
  selectConnectivity,
  selectTracking,
  useAppDispatch,
  useAppSelector,
} from '@/application/store';
import { cancelOrder, loadOrderDetail, watchOrder } from '@/application/tracking/trackingSlice';
import { canOpenIncident, canReview } from '@/domain/entities/Aftercare';
import { formatCountdown } from '@/domain/entities/Order';
import { formatMoney } from '@/domain/entities/Store';
import {
  acceptanceSecondsLeft,
  cancelAction,
  clockTime,
  hasCourier,
  isActive,
  refundNote,
  showsCourier,
  stageTitle,
  timeline,
  trackingStage,
  type OrderDetail,
} from '@/domain/entities/Tracking';
import {
  AppMap,
  AppText,
  Button,
  Chip,
  Input,
  Screen,
  type MapMarker,
} from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { ReorderPanel, useReorder } from '../aftercare/ReorderPanel';
import { makeStyles } from './TrackingScreens.styles';

const REASONS = ['Pedi errado', 'Demorando muito', 'Mudei de ideia'];

const CANCELED_BY: Record<NonNullable<OrderDetail['canceledBy']>, string> = {
  CUSTOMER: 'Você cancelou',
  STORE: 'A loja cancelou',
  COURIER: 'Cancelado na entrega',
  SUPPORT: 'O suporte cancelou',
  SYSTEM: 'Cancelado automaticamente',
};

/**
 * Acompanhamento ao vivo (Figma E1 a E5): status pelo WebSocket, recarga ao voltar do segundo
 * plano, código de entrega (RN 6.5), entregador no mapa (RN 10), cancelar (RN 6.4) e chat.
 */
export function OrderTrackingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const tracking = useAppSelector(selectTracking);
  const order = tracking.orders[id];
  const courier = tracking.courier[id];
  const status = tracking.status[id];
  const review = useAppSelector(selectAftercare).reviews[id];
  const reorderState = useReorder();
  const { reconnects } = useAppSelector(selectConnectivity);
  const [now, setNow] = useState(() => Date.now());
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A internet voltou: o WebSocket reconecta sozinho, mas mudanças podem ter passado.
  useEffect(() => {
    if (reconnects > 0) dispatch(loadOrderDetail(id));
  }, [dispatch, id, reconnects]);

  useEffect(() => {
    dispatch(loadOrderDetail(id));
    const stop = dispatch(watchOrder(id));
    // De volta do segundo plano: o WebSocket pode ter perdido mudanças.
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') dispatch(loadOrderDetail(id));
    });
    return () => {
      stop();
      appState.remove();
    };
  }, [dispatch, id]);

  // Entregue: saber se já avaliou (uma avaliação por pedido, RN 11).
  const delivered = order?.status === 'DELIVERED';
  useEffect(() => {
    if (delivered) dispatch(loadReview(id));
  }, [delivered, dispatch, id]);

  const waiting = order ? trackingStage(order) === 'waiting' : false;
  useEffect(() => {
    if (!waiting) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [waiting]);

  if (!order) {
    return (
      <Screen centered>
        {status === 'error' ? (
          <>
            <AppText variant="bodyLg">
              {tracking.errors[id]?.message ?? 'Não deu para abrir o pedido.'}
            </AppText>
            <Button title="Tentar de novo" onPress={() => dispatch(loadOrderDetail(id))} />
          </>
        ) : (
          <ActivityIndicator color={theme.colors.primary} accessibilityLabel="Carregando pedido" />
        )}
      </Screen>
    );
  }

  const stage = trackingStage(order);
  const action = cancelAction(order);
  const left = acceptanceSecondsLeft(order, now);

  const submitCancel = async () => {
    setBusy(true);
    setError(null);
    const result = await dispatch(cancelOrder({ orderId: id, reason: reason.trim() }));
    setBusy(false);
    if (cancelOrder.rejected.match(result)) {
      setError(result.payload?.message ?? 'Não deu para cancelar.');
      return;
    }
    setCancelOpen(false);
    setReason('');
  };

  const markers: MapMarker[] = [];
  if (order.deliveryAddress) {
    markers.push({
      id: 'destino',
      coordinate: [order.deliveryAddress.longitude, order.deliveryAddress.latitude],
      label: `Entrega: ${order.deliveryAddress.street}${order.deliveryAddress.number ? `, ${order.deliveryAddress.number}` : ''}`,
      tone: 'secondary',
    });
  }
  if (courier && showsCourier(order)) {
    markers.push({
      id: 'entregador',
      coordinate: [courier.longitude, courier.latitude],
      label: `Entregador às ${clockTime(courier.at)}`,
    });
  }
  const mapCenter: [number, number] | null = courier
    ? [courier.longitude, courier.latitude]
    : order.deliveryAddress
      ? [order.deliveryAddress.longitude, order.deliveryAddress.latitude]
      : null;

  const openChat = (peer: 'store' | 'courier') =>
    router.push({ pathname: '/conversa/[id]', params: { id, with: peer } });

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <AppText accessibilityRole="header" variant="headlineMd">
            {stageTitle(order)}
          </AppText>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {order.code} · {order.storeName ?? 'Loja'}
          </AppText>
        </View>

        {stage === 'waiting' && left != null ? (
          <View style={styles.card}>
            <AppText variant="titleMd">A loja tem {formatCountdown(left)} para aceitar</AppText>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              Se ela não aceitar a tempo, o pedido é cancelado e o valor volta para você.
            </AppText>
          </View>
        ) : null}

        {stage === 'preparing' && order.estimatedMinMinutes != null ? (
          <View style={styles.card}>
            <AppText variant="titleMd">
              Previsão: {order.estimatedMinMinutes}–{order.estimatedMaxMinutes} min
            </AppText>
          </View>
        ) : null}

        {stage === 'onTheWay' && mapCenter ? (
          <View style={styles.map}>
            <AppMap center={mapCenter} zoom={14} markers={markers} />
          </View>
        ) : null}

        {order.deliveryCode && order.type === 'DELIVERY' && isActive(order) ? (
          <View
            style={styles.highlight}
            accessible
            accessibilityLabel={`Código de entrega ${order.deliveryCode.split('').join(' ')}`}
          >
            <AppText variant="labelLg">Código de entrega</AppText>
            <AppText variant="displayMdMobile" style={styles.code}>
              {order.deliveryCode}
            </AppText>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              Fale o código só para o entregador, na hora de receber.
            </AppText>
          </View>
        ) : null}

        {stage === 'canceled' ? (
          <View style={styles.banner}>
            <AppText variant="titleMd">
              {order.canceledBy ? CANCELED_BY[order.canceledBy] : 'Pedido cancelado'}
            </AppText>
            {order.cancelReason ? (
              <AppText variant="bodyMd">Motivo: {order.cancelReason}</AppText>
            ) : null}
            {refundNote(order) ? <AppText variant="bodyMd">{refundNote(order)}</AppText> : null}
          </View>
        ) : (
          <View style={styles.section}>
            {timeline(order).map((step) => (
              <View key={step.label} style={styles.step}>
                <View style={[styles.bullet, step.done && styles.bulletDone]} />
                <AppText
                  variant="bodyMd"
                  color={step.done ? 'onSurface' : 'onSurfaceVariant'}
                  style={styles.grow}
                >
                  {step.label}
                </AppText>
                {step.at ? (
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    {clockTime(step.at)}
                  </AppText>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {stage === 'delivered' ? (
          <View style={styles.card}>
            <AppText variant="titleMd">Bom apetite!</AppText>
            {review ? (
              <AppText variant="bodyMd" color="onSurfaceVariant">
                Você deu {review.storeRating} {review.storeRating === 1 ? 'estrela' : 'estrelas'}{' '}
                para a loja.
              </AppText>
            ) : review === null && canReview(order, now) ? (
              <>
                <AppText variant="bodyMd" color="onSurfaceVariant">
                  Conte como foi: a avaliação ajuda a loja e o entregador.
                </AppText>
                <Button
                  title="Avaliar pedido"
                  onPress={() => router.push({ pathname: '/avaliar/[id]', params: { id } })}
                />
              </>
            ) : null}
          </View>
        ) : null}

        {canOpenIncident(order, now) ? (
          <Button
            title="Abrir ocorrência"
            variant="secondary"
            onPress={() => router.push({ pathname: '/ocorrencia/[id]', params: { id } })}
          />
        ) : null}

        {!isActive(order) ? (
          <>
            <ReorderPanel state={reorderState} />
            <Button
              title="Pedir de novo"
              variant="secondary"
              loading={reorderState.busy === order.id}
              disabled={!!reorderState.busy}
              onPress={() => reorderState.run(order)}
            />
          </>
        ) : null}

        {order.cancellationRequest?.status === 'REJECTED' ? (
          <View style={styles.banner}>
            <AppText variant="titleMd">A loja manteve o pedido</AppText>
            {order.cancellationRequest.decisionNote ? (
              <AppText variant="bodyMd">{order.cancellationRequest.decisionNote}</AppText>
            ) : null}
          </View>
        ) : null}

        {isActive(order) ? (
          <View style={styles.section}>
            <Button
              title="Falar com a loja"
              variant="secondary"
              onPress={() => openChat('store')}
            />
            {hasCourier(order) ? (
              <Button
                title="Falar com o entregador"
                variant="secondary"
                onPress={() => openChat('courier')}
              />
            ) : null}
          </View>
        ) : null}

        <View style={styles.card}>
          {order.items.map((item) => (
            <View key={`${item.productId}-${item.name}`} style={styles.totalRow}>
              <AppText variant="bodyMd" style={styles.grow}>
                {item.quantity}× {item.name}
              </AppText>
              <AppText variant="bodyMd">{formatMoney(item.total)}</AppText>
            </View>
          ))}
          <View style={styles.totalRow}>
            <AppText variant="titleMd">Total</AppText>
            <AppText variant="titleMd">{formatMoney(order.total)}</AppText>
          </View>
        </View>

        {action === 'pending' ? (
          <AppText variant="bodyMd" color="onSurfaceVariant">
            Você pediu o cancelamento. Aguardando a resposta da loja.
          </AppText>
        ) : null}

        {action === 'cancel' || action === 'request' ? (
          cancelOpen ? (
            <View style={styles.card}>
              <AppText variant="titleMd">
                {action === 'cancel' ? 'Cancelar o pedido?' : 'Pedir o cancelamento à loja?'}
              </AppText>
              {action === 'request' ? (
                <AppText variant="bodyMd" color="onSurfaceVariant">
                  A loja já aceitou: ela decide se ainda dá para cancelar.
                </AppText>
              ) : null}
              <View style={styles.chips}>
                {REASONS.map((option) => (
                  <Chip
                    key={option}
                    label={option}
                    role="radio"
                    selected={reason === option}
                    onPress={() => setReason(option)}
                  />
                ))}
              </View>
              <Input
                label="Motivo"
                value={reason}
                onChangeText={setReason}
                maxLength={300}
                error={error}
              />
              <Button
                title={action === 'cancel' ? 'Cancelar pedido' : 'Pedir cancelamento'}
                loading={busy}
                disabled={!reason.trim() || busy}
                onPress={submitCancel}
              />
              <Button title="Voltar" variant="ghost" onPress={() => setCancelOpen(false)} />
            </View>
          ) : (
            <Button
              title={action === 'cancel' ? 'Cancelar pedido' : 'Pedir cancelamento'}
              variant="ghost"
              onPress={() => setCancelOpen(true)}
            />
          )
        ) : null}
      </ScrollView>
    </Screen>
  );
}
