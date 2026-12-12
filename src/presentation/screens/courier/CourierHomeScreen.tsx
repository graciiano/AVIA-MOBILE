import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { loadCourier, submitCourier, uploadDocument } from '@/application/courier/courierSlice';
import { modeCleared, signOut } from '@/application/session/sessionSlice';
import {
  selectConnectivity,
  selectCourier,
  selectSession,
  useAppDispatch,
  useAppSelector,
} from '@/application/store';
import type { LocalPhoto } from '@/domain/entities/Aftercare';
import { availableModes } from '@/domain/entities/AppMode';
import {
  courierStep,
  DOCUMENT_LABELS,
  isEditable,
  missingDocuments,
  requiredDocuments,
  type DocumentType,
} from '@/domain/entities/Courier';
import { AppText, Button, ListSkeleton, Screen } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { CourierForm } from './CourierForm';
import { CourierOnlineScreen } from './CourierOnlineScreen';
import { makeStyles } from './CourierScreens.styles';
import { DocumentCamera } from './DocumentCamera';

/**
 * Início do modo entregador: decide pelo status do cadastro (RN 2.4). Pendente → documentos (G2),
 * em análise (G3), reprovado com o motivo (G4), suspenso, ou aprovado → início (Telas 9/13).
 */
export function CourierHomeScreen() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { status, courier, error } = useAppSelector(selectCourier);
  const { reconnects } = useAppSelector(selectConnectivity);
  const [fixing, setFixing] = useState(false);

  useEffect(() => {
    dispatch(loadCourier());
  }, [dispatch, reconnects]);

  if (status === 'error' && !courier) {
    return (
      <Screen centered>
        <AppText variant="bodyLg">{error?.message ?? 'Não deu para abrir o seu cadastro.'}</AppText>
        <Button title="Tentar de novo" onPress={() => dispatch(loadCourier())} />
      </Screen>
    );
  }
  if (status !== 'ready' && !courier) {
    return (
      <Screen>
        <ListSkeleton rows={2} label="Carregando o cadastro" />
      </Screen>
    );
  }

  const step = courierStep(courier);
  if (step === 'approved') return <CourierOnlineScreen />;

  if (step === 'signup' || fixing) {
    return (
      <Screen>
        <CourierForm
          courier={courier}
          submitLabel={fixing ? 'Salvar e ir para os documentos' : 'Continuar'}
          onSaved={() => setFixing(false)}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {step === 'documents' ? <DocumentsStep /> : null}
        {step === 'review' ? (
          <StatusCard
            title="Cadastro em análise"
            text="Recebemos seus dados e documentos. A equipe da AVIA confere tudo e avisa por notificação assim que terminar."
          >
            <Button title="Atualizar" variant="secondary" onPress={() => dispatch(loadCourier())} />
          </StatusCard>
        ) : null}
        {step === 'rejected' && courier ? (
          <>
            <StatusCard
              title="Cadastro não aprovado"
              text={courier.statusReason ?? 'A equipe pediu ajustes no seu cadastro.'}
            >
              <Button title="Corrigir dados" variant="secondary" onPress={() => setFixing(true)} />
            </StatusCard>
            {isEditable(courier.status) ? <DocumentsStep resubmit /> : null}
          </>
        ) : null}
        {step === 'suspended' ? (
          <StatusCard
            title="Cadastro suspenso"
            text={
              courier?.statusReason ??
              'Seu cadastro está suspenso. Fale com o suporte para entender o motivo.'
            }
          />
        ) : null}
        <AccountActions />
      </ScrollView>
    </Screen>
  );
}

/** G2 · Documentos: selfie e, para moto ou carro, CNH e CRLV (RN 2.4). */
function DocumentsStep({ resubmit = false }: { resubmit?: boolean }) {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { courier, documents } = useAppSelector(selectCourier);
  const [shooting, setShooting] = useState<DocumentType | null>(null);
  const [uploading, setUploading] = useState<DocumentType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!courier) return null;
  const required = requiredDocuments(courier.vehicleType);
  const missing = missingDocuments(courier.vehicleType, documents);

  const confirm = async (type: DocumentType, photo: LocalPhoto) => {
    setShooting(null);
    setUploading(type);
    setMessage(null);
    const result = await dispatch(uploadDocument({ type, photo }));
    setUploading(null);
    if (uploadDocument.rejected.match(result)) {
      setMessage(result.payload?.message ?? 'Não deu para enviar a foto. Tente de novo.');
    }
  };

  const submit = async () => {
    setSubmitting(true);
    setMessage(null);
    const result = await dispatch(submitCourier());
    setSubmitting(false);
    if (submitCourier.rejected.match(result)) {
      setMessage(result.payload?.message ?? 'Não deu para enviar para análise.');
    }
  };

  if (shooting) {
    return (
      <DocumentCamera
        type={shooting}
        onConfirm={(photo) => confirm(shooting, photo)}
        onCancel={() => setShooting(null)}
      />
    );
  }

  return (
    <View style={styles.section}>
      <AppText accessibilityRole="header" variant="headlineMd">
        {resubmit ? 'Documentos' : 'Fotos dos documentos'}
      </AppText>
      <AppText variant="bodyMd" color="onSurfaceVariant">
        As fotos vão direto para a AVIA e não ficam na galeria do seu celular.
      </AppText>
      {required.map((type) => {
        const sent = documents.find((document) => document.type === type);
        const busy = uploading === type;
        return (
          <View key={type} style={styles.docRow}>
            <View style={styles.grow}>
              <AppText variant="titleMd">{DOCUMENT_LABELS[type]}</AppText>
              <AppText variant="labelMd" color="onSurfaceVariant">
                {busy
                  ? 'Enviando…'
                  : sent
                    ? sent.status === 'REJECTED'
                      ? 'Recusado: tire de novo'
                      : 'Enviado'
                    : 'Falta enviar'}
              </AppText>
            </View>
            <Button
              title={sent ? 'Tirar de novo' : 'Fotografar'}
              variant={sent ? 'ghost' : 'secondary'}
              loading={busy}
              disabled={!!uploading}
              onPress={() => setShooting(type)}
            />
          </View>
        );
      })}
      {message ? (
        <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
          {message}
        </AppText>
      ) : null}
      <Button
        title={resubmit ? 'Reenviar para análise' : 'Enviar para análise'}
        loading={submitting}
        disabled={missing.length > 0 || !!uploading}
        onPress={submit}
      />
    </View>
  );
}

function StatusCard({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      <AppText accessibilityRole="header" variant="headlineMd">
        {title}
      </AppText>
      <AppText variant="bodyLg">{text}</AppText>
      {children}
    </View>
  );
}

function AccountActions() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector(selectSession);
  const canSwitch = user ? availableModes(user.roles).length > 1 : false;
  return (
    <>
      {canSwitch ? (
        <Button title="Trocar modo" variant="secondary" onPress={() => dispatch(modeCleared())} />
      ) : null}
      <Button title="Sair" variant="ghost" onPress={() => dispatch(signOut())} />
    </>
  );
}
