import { AppText, Screen } from '@/presentation/components';

/** Aba "Pedidos": o acompanhamento chega nas Telas 5/13. */
export function OrdersTabScreen() {
  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="headlineLg">
        Pedidos
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant">
        Seus pedidos vão aparecer aqui.
      </AppText>
    </Screen>
  );
}
