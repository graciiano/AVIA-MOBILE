import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { loadCities } from '@/application/address/addressSlice';
import { saveCourier } from '@/application/courier/courierSlice';
import {
  selectAddresses,
  selectSession,
  useAppDispatch,
  useAppSelector,
} from '@/application/store';
import {
  draftFrom,
  isMotorized,
  maskCpf,
  PIX_KEY_LABELS,
  validateDraft,
  VEHICLE_LABELS,
  type Courier,
  type CourierDraft,
  type DraftErrors,
  type PixKeyType,
  type VehicleType,
} from '@/domain/entities/Courier';
import { AppText, Button, Chip, Input } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './CourierScreens.styles';

const VEHICLES = Object.keys(VEHICLE_LABELS) as VehicleType[];
const PIX_TYPES = Object.keys(PIX_KEY_LABELS) as PixKeyType[];

const emptyDraft: CourierDraft = {
  cityId: '',
  cpf: '',
  vehicleType: 'MOTORCYCLE',
  vehiclePlate: '',
  cnhNumber: '',
  pixKeyType: 'CPF',
  pixKey: '',
};

/**
 * G1 · Dados do entregador: cidade, CPF, veículo (placa e CNH para moto e carro) e chave Pix.
 * Com `courier`, corrige os dados de um cadastro reprovado (o CPF não muda).
 */
export function CourierForm({
  courier,
  submitLabel,
  onSaved,
}: {
  courier?: Courier | null;
  submitLabel: string;
  onSaved: (courier: Courier) => void;
}) {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { user } = useAppSelector(selectSession);
  const { cities } = useAppSelector(selectAddresses);
  const [draft, setDraft] = useState<CourierDraft>(() =>
    courier ? draftFrom(courier) : emptyDraft,
  );
  const [errors, setErrors] = useState<DraftErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editing = !!courier;

  useEffect(() => {
    dispatch(loadCities());
  }, [dispatch]);

  const change = <K extends keyof CourierDraft>(key: K, value: CourierDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = async () => {
    const found = validateDraft(draft);
    // O CPF já gravado não volta da API e não muda aqui.
    if (editing) delete found.cpf;
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setApiError(null);
    const result = await dispatch(saveCourier(draft));
    setSaving(false);
    if (saveCourier.rejected.match(result)) {
      setApiError(result.payload?.message ?? 'Não deu para salvar.');
      return;
    }
    onSaved(result.payload);
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.section}>
        <AppText accessibilityRole="header" variant="headlineMd">
          {editing ? 'Corrigir dados' : 'Quero entregar com a AVIA'}
        </AppText>
        {user ? (
          <AppText variant="bodyMd" color="onSurfaceVariant">
            Cadastro no nome de {user.name}.
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="titleMd">Cidade onde vai entregar</AppText>
        <View style={styles.chips}>
          {(cities ?? []).map((city) => (
            <Chip
              key={city.id}
              role="radio"
              label={`${city.name}/${city.state}`}
              selected={draft.cityId === city.id}
              onPress={() => change('cityId', city.id)}
            />
          ))}
        </View>
        {errors.cityId ? <ErrorText text={errors.cityId} /> : null}
      </View>

      {editing ? null : (
        <Input
          label="Seu CPF"
          value={draft.cpf}
          onChangeText={(text) => change('cpf', maskCpf(text))}
          keyboardType="number-pad"
          error={errors.cpf}
        />
      )}

      <View style={styles.section}>
        <AppText variant="titleMd">Veículo</AppText>
        <View style={styles.chips}>
          {VEHICLES.map((vehicle) => (
            <Chip
              key={vehicle}
              role="radio"
              label={VEHICLE_LABELS[vehicle]}
              selected={draft.vehicleType === vehicle}
              onPress={() => change('vehicleType', vehicle)}
            />
          ))}
        </View>
      </View>

      {isMotorized(draft.vehicleType) ? (
        <>
          <Input
            label="Placa"
            value={draft.vehiclePlate}
            onChangeText={(text) => change('vehiclePlate', text.toUpperCase())}
            autoCapitalize="characters"
            maxLength={8}
            error={errors.vehiclePlate}
          />
          <Input
            label="Número da CNH"
            value={draft.cnhNumber}
            onChangeText={(text) => change('cnhNumber', text.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={11}
            error={errors.cnhNumber}
          />
        </>
      ) : null}

      <View style={styles.section}>
        <AppText variant="titleMd">Chave Pix para receber</AppText>
        <View style={styles.chips}>
          {PIX_TYPES.map((type) => (
            <Chip
              key={type}
              role="radio"
              label={PIX_KEY_LABELS[type]}
              selected={draft.pixKeyType === type}
              onPress={() => change('pixKeyType', type)}
            />
          ))}
        </View>
        <Input
          label="Chave Pix"
          value={draft.pixKey}
          onChangeText={(text) => change('pixKey', text)}
          autoCapitalize="none"
          error={errors.pixKey}
        />
      </View>

      {apiError ? <ErrorText text={apiError} /> : null}
      <Button title={submitLabel} loading={saving} onPress={submit} />
    </ScrollView>
  );
}

function ErrorText({ text }: { text: string }) {
  return (
    <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
      {text}
    </AppText>
  );
}
