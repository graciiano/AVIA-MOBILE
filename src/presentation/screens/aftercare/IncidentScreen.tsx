import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { openIncident } from '@/application/aftercare/aftercareSlice';
import { selectTracking, useAppDispatch, useAppSelector } from '@/application/store';
import { loadOrderDetail } from '@/application/tracking/trackingSlice';
import {
  canOpenIncident,
  INCIDENT_TYPES,
  MAX_PHOTOS,
  type IncidentType,
  type LocalPhoto,
} from '@/domain/entities/Aftercare';
import { AppText, Button, Chip, Input, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './AftercareScreens.styles';

const MAX_DESCRIPTION = 2000;

const toPhoto = (asset: ImagePicker.ImagePickerAsset, index: number): LocalPhoto => ({
  uri: asset.uri,
  name: asset.fileName ?? `foto-${Date.now()}-${index}.jpg`,
  type: asset.mimeType ?? 'image/jpeg',
});

/**
 * Abrir ocorrência (Figma F2, RN 14): tipo, descrição e até 3 fotos da câmera ou da galeria.
 * Só até 48 h depois da entrega; o back confere o prazo de novo.
 */
export function IncidentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const order = useAppSelector(selectTracking).orders[id];
  const [type, setType] = useState<IncidentType | null>(null);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // Hora de abertura da tela: o prazo (48 h / 7 dias) não muda enquanto ela está aberta.
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    dispatch(loadOrderDetail(id));
  }, [dispatch, id]);

  if (!order) {
    return (
      <Screen centered>
        <ActivityIndicator color={theme.colors.primary} accessibilityLabel="Carregando" />
      </Screen>
    );
  }

  if (sent) {
    return (
      <Screen centered>
        <AppText accessibilityRole="header" variant="headlineMd">
          Ocorrência enviada
        </AppText>
        <AppText variant="bodyLg" color="onSurfaceVariant">
          O suporte responde em até 2 h. Você recebe um aviso quando houver resposta.
        </AppText>
        <Button title="Voltar ao pedido" onPress={() => router.back()} />
      </Screen>
    );
  }

  if (!canOpenIncident(order, openedAt)) {
    return (
      <Screen centered>
        <AppText variant="bodyLg">
          Ocorrências podem ser abertas em até 48 h depois da entrega. Para este pedido, fale com o
          suporte.
        </AppText>
      </Screen>
    );
  }

  const room = MAX_PHOTOS - photos.length;

  const addFrom = async (source: 'camera' | 'library') => {
    setError(null);
    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(
        source === 'camera'
          ? 'Sem acesso à câmera. Libere nos ajustes do aparelho ou escolha da galeria.'
          : 'Sem acesso às fotos. Libere nos ajustes do aparelho ou use a câmera.',
      );
      return;
    }
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      quality: 0.6,
      allowsMultipleSelection: source === 'library',
      selectionLimit: room,
    };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled) return;
    setPhotos((current) => [...current, ...result.assets.map(toPhoto)].slice(0, MAX_PHOTOS));
  };

  const send = async () => {
    if (!type) return;
    setBusy(true);
    setError(null);
    const result = await dispatch(openIncident({ orderId: id, type, description, photos }));
    setBusy(false);
    if (openIncident.rejected.match(result)) {
      setError(result.payload?.message ?? 'Não deu para abrir a ocorrência.');
      return;
    }
    setSent(true);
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
            O que aconteceu?
          </AppText>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {order.code} · {order.storeName ?? 'Loja'}
          </AppText>
        </View>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {INCIDENT_TYPES.map((option) => (
            <Chip
              key={option.type}
              label={option.label}
              role="radio"
              selected={type === option.type}
              onPress={() => setType(option.type)}
            />
          ))}
        </View>
        <Input
          label="Conte o que houve"
          value={description}
          onChangeText={setDescription}
          maxLength={MAX_DESCRIPTION}
          multiline
        />
        <View style={styles.section}>
          <AppText variant="titleMd">Fotos (até {MAX_PHOTOS})</AppText>
          {photos.length ? (
            <View style={styles.photos}>
              {photos.map((photo, index) => (
                <Pressable
                  key={photo.uri}
                  accessibilityRole="button"
                  accessibilityLabel={`Remover foto ${index + 1}`}
                  onPress={() => setPhotos((current) => current.filter((p) => p !== photo))}
                >
                  <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
                </Pressable>
              ))}
            </View>
          ) : null}
          {room > 0 ? (
            <View style={styles.row}>
              <View style={styles.grow}>
                <Button title="Tirar foto" variant="secondary" onPress={() => addFrom('camera')} />
              </View>
              <View style={styles.grow}>
                <Button title="Da galeria" variant="secondary" onPress={() => addFrom('library')} />
              </View>
            </View>
          ) : null}
        </View>
        {error ? (
          <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        <Button
          title="Enviar ocorrência"
          loading={busy}
          disabled={!type || !description.trim() || busy}
          onPress={send}
        />
      </ScrollView>
    </Screen>
  );
}
