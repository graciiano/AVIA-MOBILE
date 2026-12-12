import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView } from 'react-native';

import { requestEmailCode, verifyEmailCode } from '@/application/auth/emailLogin';
import type { ErrorState } from '@/application/errors';
import { useAppDispatch } from '@/application/store';
import { isValidEmail } from '@/domain/value-objects/Email';
import { maskBrazilianPhone, normalizeBrazilianPhone } from '@/domain/value-objects/Phone';
import { AppText, Button, Checkbox, Input, Screen } from '@/presentation/components';
import { useCountdown } from '@/presentation/hooks/useCountdown';
import { useThemedStyles } from '@/presentation/theme';
import { config } from '@/shared/config';

import { makeStyles } from './EmailLoginScreen.styles';

type Step = 'email' | 'code' | 'signup';
const CODE_LENGTH = 6;
/** Intervalo mínimo da API entre dois envios para o mesmo e-mail. */
const RESEND_SECONDS = 60;

/**
 * Entrar com código por e-mail (RN 2.0). No primeiro acesso a API pede nome, telefone e aceite
 * dos termos (RN 2.1, RN 15); a tela manda de novo o mesmo código com esses dados.
 * Ao abrir a sessão, as guardas de rota levam ao modo certo (ou ao seletor).
 */
export function EmailLoginScreen() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const resend = useCountdown();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);

  const fail = (state: ErrorState | undefined) => {
    setError(state ?? null);
    if (state?.retryAfter) resend.start(state.retryAfter);
  };

  const sending = useRef(false);

  const sendCode = async () => {
    // Botão e "enviar" do teclado podem disparar juntos; a API só aceita um envio por minuto.
    if (sending.current) return;
    if (!isValidEmail(email)) {
      setError({ code: 'INVALID_EMAIL', message: 'Digite um e-mail válido.' });
      return;
    }
    sending.current = true;
    setBusy(true);
    setError(null);
    const result = await dispatch(requestEmailCode(email));
    sending.current = false;
    setBusy(false);
    if (requestEmailCode.fulfilled.match(result)) {
      resend.start(result.payload.resendIn);
      setCode('');
      setStep('code');
    } else if (
      result.payload?.code === 'RATE_LIMITED' &&
      (result.payload.retryAfter ?? Infinity) <= RESEND_SECONDS
    ) {
      // Só cai aqui quem pediu outro código há menos de 1 min: o anterior já está no e-mail.
      resend.start(result.payload.retryAfter ?? RESEND_SECONDS);
      setCode('');
      setStep('code');
      setError({
        code: 'CODE_ALREADY_SENT',
        message: 'Já enviamos um código para este e-mail há pouco. Use o último que chegou.',
      });
    } else fail(result.payload);
  };

  const verify = async (value = code) => {
    let signup;
    if (step === 'signup') {
      const normalized = normalizeBrazilianPhone(phone);
      if (!normalized) {
        setError({ code: 'INVALID_PHONE', message: 'Digite um celular com DDD.' });
        return;
      }
      signup = { name: name.trim(), phone: normalized, termsVersion: config.termsVersion };
    }
    setBusy(true);
    setError(null);
    const result = await dispatch(verifyEmailCode({ email, code: value, signup }));
    setBusy(false);
    if (verifyEmailCode.fulfilled.match(result)) return;
    if (result.payload?.code === 'SIGNUP_DATA_REQUIRED') {
      setStep('signup');
      return;
    }
    fail(result.payload);
  };

  const onCodeChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH && !busy) void verify(digits);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {step === 'email' && (
            <>
              <AppText accessibilityRole="header" variant="headlineLg">
                Entrar com e-mail
              </AppText>
              <AppText color="onSurfaceVariant">
                Enviamos um código de 6 números para o seu e-mail. Sem senha.
              </AppText>
              <Input
                label="E-mail"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="send"
                onSubmitEditing={sendCode}
                error={error?.message}
              />
              <Button
                title={resend.running ? `Aguarde ${resend.seconds} s` : 'Receber código'}
                loading={busy}
                disabled={resend.running}
                onPress={sendCode}
              />
            </>
          )}

          {step === 'code' && (
            <>
              <AppText accessibilityRole="header" variant="headlineLg">
                Digite o código
              </AppText>
              <AppText color="onSurfaceVariant">Enviado para {email.trim()}.</AppText>
              <Input
                label="Código de acesso"
                value={code}
                onChangeText={onCodeChange}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={CODE_LENGTH}
                autoFocus
                style={styles.code}
                error={error?.message}
              />
              <Button
                title="Entrar"
                loading={busy}
                disabled={code.length < CODE_LENGTH}
                onPress={() => verify()}
              />
              <Button
                variant="ghost"
                title={resend.running ? `Reenviar em ${resend.seconds} s` : 'Reenviar código'}
                disabled={resend.running || busy}
                onPress={sendCode}
              />
              <Button
                variant="ghost"
                title="Trocar e-mail"
                onPress={() => {
                  setError(null);
                  setStep('email');
                }}
              />
            </>
          )}

          {step === 'signup' && (
            <>
              <AppText accessibilityRole="header" variant="headlineLg">
                Complete seu cadastro
              </AppText>
              <AppText color="onSurfaceVariant">É o seu primeiro acesso. Falta pouco.</AppText>
              <Input
                label="Nome completo"
                value={name}
                onChangeText={setName}
                autoComplete="name"
                textContentType="name"
                autoCapitalize="words"
              />
              <Input
                label="Celular"
                value={phone}
                onChangeText={(text) => setPhone(maskBrazilianPhone(text))}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                placeholder="(31) 99999-0000"
              />
              <Checkbox
                checked={terms}
                onChange={setTerms}
                label="Li e aceito os termos de uso e a política de privacidade"
              >
                <AppText>
                  Li e aceito os{' '}
                  {config.termsUrl ? (
                    <AppText
                      color="onTangerineTint"
                      style={styles.link}
                      accessibilityRole="link"
                      onPress={() => Linking.openURL(config.termsUrl)}
                    >
                      termos de uso e a política de privacidade
                    </AppText>
                  ) : (
                    'termos de uso e a política de privacidade'
                  )}
                </AppText>
              </Checkbox>
              {error ? (
                <AppText color="error" accessibilityRole="alert">
                  {error.message}
                </AppText>
              ) : null}
              <Button
                title="Criar conta e entrar"
                loading={busy}
                disabled={!name.trim() || !phone || !terms}
                onPress={() => verify()}
              />
            </>
          )}
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}
