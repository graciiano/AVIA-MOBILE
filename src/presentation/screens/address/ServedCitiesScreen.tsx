import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { loadCities } from '@/application/address/addressSlice';
import type { ErrorState } from '@/application/errors';
import { selectAddresses, useAppDispatch, useAppSelector } from '@/application/store';
import { findCities, servedStates, ufName } from '@/domain/entities/ServedCities';
import { AppText, Button, Chip, Input, ListSkeleton, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './ServedCitiesScreen.styles';

/**
 * Cidades atendidas (Figma "B4 · Cidades atendidas", RN 3 v0.4): escolhe a UF e vê as cidades
 * ativas dela, com busca por nome. Tocar numa cidade abre o endereço digitado com ela escolhida.
 */
export function ServedCitiesScreen() {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { cities } = useAppSelector(selectAddresses);
  const [uf, setUf] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<ErrorState | null>(null);

  /** Carrega as cidades; a falha vira mensagem com "Tentar de novo". */
  const load = useCallback(
    () =>
      dispatch(loadCities()).then((result) => {
        if (loadCities.rejected.match(result))
          setError(
            result.payload ?? { code: 'UNKNOWN', message: 'Não deu para carregar as cidades.' },
          );
      }),
    [dispatch],
  );

  useEffect(() => {
    let active = true;
    void dispatch(loadCities()).then((result) => {
      if (active && loadCities.rejected.match(result))
        setError(
          result.payload ?? { code: 'UNKNOWN', message: 'Não deu para carregar as cidades.' },
        );
    });
    return () => {
      active = false;
    };
  }, [dispatch]);

  const states = servedStates(cities ?? []);
  const selected = uf ?? (states.length === 1 ? states[0]!.uf : null);
  const searching = query.trim().length > 0;
  const shown = selected || searching ? findCities(cities ?? [], selected, query) : [];

  function emptyText() {
    if (!selected && !searching) return 'Escolha um estado para ver as cidades.';
    const where = selected ? ` em ${ufName(selected)}` : '';
    return `Nenhuma cidade com esse nome${where}. Não achou a sua? No cadastro de endereço, avise que quer a AVIA aí.`;
  }

  if (error)
    return (
      <Screen>
        <AppText accessibilityRole="alert" color="error">
          {error.message}
        </AppText>
        <Button
          title="Tentar de novo"
          variant="secondary"
          onPress={() => {
            setError(null);
            void load();
          }}
        />
      </Screen>
    );

  if (!cities)
    return (
      <Screen>
        <ListSkeleton />
      </Screen>
    );

  return (
    <Screen>
      <FlatList
        showsVerticalScrollIndicator={false}
        data={shown}
        keyExtractor={(city) => city.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              Escolha o estado para ver onde a AVIA já entrega.
            </AppText>
            <View style={styles.chips}>
              {states.map((state) => (
                <Chip
                  key={state.uf}
                  role="radio"
                  label={`${state.uf} · ${state.count}`}
                  selected={state.uf === selected}
                  onPress={() => setUf(state.uf === selected ? null : state.uf)}
                />
              ))}
            </View>
            <Input
              label="Buscar cidade"
              placeholder="Nome da cidade"
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
            />
            {selected ? (
              <AppText accessibilityRole="header" variant="titleMd">
                {ufName(selected)}
              </AppText>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {emptyText()}
          </AppText>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.name} - ${item.state}`}
            accessibilityHint="Cadastra um endereço nesta cidade"
            onPress={() =>
              router.push({ pathname: '/enderecos/novo', params: { cidade: item.id } })
            }
            style={styles.row}
          >
            <Ionicons name="location-outline" size={24} color={theme.colors.onSurface} />
            <View style={styles.rowText}>
              <AppText variant="titleMd">{item.name}</AppText>
              <AppText variant="bodyMd" color="onSurfaceVariant">
                {item.state} · toque para cadastrar um endereço aqui
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.onSurfaceVariant} />
          </Pressable>
        )}
      />
      <View style={styles.footer}>
        <Button
          title="Digitar meu endereço"
          variant="secondary"
          onPress={() => router.push('/enderecos/novo')}
        />
      </View>
    </Screen>
  );
}
