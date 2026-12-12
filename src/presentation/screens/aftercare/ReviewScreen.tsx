import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { loadReview, submitReview } from '@/application/aftercare/aftercareSlice';
import {
  selectAftercare,
  selectTracking,
  useAppDispatch,
  useAppSelector,
} from '@/application/store';
import { loadOrderDetail } from '@/application/tracking/trackingSlice';
import {
  canReview,
  MAX_COMMENT,
  ratesCourier,
  reasonsFor,
  reviewComment,
} from '@/domain/entities/Aftercare';
import { AppText, Button, Chip, Input, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './AftercareScreens.styles';

function Stars({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange?: (value: number) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <AppText variant="titleMd">{label}</AppText>
      <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityLabel={`${n} ${n === 1 ? 'estrela' : 'estrelas'} para ${label.toLowerCase()}`}
            accessibilityState={{ checked: value === n, disabled: !onChange }}
            disabled={!onChange}
            onPress={() => onChange?.(n)}
            style={styles.star}
          >
            <AppText variant="headlineMd" color={n <= value ? 'primary' : 'outline'}>
              {n <= value ? '★' : '☆'}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Avaliação (Figma F1, RN 11): loja e entregador separados, motivos e comentário. */
export function ReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const order = useAppSelector(selectTracking).orders[id];
  const reviews = useAppSelector(selectAftercare).reviews;
  const existing = reviews[id];
  const [store, setStore] = useState(0);
  const [courier, setCourier] = useState(0);
  const [reasons, setReasons] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Hora de abertura da tela: o prazo (48 h / 7 dias) não muda enquanto ela está aberta.
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    dispatch(loadOrderDetail(id));
    dispatch(loadReview(id));
  }, [dispatch, id]);

  if (!order || existing === undefined) {
    return (
      <Screen centered>
        <ActivityIndicator color={theme.colors.primary} accessibilityLabel="Carregando" />
      </Screen>
    );
  }

  if (existing) {
    return (
      <Screen>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <AppText accessibilityRole="header" variant="headlineMd">
            Você já avaliou este pedido
          </AppText>
          <Stars label="Loja" value={existing.storeRating} />
          {existing.courierRating ? (
            <Stars label="Entregador" value={existing.courierRating} />
          ) : null}
          {existing.comment ? <AppText variant="bodyLg">{existing.comment}</AppText> : null}
          {existing.storeReply ? (
            <View style={styles.card}>
              <AppText variant="labelLg">Resposta da loja</AppText>
              <AppText variant="bodyMd">{existing.storeReply}</AppText>
            </View>
          ) : null}
          <Button title="Voltar" variant="ghost" onPress={() => router.back()} />
        </ScrollView>
      </Screen>
    );
  }

  if (!canReview(order, openedAt)) {
    return (
      <Screen centered>
        <AppText variant="bodyLg">
          {order.status === 'DELIVERED'
            ? 'O prazo para avaliar este pedido acabou (7 dias depois da entrega).'
            : 'Dá para avaliar depois que o pedido for entregue.'}
        </AppText>
      </Screen>
    );
  }

  const toggle = (reason: string) =>
    setReasons((current) =>
      current.includes(reason) ? current.filter((r) => r !== reason) : [...current, reason],
    );

  const rateStore = (value: number) => {
    // Mudou de bom para ruim (ou o contrário): os motivos da outra faixa não valem mais.
    if (value >= 4 !== store >= 4) setReasons([]);
    setStore(value);
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    const result = await dispatch(
      submitReview({
        orderId: id,
        draft: {
          storeRating: store,
          courierRating: ratesCourier(order) && courier > 0 ? courier : null,
          comment: reviewComment(reasons, text),
        },
      }),
    );
    setBusy(false);
    if (submitReview.rejected.match(result)) {
      setError(result.payload?.message ?? 'Não deu para enviar a avaliação.');
    }
  };

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.section}>
          <AppText accessibilityRole="header" variant="headlineMd">
            Como foi o pedido?
          </AppText>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {order.code} · {order.storeName ?? 'Loja'}
          </AppText>
        </View>
        <Stars label="Loja" value={store} onChange={rateStore} />
        {store > 0 ? (
          <View style={styles.chips}>
            {reasonsFor(store).map((reason) => (
              <Chip
                key={reason}
                label={reason}
                role="checkbox"
                selected={reasons.includes(reason)}
                onPress={() => toggle(reason)}
              />
            ))}
          </View>
        ) : null}
        {ratesCourier(order) ? (
          <Stars label="Entregador" value={courier} onChange={setCourier} />
        ) : null}
        <Input
          label="Comentário (opcional)"
          value={text}
          onChangeText={setText}
          maxLength={MAX_COMMENT}
          multiline
        />
        {error ? (
          <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        <Button
          title="Enviar avaliação"
          loading={busy}
          disabled={store === 0 || busy}
          onPress={send}
        />
      </ScrollView>
    </Screen>
  );
}
