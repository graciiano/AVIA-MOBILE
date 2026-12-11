import {
  courierStep,
  draftToRequest,
  isValidCnh,
  isValidCpf,
  isValidPlate,
  maskCpf,
  missingDocuments,
  requiredDocuments,
  validateDraft,
  type Courier,
  type CourierDraft,
} from './Courier';

const draft = (over: Partial<CourierDraft> = {}): CourierDraft => ({
  cityId: 'c1',
  cpf: '529.982.247-25',
  vehicleType: 'MOTORCYCLE',
  vehiclePlate: 'abc-1d23',
  cnhNumber: '12345678901',
  pixKeyType: 'CPF',
  pixKey: '52998224725',
  ...over,
});

describe('cadastro do entregador (RN 2.4)', () => {
  it('valida o CPF pelos dígitos verificadores', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('529.982.247-24')).toBe(false);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(isValidCpf('1234')).toBe(false);
    expect(maskCpf('52998224725')).toBe('529.982.247-25');
  });

  it('aceita placa antiga e Mercosul, e CNH com 11 dígitos', () => {
    expect(isValidPlate('ABC-1234')).toBe(true);
    expect(isValidPlate('abc1d23')).toBe(true);
    expect(isValidPlate('AB12345')).toBe(false);
    expect(isValidCnh('123.456.789-01')).toBe(true);
    expect(isValidCnh('1234567890')).toBe(false);
  });

  it('bicicleta não pede placa, CNH nem CRLV', () => {
    const bike = draft({ vehicleType: 'BICYCLE', vehiclePlate: '', cnhNumber: '' });
    expect(validateDraft(bike)).toEqual({});
    expect(draftToRequest(bike)).toMatchObject({ vehiclePlate: null, cnhNumber: null });
    expect(requiredDocuments('BICYCLE')).toEqual(['SELFIE']);
    expect(requiredDocuments('CAR')).toEqual(['SELFIE', 'CNH', 'CRLV']);
  });

  it('aponta os campos inválidos e manda tudo sem máscara', () => {
    expect(
      validateDraft(draft({ cityId: '', cpf: '123', vehiclePlate: 'x', pixKey: ' ' })),
    ).toEqual({
      cityId: expect.any(String),
      cpf: 'CPF inválido.',
      vehiclePlate: expect.any(String),
      pixKey: expect.any(String),
    });
    expect(draftToRequest(draft())).toMatchObject({
      cpf: '52998224725',
      vehiclePlate: 'ABC1D23',
    });
  });

  it('lista o que falta enviar e escolhe a tela pelo status', () => {
    const sent = [{ id: 'd1', type: 'SELFIE' as const, status: 'PENDING' as const }];
    expect(missingDocuments('MOTORCYCLE', sent)).toEqual(['CNH', 'CRLV']);
    expect(missingDocuments('BICYCLE', sent)).toEqual([]);

    const courier = { status: 'PENDING' } as Courier;
    expect(courierStep(null)).toBe('signup');
    expect(courierStep(courier)).toBe('documents');
    expect(courierStep({ ...courier, status: 'IN_REVIEW' })).toBe('review');
    expect(courierStep({ ...courier, status: 'REJECTED' })).toBe('rejected');
    expect(courierStep({ ...courier, status: 'APPROVED' })).toBe('approved');
    expect(courierStep({ ...courier, status: 'SUSPENDED' })).toBe('suspended');
  });
});
