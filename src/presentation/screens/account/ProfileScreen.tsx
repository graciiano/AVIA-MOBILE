import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, Share, View } from 'react-native';

import {
  deleteAccount,
  exportMyData,
  linkGoogle,
  modeCleared,
  savePhone,
  signOut,
  unlinkGoogle,
} from '@/application/session/sessionSlice';
import { selectSession, useAppDispatch, useAppSelector } from '@/application/store';
import { availableModes } from '@/domain/entities/AppMode';
import { canUnlinkGoogle } from '@/domain/entities/User';
import { maskBrazilianPhone, normalizeBrazilianPhone } from '@/domain/value-objects/Phone';
import { AppText, Button, Input, Screen } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';
import { config } from '@/shared/config';

import { PushPrimerCard } from '../push/PushPrimerCard';
import { makeStyles } from './AccountScreens.styles';

const CONFIRM_WORD = 'EXCLUIR';

/** "5531999990000" → "(31) 99999-0000". */
const showPhone = (phone: string) => maskBrazilianPhone(phone.replace(/^55/, ''));

/**
 * Perfil (Figma F4): dados, telefone de contato (RN 2.0), Google, endereços, troca de modo (RN 2),
 * termos, exportar e excluir a conta (LGPD, RN 15) e sair.
 */
export function ProfileScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const { user } = useAppSelector(selectSession);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [confirmation, setConfirmation] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!user) return null;
  const canSwitch = availableModes(user.roles).length > 1;

  const submitPhone = async () => {
    const normalized = normalizeBrazilianPhone(phone);
    if (!normalized) {
      setPhoneError('Informe um celular com DDD.');
      return;
    }
    setBusy('phone');
    const result = await dispatch(savePhone(normalized));
    setBusy(null);
    if (savePhone.rejected.match(result)) {
      setPhoneError(result.payload?.message ?? 'Não deu para salvar.');
      return;
    }
    setEditingPhone(false);
    setMessage('Telefone atualizado.');
  };

  const toggleGoogle = async () => {
    setBusy('google');
    setMessage(null);
    if (user.googleLinked) {
      const result = await dispatch(unlinkGoogle());
      if (unlinkGoogle.rejected.match(result)) {
        setMessage(result.payload?.message ?? 'Não deu para desvincular.');
      }
    } else {
      const result = await dispatch(linkGoogle());
      if (linkGoogle.rejected.match(result)) {
        setMessage(result.payload?.message ?? 'Não deu para vincular.');
      }
    }
    setBusy(null);
  };

  const exportData = async () => {
    setBusy('export');
    setMessage(null);
    const result = await dispatch(exportMyData());
    setBusy(null);
    if (exportMyData.rejected.match(result)) {
      setMessage(result.payload?.message ?? 'Não deu para exportar.');
      return;
    }
    // O sistema oferece e-mail, arquivos, mensagens…
    await Share.share({ title: 'Meus dados na AVIA', message: result.payload }).catch(
      () => undefined,
    );
  };

  const confirmDelete = async () => {
    setBusy('delete');
    setDeleteError(null);
    const result = await dispatch(deleteAccount());
    setBusy(null);
    if (deleteAccount.rejected.match(result)) {
      setDeleteError(result.payload?.message ?? 'Não deu para excluir a conta.');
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
          <AppText accessibilityRole="header" variant="headlineLg">
            {user.name}
          </AppText>
          {user.email ? (
            <AppText variant="bodyLg" color="onSurfaceVariant">
              {user.email}
            </AppText>
          ) : null}
        </View>

        {message ? (
          <View style={styles.notice} accessibilityLiveRegion="polite">
            <AppText variant="bodyMd">{message}</AppText>
          </View>
        ) : null}

        <View style={styles.card}>
          <AppText variant="titleMd">Telefone de contato</AppText>
          {editingPhone ? (
            <>
              <Input
                label="Celular com DDD"
                value={phone}
                onChangeText={(text) => {
                  setPhone(maskBrazilianPhone(text));
                  setPhoneError(null);
                }}
                keyboardType="phone-pad"
                autoComplete="tel"
                error={phoneError}
              />
              <Button title="Salvar telefone" loading={busy === 'phone'} onPress={submitPhone} />
              <Button title="Cancelar" variant="ghost" onPress={() => setEditingPhone(false)} />
            </>
          ) : (
            <View style={styles.between}>
              <AppText variant="bodyLg" style={styles.grow}>
                {user.phone ? showPhone(user.phone) : 'Nenhum telefone'}
              </AppText>
              <Button
                title={user.phone ? 'Alterar' : 'Adicionar'}
                variant="ghost"
                onPress={() => {
                  setPhone(user.phone ? showPhone(user.phone) : '');
                  setEditingPhone(true);
                }}
              />
            </View>
          )}
        </View>

        <View style={styles.card}>
          <AppText variant="titleMd">Conta Google</AppText>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {user.googleLinked
              ? canUnlinkGoogle(user)
                ? 'Vinculada: você entra com o Google ou pelo seu e-mail.'
                : 'Vinculada. É a única forma de entrar, então não dá para desvincular.'
              : 'Vincule para entrar com um toque.'}
          </AppText>
          {!user.googleLinked || canUnlinkGoogle(user) ? (
            <Button
              title={user.googleLinked ? 'Desvincular Google' : 'Vincular Google'}
              variant="secondary"
              loading={busy === 'google'}
              onPress={toggleGoogle}
            />
          ) : null}
        </View>

        <PushPrimerCard />

        <View style={styles.section}>
          <Button
            title="Meus endereços"
            variant="secondary"
            onPress={() => router.push('/enderecos')}
          />
          {user.roles.includes('COURIER') ? null : (
            <Button
              title="Quero entregar com a AVIA"
              variant="secondary"
              onPress={() => router.push('/entregador-cadastro')}
            />
          )}
          {canSwitch ? (
            <Button
              title="Trocar modo"
              variant="secondary"
              onPress={() => dispatch(modeCleared())}
            />
          ) : null}
          {config.termsUrl ? (
            <Button
              title="Termos de uso e privacidade"
              variant="ghost"
              onPress={() => Linking.openURL(config.termsUrl)}
            />
          ) : null}
          <Button
            title="Exportar meus dados"
            variant="ghost"
            loading={busy === 'export'}
            onPress={exportData}
          />
          <Button title="Sair" variant="ghost" onPress={() => dispatch(signOut())} />
        </View>

        {deleteStep === 0 ? (
          <Button title="Excluir minha conta" variant="ghost" onPress={() => setDeleteStep(1)} />
        ) : (
          <View style={styles.danger}>
            <AppText variant="titleMd">Excluir a conta?</AppText>
            <AppText variant="bodyMd">
              Isso não tem volta: seus dados pessoais, endereços e histórico saem da AVIA. Pedidos
              em andamento precisam terminar antes.
            </AppText>
            {deleteStep === 1 ? (
              <Button title="Quero excluir" onPress={() => setDeleteStep(2)} />
            ) : (
              <>
                <Input
                  label={`Digite ${CONFIRM_WORD} para confirmar`}
                  value={confirmation}
                  onChangeText={setConfirmation}
                  autoCapitalize="characters"
                  error={deleteError}
                />
                <Button
                  title="Excluir conta definitivamente"
                  loading={busy === 'delete'}
                  disabled={confirmation.trim().toUpperCase() !== CONFIRM_WORD || !!busy}
                  onPress={confirmDelete}
                />
              </>
            )}
            <Button
              title="Manter minha conta"
              variant="ghost"
              onPress={() => {
                setDeleteStep(0);
                setConfirmation('');
                setDeleteError(null);
              }}
            />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
