import { useLocalSearchParams } from 'expo-router';

import { selectCheckout, useAppSelector } from '@/application/store';
import { AppText, Screen } from '@/presentation/components';

/**
 * Destino do toque numa notificação de pedido (`avia://pedido/{id}`). A tela de verdade
 * (acompanhamento, chat) chega nos cards [MOB] Telas 5/13 e 12/13.
 */
export function OrderPlaceholderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const placed = useAppSelector(selectCheckout).order;
  if (placed?.id === id) {
    return (
      <Screen centered>
        <AppText accessibilityRole="header" variant="headlineLg">
          Pedido enviado
        </AppText>
        <AppText variant="bodyLg" color="onSurfaceVariant">
          {placed.code} · {placed.storeName ?? ''}: agora é com a loja.
          {placed.estimatedMinMinutes != null
            ? ` Chega em ${placed.estimatedMinMinutes}–${placed.estimatedMaxMinutes} min.`
            : ''}
        </AppText>
      </Screen>
    );
  }
  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="headlineLg">
        Pedido
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant">
        Pedido {id}: acompanhamento em construção.
      </AppText>
    </Screen>
  );
}
