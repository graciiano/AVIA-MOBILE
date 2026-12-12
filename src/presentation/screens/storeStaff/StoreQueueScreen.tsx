import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { modeCleared, signOut } from '@/application/session/sessionSlice';
import {
  loadOperation,
  pauseStore,
  resumeStore,
} from '@/application/storeStaff/storeOperationSlice';
import {
  acceptOrder,
  handOverOrder,
  loadMemberships,
  loadStoreOrders,
  markReady,
  rejectOrder,
  stopAlert,
  storeChosen,
  storeNotice,
  syncAlert,
  watchStoreOrders,
} from '@/application/storeStaff/storeOrdersSlice';
import {
  selectConnectivity,
  selectSession,
  selectStoreOperation,
  selectStoreOrders,
  useAppDispatch,
  useAppSelector,
} from '@/application/store';
import { availableModes } from '@/domain/entities/AppMode';
import { PAYMENT_LABELS, type PaymentMethod } from '@/domain/entities/Order';
import {
  acceptSecondsLeft,
  formatCountdown,
  itemsSummary,
  needsAlert,
  ordersInTab,
  QUEUE_TABS,
  REJECT_REASONS,
  STAFF_STATUS_LABELS,
  type QueueTab,
  type StaffOrder,
} from '@/domain/entities/StaffOrder';
import { formatMoney } from '@/domain/entities/Store';
import { PAUSE_DURATIONS, PAUSE_REASONS, pauseLabel } from '@/domain/entities/StoreOperation';
import { AppText, Button, Chip, Input, ListSkeleton, Screen } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { PushPrimerCard } from '../push/PushPrimerCard';
import { makeStyles } from './StoreStaff.styles';

const paymentLabel = (method: string) => PAYMENT_LABELS[method as PaymentMethod] ?? method;

/**
 * Início da loja no celular (Telas 12/13): seletor de loja, fila em tempo real por abas (H1),
 * alerta contínuo enquanto houver pedido novo (H2) e o detalhe com as ações (H3 a H5).
 */
export function StoreQueueScreen() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const queue = useAppSelector(selectStoreOrders);
  const { reconnects } = useAppSelector(selectConnectivity);
  const { user } = useAppSelector(selectSession);
  const [tab, setTab] = useState<QueueTab>('new');
  const [openId, setOpenId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const canSwitch = user ? availableModes(user.roles).length > 1 : false;
  const { storeId, orders } = queue;
  const alerting = needsAlert(orders);

  useEffect(() => {
    dispatch(loadMemberships());
  }, [dispatch]);

  useEffect(() => {
    if (!storeId) return;
    dispatch(loadStoreOrders());
    dispatch(loadOperation());
    return dispatch(watchStoreOrders(storeId));
  }, [dispatch, storeId, reconnects]);

  // RN 13: toca enquanto houver pedido esperando aceite; para ao sair da tela.
  useEffect(() => {
    void dispatch(syncAlert());
  }, [dispatch, alerting]);
  useEffect(
    () => () => {
      void dispatch(stopAlert());
    },
    [dispatch],
  );

  const paused = useAppSelector(selectStoreOperation).operation?.paused ?? false;
  useEffect(() => {
    if (!alerting && !paused) return;
    const timer = setInterval(() => setNow(Date.now()), alerting ? 1000 : 30_000);
    return () => clearInterval(timer);
  }, [alerting, paused]);

  if (queue.membershipsStatus === 'idle' || queue.membershipsStatus === 'loading') {
    return (
      <Screen>
        <ListSkeleton rows={3} label="Carregando lojas" />
      </Screen>
    );
  }

  const footer = (
    <>
      <PushPrimerCard />
      {canSwitch ? (
        <Button title="Trocar modo" variant="ghost" onPress={() => dispatch(modeCleared())} />
      ) : null}
      <Button title="Sair" variant="ghost" onPress={() => dispatch(signOut())} />
    </>
  );

  if (!storeId) {
    return (
      <Screen>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <AppText accessibilityRole="header" variant="headlineLg">
            {queue.memberships.length ? 'Qual loja?' : 'Nenhuma loja'}
          </AppText>
          {queue.memberships.length === 0 ? (
            <AppText variant="bodyLg" color="onSurfaceVariant">
              Sua conta ainda não opera nenhuma loja. Peça ao dono um convite de atendente.
            </AppText>
          ) : (
            queue.memberships.map((membership) => (
              <Button
                key={membership.storeId}
                title={membership.tradeName}
                variant="secondary"
                onPress={() => dispatch(storeChosen(membership.storeId))}
              />
            ))
          )}
          {footer}
        </ScrollView>
      </Screen>
    );
  }

  const store = queue.memberships.find((membership) => membership.storeId === storeId);
  const visible = ordersInTab(orders, tab);
  const open = orders.find((order) => order.id === openId) ?? null;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <AppText accessibilityRole="header" variant="headlineLg">
            {store?.tradeName ?? 'Pedidos'}
          </AppText>
          {queue.memberships.length > 1 ? (
            <Button
              title="Trocar loja"
              variant="ghost"
              onPress={() => dispatch(storeChosen(null))}
            />
          ) : null}
        </View>

        <OperationCard now={now} />

        {alerting ? (
          <View style={styles.alert} accessibilityRole="alert" accessibilityLiveRegion="assertive">
            <AppText variant="titleMd" color="onPrimaryContainer">
              🔔 Pedido novo esperando aceite
            </AppText>
            <AppText variant="bodyMd" color="onPrimaryContainer">
              O alerta toca até alguém aceitar ou recusar.
            </AppText>
          </View>
        ) : null}

        {queue.notice ? (
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Toque para fechar o aviso"
            onPress={() => dispatch(storeNotice(null))}
            style={styles.card}
          >
            <AppText variant="bodyMd">{queue.notice}</AppText>
          </Pressable>
        ) : null}

        <View style={styles.chips} accessibilityRole="tablist">
          {QUEUE_TABS.map((option) => (
            <Chip
              key={option.id}
              label={`${option.label} (${ordersInTab(orders, option.id).length})`}
              selected={option.id === tab}
              role="radio"
              onPress={() => setTab(option.id)}
            />
          ))}
        </View>

        {queue.error && !open ? (
          <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
            {queue.error.message}
          </AppText>
        ) : null}

        {queue.status === 'loading' ? (
          <ListSkeleton rows={2} label="Carregando pedidos" />
        ) : visible.length === 0 ? (
          <AppText variant="bodyMd" color="onSurfaceVariant">
            Nenhum pedido aqui.
          </AppText>
        ) : (
          visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              now={now}
              busy={queue.busyOrderId === order.id}
              onOpen={() => setOpenId(order.id)}
            />
          ))
        )}

        {footer}
      </ScrollView>

      {open ? <OrderDetail order={open} onClose={() => setOpenId(null)} /> : null}
    </Screen>
  );
}

/** H6/H7: pausar com motivo e duração, faixa de pausada com "Retomar" e atalho para esgotados. */
function OperationCard({ now }: { now: number }) {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { operation, operationBusy, error } = useAppSelector(selectStoreOperation);
  const [choosing, setChoosing] = useState(false);
  const [reason, setReason] = useState<string>(PAUSE_REASONS[0]);
  const [other, setOther] = useState('');
  const [minutes, setMinutes] = useState<number | null>(30);
  const finalReason = reason === 'Outro' ? other.trim() : reason;

  return (
    <View style={styles.section}>
      {operation?.paused ? (
        <View style={styles.alert} accessibilityRole="alert">
          <AppText variant="titleMd" color="onPrimaryContainer">
            Loja pausada
          </AppText>
          <AppText variant="bodyMd" color="onPrimaryContainer">
            {pauseLabel(operation, now)}
            {operation.pauseReason ? ` · ${operation.pauseReason}` : ''}
          </AppText>
          <Button
            title="Retomar pedidos"
            loading={operationBusy}
            onPress={() => dispatch(resumeStore())}
          />
        </View>
      ) : operation && !operation.open ? (
        <AppText variant="bodyMd" color="onSurfaceVariant">
          Fora do horário: a loja não está recebendo pedidos agora.
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
          {error.message}
        </AppText>
      ) : null}
      <View style={styles.chips}>
        {operation && !operation.paused ? (
          <Button title="Pausar loja" variant="secondary" onPress={() => setChoosing(true)} />
        ) : null}
        <Button
          title="Esgotados"
          variant="secondary"
          onPress={() => router.push('/loja-esgotados')}
        />
      </View>

      {choosing ? (
        <Modal visible animationType="slide" onRequestClose={() => setChoosing(false)}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            style={styles.sheet}
            contentContainerStyle={styles.content}
          >
            <AppText accessibilityRole="header" variant="headlineMd">
              Pausar pedidos
            </AppText>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              A loja some da vitrine dos clientes enquanto estiver pausada. Os pedidos em andamento
              continuam.
            </AppText>
            <AppText variant="titleMd">Motivo</AppText>
            <View style={styles.chips}>
              {PAUSE_REASONS.map((option) => (
                <Chip
                  key={option}
                  role="radio"
                  label={option}
                  selected={reason === option}
                  onPress={() => setReason(option)}
                />
              ))}
            </View>
            {reason === 'Outro' ? (
              <Input label="Qual o motivo?" value={other} onChangeText={setOther} maxLength={200} />
            ) : null}
            <AppText variant="titleMd">Por quanto tempo</AppText>
            <View style={styles.chips}>
              {PAUSE_DURATIONS.map((option) => (
                <Chip
                  key={option.label}
                  role="radio"
                  label={option.label}
                  selected={minutes === option.minutes}
                  onPress={() => setMinutes(option.minutes)}
                />
              ))}
            </View>
            <Button
              title="Pausar agora"
              disabled={!finalReason}
              loading={operationBusy}
              onPress={async () => {
                const result = await dispatch(pauseStore({ reason: finalReason, minutes }));
                if (pauseStore.fulfilled.match(result)) setChoosing(false);
              }}
            />
            <Button title="Cancelar" variant="ghost" onPress={() => setChoosing(false)} />
          </ScrollView>
        </Modal>
      ) : null}
    </View>
  );
}

function OrderCard({
  order,
  now,
  busy,
  onOpen,
}: {
  order: StaffOrder;
  now: number;
  busy: boolean;
  onOpen: () => void;
}) {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const isNew = order.status === 'AWAITING_ACCEPTANCE';
  const left = acceptSecondsLeft(order, now);

  return (
    <View style={[styles.card, isNew && styles.urgent]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Pedido ${order.code}, ver detalhes`}
        onPress={onOpen}
        style={styles.section}
      >
        <View style={styles.row}>
          <AppText variant="titleMd">{order.code}</AppText>
          <AppText variant="monoLg">{formatMoney(order.total)}</AppText>
        </View>
        <AppText variant="labelMd" color="onSurfaceVariant">
          {order.type === 'PICKUP' ? 'Retirada' : 'Entrega'} ·{' '}
          {STAFF_STATUS_LABELS[order.status] ?? order.status}
        </AppText>
        <AppText variant="bodyMd">{itemsSummary(order)}</AppText>
        {isNew ? (
          <AppText
            variant="labelLg"
            color="primary"
            accessibilityLabel={`Aceite em ${formatCountdown(left)}`}
          >
            Aceite em {formatCountdown(left)}
          </AppText>
        ) : null}
      </Pressable>
      {isNew ? (
        <Button
          title="Aceitar"
          loading={busy}
          onPress={() => dispatch(acceptOrder({ orderId: order.id }))}
        />
      ) : null}
    </View>
  );
}

/** H3 · Detalhe, com H4 (recusar com motivo) e H5 (pronto, cliente retirou). */
function OrderDetail({ order, onClose }: { order: StaffOrder; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { busyOrderId, error } = useAppSelector(selectStoreOrders);
  const busy = busyOrderId === order.id;
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const finalReason = reason === 'Outro' ? other.trim() : reason;
  const address = order.deliveryAddress;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.sheet}
        contentContainerStyle={styles.content}
      >
        <View style={styles.row}>
          <AppText accessibilityRole="header" variant="headlineMd">
            Pedido {order.code}
          </AppText>
          <Button title="Fechar" variant="ghost" onPress={onClose} />
        </View>
        <AppText variant="labelLg" color="onSurfaceVariant">
          {order.type === 'PICKUP' ? 'Retirada no balcão' : 'Entrega'} ·{' '}
          {STAFF_STATUS_LABELS[order.status] ?? order.status}
        </AppText>

        <View style={styles.card}>
          {order.items.map((item, index) => (
            <View key={`${item.name}-${index}`} style={styles.section}>
              <View style={styles.row}>
                <AppText variant="bodyLg">
                  {item.quantity}× {item.name}
                </AppText>
                <AppText variant="monoSm">{formatMoney(item.total)}</AppText>
              </View>
              {item.options.map((option, optionIndex) => (
                <AppText
                  key={`${option.name}-${optionIndex}`}
                  variant="bodyMd"
                  color="onSurfaceVariant"
                  style={styles.option}
                >
                  {option.groupName}: {option.quantity > 1 ? `${option.quantity}× ` : ''}
                  {option.name}
                </AppText>
              ))}
              {item.notes ? (
                <AppText variant="bodyMd" style={styles.option}>
                  Obs.: {item.notes}
                </AppText>
              ) : null}
            </View>
          ))}
          {order.notes ? <AppText variant="bodyMd">Observação: {order.notes}</AppText> : null}
        </View>

        <View style={styles.card}>
          {order.customerName ? <AppText variant="titleMd">{order.customerName}</AppText> : null}
          {order.customerPhone ? (
            <AppText variant="bodyMd" color="onSurfaceVariant">
              Telefone {order.customerPhone}. Para falar com o cliente, use o chat do pedido.
            </AppText>
          ) : null}
          {address ? (
            <AppText variant="bodyMd">
              {[
                [address.street, address.number].filter(Boolean).join(', '),
                address.complement,
                address.district,
              ]
                .filter(Boolean)
                .join(' · ')}
            </AppText>
          ) : null}
          <View style={styles.row}>
            <AppText variant="bodyMd">{paymentLabel(order.paymentMethod)}</AppText>
            <AppText variant="monoLg">{formatMoney(order.total)}</AppText>
          </View>
          {order.changeFor !== null ? (
            <AppText variant="bodyMd">
              Troco para {formatMoney(order.changeFor)} (levar{' '}
              {formatMoney(Math.max(0, order.changeFor - order.total))})
            </AppText>
          ) : null}
        </View>

        {error ? (
          <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
            {error.message}
          </AppText>
        ) : null}

        {order.status === 'AWAITING_ACCEPTANCE' && !rejecting ? (
          <>
            <Button
              title="Aceitar pedido"
              loading={busy}
              onPress={() => dispatch(acceptOrder({ orderId: order.id }))}
            />
            <Button title="Recusar" variant="secondary" onPress={() => setRejecting(true)} />
          </>
        ) : null}

        {order.status === 'AWAITING_ACCEPTANCE' && rejecting ? (
          <View style={styles.card}>
            <AppText variant="titleMd">Por que recusar?</AppText>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              O cliente vê o motivo e recebe o dinheiro de volta.
            </AppText>
            <View style={styles.chips}>
              {[...REJECT_REASONS, 'Outro'].map((option) => (
                <Chip
                  key={option}
                  label={option}
                  selected={reason === option}
                  onPress={() => setReason(option)}
                />
              ))}
            </View>
            {reason === 'Outro' ? (
              <Input label="Motivo" value={other} onChangeText={setOther} maxLength={200} />
            ) : null}
            <Button
              title="Confirmar recusa"
              variant="secondary"
              disabled={!finalReason}
              loading={busy}
              onPress={async () => {
                if (!finalReason) return;
                const result = await dispatch(
                  rejectOrder({ orderId: order.id, reason: finalReason }),
                );
                if (rejectOrder.fulfilled.match(result)) onClose();
              }}
            />
            <Button title="Voltar" variant="ghost" onPress={() => setRejecting(false)} />
          </View>
        ) : null}

        {order.status === 'PREPARING' ? (
          <Button
            title="Pedido pronto"
            loading={busy}
            onPress={() => dispatch(markReady({ orderId: order.id }))}
          />
        ) : null}

        {order.status === 'AWAITING_PICKUP' ? (
          <Button
            title="Cliente retirou"
            loading={busy}
            onPress={async () => {
              const result = await dispatch(handOverOrder({ orderId: order.id }));
              if (handOverOrder.fulfilled.match(result)) onClose();
            }}
          />
        ) : null}

        {order.status === 'READY' ||
        order.status === 'AWAITING_COURIER' ||
        order.status === 'COURIER_TO_STORE' ? (
          <AppText variant="bodyMd" color="onSurfaceVariant">
            O entregador confirma a retirada no app dele.
          </AppText>
        ) : null}
      </ScrollView>
    </Modal>
  );
}
