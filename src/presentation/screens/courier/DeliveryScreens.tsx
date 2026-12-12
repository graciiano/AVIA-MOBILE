import { useEffect, useState } from 'react';
import { Linking, Modal, ScrollView, Vibration, View } from 'react-native';

import {
  acceptOffer,
  arriveAtStore,
  completeWithCode,
  completeWithProof,
  finishedSeen,
  offerExpired,
  pickUpOrder,
  PROOF_AFTER_WRONG_CODES,
  rejectOffer,
  reportIssue,
  returnToStore,
  type FinishedDelivery,
} from '@/application/courier/deliverySlice';
import { selectDelivery, useAppDispatch, useAppSelector } from '@/application/store';
import type { LocalPhoto } from '@/domain/entities/Aftercare';
import {
  changeDue,
  customerAddress,
  deliveryStep,
  directionsUrl,
  isDeliveryCode,
  ISSUE_REASONS,
  OFFER_SECONDS,
  offerSecondsLeft,
  paymentLabel,
  type CurrentDelivery,
  type Offer,
} from '@/domain/entities/Delivery';
import { formatMoney } from '@/domain/entities/Store';
import { AppMap, AppText, Button, Checkbox, Chip, Input } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './CourierScreens.styles';
import { DocumentCamera } from './DocumentCamera';

const VIBRATION = [0, 400, 200, 400];

/**
 * G7 · Oferta de corrida em tela cheia, acima de tudo: loja, bairro, distância, valor e forma de
 * pagamento, com 45 s para aceitar (RN 6.2 e RN 10). Ao zerar, some.
 */
export function OfferScreen({ offer }: { offer: Offer }) {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { busy } = useAppSelector(selectDelivery);
  const [now, setNow] = useState(() => Date.now());
  const left = offerSecondsLeft(offer, now);

  useEffect(() => {
    Vibration.vibrate(VIBRATION);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      Vibration.cancel();
    };
  }, [offer.offerId]);

  useEffect(() => {
    if (left === 0) dispatch(offerExpired());
  }, [dispatch, left]);

  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={() => void dispatch(rejectOffer(offer.offerId))}
    >
      <View style={styles.offer} accessibilityViewIsModal>
        <AppText accessibilityRole="header" variant="headlineLg">
          Nova corrida
        </AppText>
        <AppText
          variant="displayLg"
          style={styles.countdown}
          accessibilityLabel={`${left} segundos para aceitar`}
          accessibilityLiveRegion="polite"
        >
          {`${left}s`}
        </AppText>
        <View style={styles.card}>
          <AppText variant="titleLg">{offer.storeName}</AppText>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            Entrega no bairro {offer.district} · {formatKm(offer.distanceKm)}
          </AppText>
          <View style={styles.row}>
            <AppText variant="labelLg" color="onSurfaceVariant">
              Você recebe
            </AppText>
            <AppText variant="monoLg">{formatMoney(offer.fee)}</AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="labelLg" color="onSurfaceVariant">
              Pagamento
            </AppText>
            <AppText variant="bodyMd">
              {offer.onlinePayment ? 'Pago no app' : paymentLabel(offer.paymentMethod)}
            </AppText>
          </View>
          {offer.collectOnDelivery !== null ? (
            <AppText variant="bodyMd">
              Cobrar {formatMoney(offer.collectOnDelivery)} na entrega
            </AppText>
          ) : null}
        </View>
        <Button
          title="Aceitar corrida"
          loading={busy}
          onPress={() => dispatch(acceptOffer(offer.offerId))}
        />
        <Button
          title="Recusar"
          variant="ghost"
          disabled={busy}
          onPress={() => dispatch(rejectOffer(offer.offerId))}
        />
        <AppText variant="labelMd" color="onSurfaceVariant">
          Sem resposta em {OFFER_SECONDS} s, a corrida vai para outro entregador.
        </AppText>
      </View>
    </Modal>
  );
}

const formatKm = (km: number) => `${km.toFixed(1).replace('.', ',')} km`;

/** G8 a G11: retirar na loja, entregar, confirmar com código ou foto e problema na entrega. */
export function DeliveryScreen({ delivery }: { delivery: CurrentDelivery }) {
  const step = deliveryStep(delivery);
  if (step === 'toStore' || step === 'atStore') return <PickUpStep delivery={delivery} />;
  return <DropOffStep delivery={delivery} />;
}

function PickUpStep({ delivery }: { delivery: CurrentDelivery }) {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { busy, error } = useAppSelector(selectDelivery);
  const [checked, setChecked] = useState(false);
  const atStore = delivery.status === 'AT_STORE';

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <AppText variant="labelLg" color="onSurfaceVariant">
          Pedido {delivery.orderCode}
        </AppText>
        <AppText accessibilityRole="header" variant="headlineLg">
          {atStore ? 'Retire o pedido' : 'Vá até a loja'}
        </AppText>
        <AppText variant="titleMd">{delivery.storeName}</AppText>
      </View>
      <View style={styles.map}>
        <AppMap
          center={[delivery.storeLongitude, delivery.storeLatitude]}
          zoom={15}
          markers={[
            {
              id: 'store',
              label: delivery.storeName,
              coordinate: [delivery.storeLongitude, delivery.storeLatitude],
            },
          ]}
        />
      </View>
      {atStore ? (
        <View style={styles.card}>
          <AppText variant="titleMd">Confira os itens</AppText>
          {delivery.items.map((item, index) => (
            <AppText key={`${item.name}-${index}`} variant="bodyMd">
              {item.quantity}× {item.name}
            </AppText>
          ))}
          <Checkbox checked={checked} onChange={setChecked} label="Conferi os itens com a loja" />
        </View>
      ) : (
        <Button
          title="Abrir rota até a loja"
          variant="secondary"
          onPress={() =>
            Linking.openURL(directionsUrl(delivery.storeLatitude, delivery.storeLongitude))
          }
        />
      )}
      <PaymentCard delivery={delivery} />
      {error ? <ErrorText text={error.message} /> : null}
      {atStore ? (
        <Button
          title="Retirei o pedido"
          disabled={!checked}
          loading={busy}
          onPress={() => dispatch(pickUpOrder())}
        />
      ) : (
        <Button title="Cheguei na loja" loading={busy} onPress={() => dispatch(arriveAtStore())} />
      )}
    </ScrollView>
  );
}

function DropOffStep({ delivery }: { delivery: CurrentDelivery }) {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { busy, error, wrongCodes } = useAppSelector(selectDelivery);
  const [code, setCode] = useState('');
  const [documentChecked, setDocumentChecked] = useState(false);
  const [camera, setCamera] = useState(false);
  const [reporting, setReporting] = useState(false);
  const issue = delivery.issueReason;
  const documentOk = !delivery.documentCheck || documentChecked;
  const canUseProof = wrongCodes >= PROOF_AFTER_WRONG_CODES || delivery.codeAttemptsLeft === 0;

  if (camera) {
    return (
      <DocumentCamera
        type="PROOF"
        onCancel={() => setCamera(false)}
        onConfirm={(photo: LocalPhoto) => {
          setCamera(false);
          dispatch(completeWithProof({ photo, documentChecked }));
        }}
      />
    );
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <AppText variant="labelLg" color="onSurfaceVariant">
          Pedido {delivery.orderCode}
        </AppText>
        <AppText accessibilityRole="header" variant="headlineLg">
          {issue ? 'Problema na entrega' : 'Leve ao cliente'}
        </AppText>
        {delivery.customerName ? (
          <AppText variant="titleMd">{delivery.customerName}</AppText>
        ) : null}
        <AppText variant="bodyLg">{customerAddress(delivery)}</AppText>
        {delivery.reference ? (
          <AppText variant="bodyMd" color="onSurfaceVariant">
            Referência: {delivery.reference}
          </AppText>
        ) : null}
        {delivery.customerPhone ? (
          <AppText variant="bodyMd" color="onSurfaceVariant">
            Telefone {delivery.customerPhone}. O número completo não aparece; fale pelo chat do
            pedido.
          </AppText>
        ) : null}
      </View>

      {issue ? (
        <View style={styles.card} accessibilityRole="alert">
          <AppText variant="titleMd">{issue}</AppText>
          <AppText variant="bodyMd">
            Espere alguns minutos e tente o contato de novo. Se conseguir entregar, confirme abaixo;
            se não, devolva o pedido na loja.
          </AppText>
          <Button
            title="Devolver à loja"
            variant="secondary"
            loading={busy}
            onPress={() => dispatch(returnToStore())}
          />
        </View>
      ) : (
        <>
          <View style={styles.map}>
            <AppMap
              center={[delivery.longitude, delivery.latitude]}
              zoom={15}
              markers={[
                {
                  id: 'customer',
                  label: 'Entrega',
                  coordinate: [delivery.longitude, delivery.latitude],
                },
              ]}
            />
          </View>
          <Button
            title="Abrir rota até o cliente"
            variant="secondary"
            onPress={() => Linking.openURL(directionsUrl(delivery.latitude, delivery.longitude))}
          />
        </>
      )}

      <PaymentCard delivery={delivery} />

      <View style={styles.card}>
        <AppText variant="titleMd">Código de entrega</AppText>
        <AppText variant="bodyMd" color="onSurfaceVariant">
          Peça ao cliente o código de 4 dígitos que aparece no app dele.
        </AppText>
        {delivery.documentCheck ? (
          <Checkbox
            checked={documentChecked}
            onChange={setDocumentChecked}
            label="Conferi um documento com foto: quem recebe tem 18 anos ou mais"
          />
        ) : null}
        <Input
          label="Código do cliente"
          value={code}
          onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          maxLength={4}
          editable={delivery.codeAttemptsLeft > 0}
        />
        {error ? <ErrorText text={error.message} /> : null}
        <Button
          title="Confirmar entrega"
          disabled={!isDeliveryCode(code) || !documentOk || delivery.codeAttemptsLeft === 0}
          loading={busy}
          onPress={() => dispatch(completeWithCode({ code, documentChecked }))}
        />
        {canUseProof ? (
          <Button
            title="Entregar com foto e localização"
            variant="secondary"
            disabled={!documentOk}
            onPress={() => setCamera(true)}
          />
        ) : null}
      </View>

      {issue ? null : reporting ? (
        <View style={styles.card}>
          <AppText variant="titleMd">O que aconteceu?</AppText>
          <View style={styles.chips}>
            {ISSUE_REASONS.map((reason) => (
              <Chip
                key={reason}
                label={reason}
                selected={false}
                onPress={() => {
                  setReporting(false);
                  dispatch(reportIssue(reason));
                }}
              />
            ))}
          </View>
          <Button title="Cancelar" variant="ghost" onPress={() => setReporting(false)} />
        </View>
      ) : (
        <Button title="Problema na entrega" variant="ghost" onPress={() => setReporting(true)} />
      )}
    </ScrollView>
  );
}

/** Pagamento na entrega: quanto cobrar e o troco (RN 7.1). */
function PaymentCard({ delivery }: { delivery: CurrentDelivery }) {
  const styles = useThemedStyles(makeStyles);
  if (delivery.collectOnDelivery === null) {
    return (
      <AppText variant="bodyMd" color="onSurfaceVariant">
        Pago no app: não cobre nada do cliente.
      </AppText>
    );
  }
  const change = changeDue(delivery);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <AppText variant="labelLg" color="onSurfaceVariant">
          Cobrar ({paymentLabel(delivery.paymentMethod)})
        </AppText>
        <AppText variant="monoLg">{formatMoney(delivery.collectOnDelivery)}</AppText>
      </View>
      {change !== null && delivery.changeFor !== null ? (
        <AppText variant="bodyMd">
          Levar troco de {formatMoney(change)} (para {formatMoney(delivery.changeFor)})
        </AppText>
      ) : null}
    </View>
  );
}

/** Fechamento da corrida: entregue (ou em revisão, com foto) ou devolvida. */
export function FinishedCard({ finished }: { finished: FinishedDelivery }) {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const delivered = finished.kind === 'delivered';
  return (
    <View style={styles.card} accessibilityRole="alert">
      <AppText variant="titleMd">
        {delivered ? 'Entrega concluída' : 'Pedido devolvido à loja'}
      </AppText>
      <AppText variant="bodyMd">
        {delivered
          ? `Pedido ${finished.orderCode}: ${formatMoney(finished.fee)} entram nos seus ganhos.`
          : `Pedido ${finished.orderCode}: a loja e o suporte foram avisados.`}
      </AppText>
      {finished.underReview ? (
        <AppText variant="bodyMd" color="onSurfaceVariant">
          Como foi com foto, a equipe da AVIA confere a entrega.
        </AppText>
      ) : null}
      <Button title="Continuar" variant="ghost" onPress={() => dispatch(finishedSeen())} />
    </View>
  );
}

function ErrorText({ text }: { text: string }) {
  return (
    <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
      {text}
    </AppText>
  );
}
