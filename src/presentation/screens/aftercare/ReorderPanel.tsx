import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { reorder } from '@/application/cart/cartSlice';
import { selectAddresses, useAppDispatch, useAppSelector } from '@/application/store';
import type { OrderDetail } from '@/domain/entities/Tracking';
import { AppText, Button } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './AftercareScreens.styles';

type Conflict = { order: OrderDetail; currentStore: string };

/**
 * "Pedir de novo" (RN 5): remonta a sacola e vai para ela. Sacola de outra loja pergunta antes;
 * item esgotado ou preço mudado aparece no aviso da sacola (`notice` na rota).
 */
export function useReorder() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const addresses = useAppSelector(selectAddresses).items;
  const addressId = (addresses.find((a) => a.isDefault) ?? addresses[0])?.id ?? null;
  const [busy, setBusy] = useState<string | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (order: OrderDetail, replace = false) => {
    setBusy(order.id);
    setMessage(null);
    setConflict(null);
    const result = await dispatch(reorder({ order, addressId, replace }));
    setBusy(null);
    if (reorder.rejected.match(result)) {
      setMessage(result.payload?.message ?? 'Não deu para montar a sacola.');
      return;
    }
    const outcome = result.payload;
    if (outcome.status === 'otherStore') {
      setConflict({ order, currentStore: outcome.currentStore });
    } else if (outcome.status === 'nothing') {
      setMessage(outcome.notice ?? 'Nenhum item deste pedido está disponível agora.');
    } else {
      router.push({
        pathname: '/sacola',
        params: outcome.notice ? { notice: outcome.notice } : {},
      });
    }
  };

  return { run, busy, conflict, message, dismiss: () => setConflict(null) };
}

/** Pergunta da sacola de outra loja e mensagens do "Pedir de novo". */
export function ReorderPanel({ state }: { state: ReturnType<typeof useReorder> }) {
  const styles = useThemedStyles(makeStyles);
  if (state.conflict) {
    const { order, currentStore } = state.conflict;
    return (
      <View style={styles.banner} accessibilityLiveRegion="polite">
        <AppText variant="titleMd">Começar uma sacola nova?</AppText>
        <AppText variant="bodyMd">
          Sua sacola tem itens de {currentStore}. Para pedir de novo em{' '}
          {order.storeName ?? 'outra loja'}, ela será esvaziada.
        </AppText>
        <Button title="Esvaziar e pedir de novo" onPress={() => state.run(order, true)} />
        <Button title="Manter a sacola" variant="ghost" onPress={state.dismiss} />
      </View>
    );
  }
  if (state.message) {
    return (
      <View style={styles.banner} accessibilityLiveRegion="polite">
        <AppText variant="bodyMd">{state.message}</AppText>
      </View>
    );
  }
  return null;
}
