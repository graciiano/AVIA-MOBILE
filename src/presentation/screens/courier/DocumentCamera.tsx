import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import type { LocalPhoto } from '@/domain/entities/Aftercare';
import { DOCUMENT_LABELS, type DocumentType } from '@/domain/entities/Courier';
import { AppText, Button, PermissionPrimer } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './CourierScreens.styles';

/** O que a câmera fotografa: um documento do cadastro (G2) ou a prova de entrega (G10). */
export type CameraSubject = DocumentType | 'PROOF';

const LABELS: Record<CameraSubject, string> = { ...DOCUMENT_LABELS, PROOF: 'Prova de entrega' };

const HINTS: Record<CameraSubject, string> = {
  PROOF: 'Fotografe o pedido entregue na porta ou nas mãos de quem recebeu, sem mostrar rostos.',
  SELFIE: 'Enquadre o rosto no círculo, sem óculos escuros nem boné.',
  CNH: 'Coloque a CNH aberta dentro da moldura, com boa luz e sem reflexo.',
  CRLV: 'Coloque o documento do veículo dentro da moldura, inteiro e legível.',
};

/**
 * Câmera com guia de enquadramento, prévia e "tirar de novo" (G2). A foto fica no cache do app,
 * nunca na galeria (RN 15); quem chama apaga depois do envio.
 */
export function DocumentCamera({
  type,
  onConfirm,
  onCancel,
}: {
  type: CameraSubject;
  onConfirm: (photo: LocalPhoto) => void;
  onCancel: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!permission) return null;

  if (!permission.granted) {
    const blocked = !permission.canAskAgain;
    return (
      <PermissionPrimer
        title={type === 'PROOF' ? 'Câmera para a prova de entrega' : 'Câmera para os documentos'}
        reason={
          type === 'PROOF'
            ? 'A AVIA usa a câmera para a foto que prova a entrega. A foto não vai para a sua galeria.'
            : 'A AVIA usa a câmera só para fotografar a selfie e os documentos do seu cadastro. As fotos não vão para a sua galeria.'
        }
        allowLabel="Liberar câmera"
        blocked={blocked}
        onAllow={() => requestPermission()}
        onOpenSettings={() => Linking.openSettings()}
        onSkip={onCancel}
      />
    );
  }

  const take = async () => {
    setError(null);
    try {
      const picture = await camera.current?.takePictureAsync({ quality: 0.7 });
      if (!picture) return;
      setPhoto({ uri: picture.uri, name: `${type.toLowerCase()}.jpg`, type: 'image/jpeg' });
    } catch {
      setError('Não deu para tirar a foto. Tente de novo.');
    }
  };

  if (photo) {
    return (
      <View style={styles.camera}>
        <Image
          source={{ uri: photo.uri }}
          style={styles.preview}
          contentFit="contain"
          accessibilityLabel={`Prévia: ${LABELS[type]}`}
        />
        <View style={styles.cameraActions}>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {type === 'PROOF'
              ? 'A foto está nítida e mostra o pedido entregue?'
              : 'A foto está nítida e o documento aparece inteiro?'}
          </AppText>
          <Button title="Usar esta foto" onPress={() => onConfirm(photo)} />
          <Button title="Tirar de novo" variant="secondary" onPress={() => setPhoto(null)} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.camera}>
      <CameraView
        ref={camera}
        style={styles.preview}
        facing={type === 'SELFIE' ? 'front' : 'back'}
        onCameraReady={() => setReady(true)}
      />
      <View pointerEvents="none" style={styles.guideLayer}>
        {type === 'PROOF' ? null : (
          <View style={type === 'SELFIE' ? styles.guideFace : styles.guideCard} />
        )}
      </View>
      <View style={styles.cameraActions}>
        <AppText variant="titleMd">{LABELS[type]}</AppText>
        <AppText variant="bodyMd" color="onSurfaceVariant">
          {HINTS[type]}
        </AppText>
        {error ? (
          <AppText variant="bodyMd" color="error">
            {error}
          </AppText>
        ) : null}
        <Button title="Tirar foto" disabled={!ready} onPress={take} />
        <Button title="Cancelar" variant="ghost" onPress={onCancel} />
      </View>
    </View>
  );
}
