import {
  changeDue,
  customerAddress,
  deliveryStep,
  isDeliveryCode,
  offerSecondsLeft,
  paymentLabel,
  type CurrentDelivery,
} from './Delivery';

const aDelivery = (over: Partial<CurrentDelivery> = {}): CurrentDelivery => ({
  id: 'd1',
  orderId: 'o1',
  orderCode: 'AV-1001',
  status: 'ASSIGNED',
  storeName: 'Loja',
  storeLatitude: 0,
  storeLongitude: 0,
  district: 'Bairro Novo',
  latitude: 0,
  longitude: 0,
  street: 'Rua A',
  number: '1',
  complement: 'Apto 2',
  reference: null,
  fee: 7.5,
  collectOnDelivery: null,
  changeFor: null,
  paymentMethod: 'PIX',
  documentCheck: false,
  issueReason: null,
  codeAttemptsLeft: 5,
  items: [],
  customerName: null,
  customerPhone: null,
  ...over,
});

describe('corrida do entregador', () => {
  it('conta os segundos da oferta sem passar de zero (RN 6.2)', () => {
    const now = new Date('2026-12-11T12:00:00Z').getTime();
    expect(offerSecondsLeft({ expiresAt: '2026-12-11T12:00:45Z' }, now)).toBe(45);
    expect(offerSecondsLeft({ expiresAt: '2026-12-11T12:00:00.400Z' }, now)).toBe(1);
    expect(offerSecondsLeft({ expiresAt: '2026-12-11T11:59:00Z' }, now)).toBe(0);
  });

  it('calcula o troco só quando o cliente pediu', () => {
    expect(changeDue({ collectOnDelivery: 32, changeFor: 50 })).toBe(18);
    expect(changeDue({ collectOnDelivery: 32.9, changeFor: 50 })).toBe(17.1);
    expect(changeDue({ collectOnDelivery: 32, changeFor: null })).toBeNull();
    expect(changeDue({ collectOnDelivery: null, changeFor: null })).toBeNull();
  });

  it('sabe a etapa pela situação da entrega', () => {
    expect(deliveryStep(aDelivery({ status: 'ASSIGNED' }))).toBe('toStore');
    expect(deliveryStep(aDelivery({ status: 'AT_STORE' }))).toBe('atStore');
    expect(deliveryStep(aDelivery({ status: 'PICKED_UP' }))).toBe('toCustomer');
    expect(deliveryStep(aDelivery({ status: 'PICKED_UP', issueReason: 'Cliente ausente' }))).toBe(
      'issue',
    );
  });

  it('monta o endereço sem partes vazias', () => {
    expect(customerAddress(aDelivery())).toBe('Rua A, 1 · Apto 2 · Bairro Novo');
    expect(customerAddress(aDelivery({ complement: null, number: null }))).toBe(
      'Rua A · Bairro Novo',
    );
  });

  it('aceita só código de 4 dígitos e traduz a forma de pagamento', () => {
    expect(isDeliveryCode('1234')).toBe(true);
    expect(isDeliveryCode('123')).toBe(false);
    expect(isDeliveryCode('12a4')).toBe(false);
    expect(paymentLabel('CASH')).toBe('Dinheiro');
    expect(paymentLabel('OUTRO')).toBe('OUTRO');
  });
});
