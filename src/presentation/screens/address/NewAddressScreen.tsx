import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import {
  locateMe,
  placeAt,
  requestCity,
  saveAddress,
  searchPlaces,
} from '@/application/address/addressSlice';
import type { ErrorState } from '@/application/errors';
import {
  selectAddresses,
  selectSession,
  useAppDispatch,
  useAppSelector,
} from '@/application/store';
import { ADDRESS_LABELS, type Address, type GeocodedPlace } from '@/domain/entities/Address';
import { AppMap, AppText, Button, Input, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './NewAddressScreen.styles';

type NotServed = { city: string; state: string };

/**
 * Novo endereço (Figma "Cliente · Novo endereço"): busca ou localização atual, pino no mapa,
 * número, complemento e apelido. Cidade fora da lista de ativas vira o pedido de cidade (RN 3).
 */
/** Lugar já gravado, sem cidade por nome: salva com o `cityId` até o pino mudar. */
const savedPlace = (address: Address): GeocodedPlace => ({
  street: address.street,
  number: address.number,
  district: address.district,
  zipCode: address.zipCode,
  city: '',
  state: '',
  latitude: address.latitude,
  longitude: address.longitude,
  description: '',
});

const isPreset = (label: string | null) =>
  (ADDRESS_LABELS as readonly string[]).includes(label ?? '');

export function NewAddressScreen({ addressId }: { addressId?: string } = {}) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector(selectSession);
  const existing =
    useAppSelector(selectAddresses).items.find((item) => item.id === addressId) ?? null;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodedPlace[]>([]);
  const [place, setPlace] = useState<GeocodedPlace | null>(existing ? savedPlace(existing) : null);
  const [street, setStreet] = useState(existing?.street ?? '');
  const [number, setNumber] = useState(existing?.number ?? '');
  const [district, setDistrict] = useState(existing?.district ?? '');
  const [complement, setComplement] = useState(existing?.complement ?? '');
  const [reference, setReference] = useState(existing?.reference ?? '');
  const [label, setLabel] = useState<string>(
    existing ? (isPreset(existing.label) ? existing.label! : 'Outro') : ADDRESS_LABELS[0],
  );
  const [customLabel, setCustomLabel] = useState(
    existing && !isPreset(existing.label) ? (existing.label ?? '') : '',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);
  const [notServed, setNotServed] = useState<NotServed | null>(null);

  useEffect(() => {
    if (place || query.trim().length < 3) return;
    let active = true;
    const timer = setTimeout(async () => {
      const found = await dispatch(searchPlaces(query)).unwrap();
      if (active) setResults(found);
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [dispatch, place, query]);

  function choose(next: GeocodedPlace) {
    setPlace(next);
    setStreet(next.street);
    setNumber((current) => next.number || current);
    setDistrict(next.district);
    setResults([]);
  }

  async function useMyLocation() {
    setError(null);
    const result = await dispatch(locateMe()).unwrap();
    if (result.status === 'found') choose(result.place);
    else if (result.status === 'denied')
      setError({
        code: 'LOCATION_DENIED',
        message: 'Sem acesso à localização. Busque pelo endereço.',
      });
    else
      setError({
        code: 'NOT_FOUND',
        message: 'Não achamos um endereço aqui. Busque pelo nome da rua.',
      });
  }

  async function movePin([longitude, latitude]: [number, number]) {
    if (!place) return;
    if (Math.abs(place.latitude - latitude) < 1e-6 && Math.abs(place.longitude - longitude) < 1e-6)
      return;
    const found = await dispatch(placeAt({ latitude, longitude })).unwrap();
    setPlace((current) => found ?? (current ? { ...current, latitude, longitude } : current));
  }

  async function save() {
    if (!place) return;
    setBusy(true);
    setError(null);
    const finalLabel = label === 'Outro' ? customLabel.trim() || null : label;
    const result = await dispatch(
      saveAddress({
        id: existing?.id,
        cityId: existing?.cityId,
        draft: {
          label: finalLabel,
          street: street.trim(),
          number: number.trim(),
          complement: complement.trim() || null,
          district: district.trim(),
          zipCode: place.zipCode,
          reference: reference.trim() || null,
          latitude: place.latitude,
          longitude: place.longitude,
        },
        city: place.city,
        state: place.state,
      }),
    );
    setBusy(false);
    if (saveAddress.rejected.match(result)) {
      setError(result.payload ?? null);
      return;
    }
    if (result.payload.status === 'notServed') {
      setNotServed({ city: result.payload.city, state: result.payload.state });
      return;
    }
    if (router.canGoBack()) router.back();
  }

  if (notServed) {
    return (
      <CityNotServed
        {...notServed}
        defaultEmail={user?.email ?? ''}
        name={user?.name ?? ''}
        onOtherAddress={() => {
          setNotServed(null);
          setPlace(null);
          setQuery('');
        }}
        onSubmit={(email) =>
          dispatch(requestCity({ name: user?.name || email, email, ...notServed }))
        }
      />
    );
  }

  const canSave = Boolean(place && street.trim() && number.trim() && district.trim());

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {!place ? (
            <>
              <Input
                label="Buscar endereço"
                placeholder="Rua e número"
                value={query}
                onChangeText={setQuery}
                autoFocus
              />
              <Button title="Usar minha localização" variant="secondary" onPress={useMyLocation} />
              {results.map((result) => (
                <Pressable
                  key={`${result.latitude},${result.longitude},${result.description}`}
                  accessibilityRole="button"
                  onPress={() => choose(result)}
                  style={styles.result}
                >
                  <Ionicons
                    name="location-outline"
                    size={20}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <AppText variant="bodyMd" style={styles.resultText}>
                    {result.description}
                  </AppText>
                </Pressable>
              ))}
            </>
          ) : (
            <>
              <View style={styles.mapBox}>
                <AppMap
                  center={[place.longitude, place.latitude]}
                  zoom={17}
                  onCameraIdle={movePin}
                />
                <View style={styles.pin} pointerEvents="none">
                  <Ionicons name="location" size={36} color={theme.colors.primary} />
                </View>
              </View>
              <View style={styles.hint}>
                <Ionicons
                  name="information-circle-outline"
                  size={20}
                  color={theme.colors.onSurfaceVariant}
                />
                <AppText variant="bodyMd" color="onSurfaceVariant" style={styles.hintText}>
                  Arraste o mapa para o pino ficar na sua porta.
                </AppText>
              </View>
              <View style={styles.row}>
                <View style={styles.grow}>
                  <Input label="Rua" value={street} onChangeText={setStreet} />
                </View>
                <View style={styles.number}>
                  <Input
                    label="Número"
                    value={number}
                    onChangeText={setNumber}
                    keyboardType="numbers-and-punctuation"
                  />
                </View>
              </View>
              <Input label="Bairro" value={district} onChangeText={setDistrict} />
              <Input
                label="Complemento"
                placeholder="Apto, bloco, casa dos fundos"
                value={complement}
                onChangeText={setComplement}
              />
              <Input
                label="Ponto de referência"
                placeholder="Portão azul, ao lado da padaria"
                value={reference}
                onChangeText={setReference}
              />
              <View style={styles.chips} accessibilityRole="radiogroup">
                {[...ADDRESS_LABELS, 'Outro'].map((option) => {
                  const selected = option === label;
                  return (
                    <Pressable
                      key={option}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => setLabel(option)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <AppText variant="labelMd" color={selected ? 'onPrimary' : 'onSurface'}>
                        {selected ? '✓ ' : ''}
                        {option}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
              {label === 'Outro' && (
                <Input
                  label="Nome do endereço"
                  placeholder="Casa da mãe"
                  value={customLabel}
                  onChangeText={setCustomLabel}
                />
              )}
              <Button title="Trocar endereço" variant="ghost" onPress={() => setPlace(null)} />
            </>
          )}
          {error ? (
            <AppText color="error" accessibilityRole="alert">
              {error.message}
            </AppText>
          ) : null}
        </ScrollView>
        {place && (
          <Button title="Salvar endereço" disabled={!canSave} loading={busy} onPress={save} />
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

function CityNotServed({
  city,
  defaultEmail,
  onOtherAddress,
  onSubmit,
}: NotServed & {
  defaultEmail: string;
  name: string;
  onOtherAddress: () => void;
  onSubmit: (email: string) => Promise<unknown>;
}) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const [email, setEmail] = useState(defaultEmail);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  return (
    <Screen>
      <View style={styles.notServed}>
        <View style={styles.badge}>
          <Ionicons name="bag-handle-outline" size={28} color={theme.colors.onTangerineTint} />
        </View>
        <AppText accessibilityRole="header" variant="titleLg" style={styles.centered}>
          Ainda não chegamos em {city}
        </AppText>
        {sent ? (
          <AppText variant="bodyLg" color="onSurfaceVariant" style={styles.centered}>
            Pedido anotado! Avisamos por e-mail quando a AVIA começar a entregar aí.
          </AppText>
        ) : (
          <>
            <AppText variant="bodyLg" color="onSurfaceVariant" style={styles.centered}>
              Deixe seu e-mail e avisamos quando a AVIA começar a entregar na sua cidade.
            </AppText>
            <View style={styles.full}>
              <Input
                label="Seu e-mail"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
            </View>
            <Button
              title="Quero a AVIA aqui"
              variant="ghost"
              disabled={!valid}
              loading={busy}
              onPress={async () => {
                setBusy(true);
                await onSubmit(email.trim());
                setBusy(false);
                setSent(true);
              }}
            />
          </>
        )}
        <Button title="Usar outro endereço" variant="ghost" onPress={onOtherAddress} />
      </View>
    </Screen>
  );
}
