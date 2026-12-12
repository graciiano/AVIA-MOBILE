import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';

import { loadDelivery, watchOffers } from '@/application/courier/deliverySlice';
import {
  droppedNoticeSeen,
  goOffline,
  goOnline,
  loadPresence,
  PRESENCE_ERRORS,
} from '@/application/courier/presenceSlice';
import { modeCleared, signOut } from '@/application/session/sessionSlice';
import {
  selectConnectivity,
  selectDelivery,
  selectPresence,
  selectSession,
  useAppDispatch,
  useAppSelector,
} from '@/application/store';
import { availableModes } from '@/domain/entities/AppMode';
import { formatDuration, onlineSecondsToday } from '@/domain/entities/Presence';
import { AppMap, AppText, Button, ListSkeleton, Screen } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { PushPrimerCard } from '../push/PushPrimerCard';
import { makeStyles } from './CourierScreens.styles';
import { DeliveryScreen, FinishedCard, OfferScreen } from './DeliveryScreens';

const TICK_MS = 30_000;

/**
 * Início do entregador aprovado: G5 (offline, "Ficar online" com as checagens de localização) e
 * G6 (online, mapa, tempo online do dia e "Ficar offline"). RN 2.4 e RN 10.
 */
export function CourierOnlineScreen() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const presence = useAppSelector(selectPresence);
  const delivery = useAppSelector(selectDelivery);
  const { reconnects } = useAppSelector(selectConnectivity);
  const { user } = useAppSelector(selectSession);
  const [now, setNow] = useState(() => Date.now());
  const canSwitch = user ? availableModes(user.roles).length > 1 : false;

  useEffect(() => {
    dispatch(loadPresence());
    dispatch(loadDelivery());
  }, [dispatch, reconnects]);

  // Ofertas ao vivo só enquanto online (RN 10); com o app fechado, chegam por push.
  useEffect(
    () => (presence.online ? dispatch(watchOffers()) : undefined),
    [dispatch, presence.online],
  );

  useEffect(() => {
    if (!presence.online) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [presence.online]);

  if (presence.status === 'idle' || presence.status === 'loading') {
    return (
      <Screen>
        <ListSkeleton rows={2} label="Carregando" />
      </Screen>
    );
  }

  if (delivery.current) {
    return (
      <Screen>
        <DeliveryScreen delivery={delivery.current} />
      </Screen>
    );
  }

  const seconds = onlineSecondsToday(presence.clock, now);
  const error = presence.error;
  const needsSettings =
    error?.code === PRESENCE_ERRORS.permission ||
    (!presence.online && presence.permission !== null && presence.permission !== 'granted');

  return (
    <Screen>
      {delivery.offer ? <OfferScreen offer={delivery.offer} /> : null}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {delivery.finished ? <FinishedCard finished={delivery.finished} /> : null}
        {delivery.error && !delivery.current ? <ErrorText text={delivery.error.message} /> : null}
        {presence.droppedOffline ? (
          <View style={styles.card} accessibilityRole="alert">
            <AppText variant="titleMd">Você ficou offline</AppText>
            <AppText variant="bodyMd">
              Paramos de receber sua localização por um tempo (o app foi fechado ou ficou sem
              internet), então você saiu das ofertas. Fique online de novo quando quiser.
            </AppText>
            <Button title="Entendi" variant="ghost" onPress={() => dispatch(droppedNoticeSeen())} />
          </View>
        ) : null}

        {presence.online ? (
          <>
            <View style={styles.section}>
              <AppText accessibilityRole="header" variant="headlineLg">
                Você está online
              </AppText>
              <AppText variant="bodyLg" color="onSurfaceVariant">
                Aguardando corridas perto de você. Pode deixar o app em segundo plano.
              </AppText>
            </View>
            {presence.position ? (
              <View style={styles.map}>
                <AppMap
                  center={[presence.position.longitude, presence.position.latitude]}
                  zoom={15}
                  markers={[
                    {
                      id: 'me',
                      label: 'Você',
                      coordinate: [presence.position.longitude, presence.position.latitude],
                    },
                  ]}
                />
              </View>
            ) : null}
            <View style={styles.card}>
              <AppText variant="labelLg" color="onSurfaceVariant">
                Online hoje
              </AppText>
              <AppText variant="headlineMd">{formatDuration(seconds)}</AppText>
            </View>
            {error ? <ErrorText text={error.message} /> : null}
            <Button
              title="Ficar offline"
              variant="secondary"
              loading={presence.busy}
              onPress={() => dispatch(goOffline())}
            />
          </>
        ) : (
          <>
            <View style={styles.section}>
              <AppText accessibilityRole="header" variant="headlineLg">
                Você está offline
              </AppText>
              <AppText variant="bodyLg" color="onSurfaceVariant">
                Fique online para receber ofertas de corrida. Online hoje: {formatDuration(seconds)}
                .
              </AppText>
            </View>
            {needsSettings ? (
              <View style={styles.card}>
                <AppText variant="titleMd">Localização “Permitir sempre”</AppText>
                <AppText variant="bodyMd">
                  Enquanto você está online, a AVIA envia sua posição a cada ~10 s, mesmo com o app
                  em segundo plano, para oferecer corridas perto e mostrar a entrega ao cliente. Ao
                  ficar offline, o envio para.
                </AppText>
                <Button
                  title="Abrir ajustes"
                  variant="secondary"
                  onPress={() => Linking.openSettings()}
                />
              </View>
            ) : null}
            {error ? <ErrorText text={error.message} /> : null}
            <Button
              title="Ficar online"
              loading={presence.busy}
              onPress={() => dispatch(goOnline())}
            />
          </>
        )}

        <Button
          title="Meus ganhos"
          variant="secondary"
          onPress={() => router.push('/entregador-ganhos')}
        />
        <PushPrimerCard />
        {canSwitch ? (
          <Button
            title="Trocar modo"
            variant="ghost"
            disabled={presence.online}
            onPress={() => dispatch(modeCleared())}
          />
        ) : null}
        <Button title="Sair" variant="ghost" onPress={() => dispatch(signOut())} />
      </ScrollView>
    </Screen>
  );
}

function ErrorText({ text }: { text: string }) {
  return (
    <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
      {text}
    </AppText>
  );
}
