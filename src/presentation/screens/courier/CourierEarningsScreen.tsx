import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { loadEarnings } from '@/application/courier/earningsSlice';
import { selectEarnings, useAppDispatch, useAppSelector } from '@/application/store';
import {
  entryLabel,
  inPeriod,
  PERIOD_LABELS,
  summarize,
  type EarningsPeriod,
} from '@/domain/entities/Earnings';
import { formatMoney } from '@/domain/entities/Store';
import { AppText, Button, Chip, ListSkeleton, Screen } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './CourierScreens.styles';

const PERIODS: EarningsPeriod[] = ['today', 'week', 'month'];

const signed = (value: number) => `${value < 0 ? '−' : '+'} ${formatMoney(Math.abs(value))}`;

const when = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

/**
 * G12 · Ganhos e extrato (RN 8): totais de hoje, da semana e do mês, lançamentos (corrida,
 * gorjeta, ajuste) e o saldo do dinheiro recebido dos clientes a acertar com a AVIA.
 */
export function CourierEarningsScreen() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const earnings = useAppSelector(selectEarnings);
  const [period, setPeriod] = useState<EarningsPeriod>('today');
  const [now, setNow] = useState(() => Date.now());
  const refresh = () => {
    setNow(Date.now());
    void dispatch(loadEarnings());
  };

  useEffect(() => {
    dispatch(loadEarnings());
  }, [dispatch]);

  if (earnings.status === 'idle' || earnings.status === 'loading') {
    return (
      <Screen>
        <ListSkeleton rows={4} label="Carregando ganhos" />
      </Screen>
    );
  }

  if (earnings.status === 'error') {
    return (
      <Screen>
        <View style={styles.content}>
          <AppText variant="bodyLg">
            {earnings.error?.message ?? 'Não deu para carregar seus ganhos.'}
          </AppText>
          <Button title="Tentar de novo" onPress={() => dispatch(loadEarnings())} />
        </View>
      </Screen>
    );
  }

  const entries = inPeriod(earnings.entries, period, now);
  const summary = summarize(entries);
  const owes = earnings.balance < 0;

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={earnings.status === 'refreshing'} onRefresh={refresh} />
        }
      >
        <View style={styles.chips} accessibilityRole="tablist">
          {PERIODS.map((option) => (
            <Chip
              key={option}
              label={PERIOD_LABELS[option]}
              selected={option === period}
              role="radio"
              onPress={() => setPeriod(option)}
            />
          ))}
        </View>

        <View style={styles.card}>
          <AppText variant="labelLg" color="onSurfaceVariant">
            Ganhos · {PERIOD_LABELS[period]}
          </AppText>
          <AppText
            variant="displayLg"
            accessibilityLabel={`Ganhos: ${formatMoney(summary.earned)}`}
          >
            {formatMoney(summary.earned)}
          </AppText>
          <View style={styles.row}>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              {summary.rides === 1 ? '1 corrida' : `${summary.rides} corridas`}
            </AppText>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              Gorjetas {formatMoney(summary.tips)}
            </AppText>
          </View>
          {summary.cashCollected > 0 ? (
            <AppText variant="bodyMd" color="onSurfaceVariant">
              Recebido em dinheiro: {formatMoney(summary.cashCollected)}
            </AppText>
          ) : null}
        </View>

        <View style={styles.card}>
          <AppText variant="labelLg" color="onSurfaceVariant">
            {owes ? 'A repassar à AVIA' : 'A receber'}
          </AppText>
          <AppText variant="monoLg">{formatMoney(Math.abs(earnings.balance))}</AppText>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {owes
              ? 'O dinheiro que você recebeu dos clientes passou do que você tem a receber. O acerto é descontado no próximo fechamento ou combinado com o suporte.'
              : 'Corridas e gorjetas menos o dinheiro recebido dos clientes. A gorjeta é toda sua. O repasse sai no fechamento semanal.'}
          </AppText>
        </View>

        <View style={styles.section}>
          <AppText accessibilityRole="header" variant="titleMd">
            Lançamentos
          </AppText>
          {entries.length === 0 ? (
            <AppText variant="bodyMd" color="onSurfaceVariant">
              Nada neste período.
            </AppText>
          ) : (
            entries.map((entry) => (
              <View key={entry.id} style={styles.docRow}>
                <View style={styles.grow}>
                  <AppText variant="bodyLg">{entryLabel(entry.type)}</AppText>
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    {entry.description} · {when(entry.createdAt)}
                  </AppText>
                </View>
                <AppText variant="monoSm" color={entry.amount < 0 ? 'error' : undefined}>
                  {signed(entry.amount)}
                </AppText>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
