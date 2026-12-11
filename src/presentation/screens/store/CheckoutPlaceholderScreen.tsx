import { AppText, Screen } from '@/presentation/components';

/** Checkout: chega nas Telas 4/13 (endereço, pagamento, cupom e gorjeta). */
export function CheckoutPlaceholderScreen() {
  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="headlineLg">
        Pagamento
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant">
        O checkout está em construção.
      </AppText>
    </Screen>
  );
}
