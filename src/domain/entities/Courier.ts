/** Cadastro do entregador parceiro (RN 2.4). Espelha `/api/v1/couriers/me`. */

export type VehicleType = 'BICYCLE' | 'MOTORCYCLE' | 'CAR';
export type PixKeyType = 'CPF' | 'CNPJ' | 'EMAIL' | 'PHONE' | 'RANDOM';
export type CourierStatus = 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type DocumentType = 'SELFIE' | 'CNH' | 'CRLV';

export type Courier = {
  id: string;
  status: CourierStatus;
  /** Motivo da reprovação ou da suspensão, escrito por Operações. */
  statusReason: string | null;
  cityId: string;
  vehicleType: VehicleType;
  vehiclePlate: string | null;
  cnhNumber: string | null;
  pixKeyType: PixKeyType;
  pixKey: string;
};

export type CourierDocument = {
  id: string;
  type: DocumentType;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
};

/** O que a pessoa preenche no G1. */
export type CourierDraft = {
  cityId: string;
  cpf: string;
  vehicleType: VehicleType;
  vehiclePlate: string;
  cnhNumber: string;
  pixKeyType: PixKeyType;
  pixKey: string;
};

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  BICYCLE: 'Bicicleta',
  MOTORCYCLE: 'Moto',
  CAR: 'Carro',
};

export const PIX_KEY_LABELS: Record<PixKeyType, string> = {
  CPF: 'CPF',
  CNPJ: 'CNPJ',
  EMAIL: 'E-mail',
  PHONE: 'Telefone',
  RANDOM: 'Aleatória',
};

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  SELFIE: 'Selfie',
  CNH: 'CNH',
  CRLV: 'Documento do veículo (CRLV)',
};

/** Moto e carro precisam de placa, CNH e CRLV; bicicleta não (igual a `VehicleType` da API). */
export const isMotorized = (vehicle: VehicleType) => vehicle !== 'BICYCLE';

const digits = (raw: string) => raw.replace(/\D/g, '');

/** CPF com os dois dígitos verificadores (sequências repetidas não valem). */
export function isValidCpf(raw: string): boolean {
  const cpf = digits(raw);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const check = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(cpf[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return check(9) === Number(cpf[9]) && check(10) === Number(cpf[10]);
}

/** Máscara enquanto digita: 123.456.789-09. */
export function maskCpf(raw: string): string {
  const d = digits(raw).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2');
}

/** Placa antiga (ABC1234) ou Mercosul (ABC1D23), sem traço e em maiúsculas. */
export const normalizePlate = (raw: string) => raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
export const isValidPlate = (raw: string) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(normalizePlate(raw));

/** Número da CNH: 11 dígitos. */
export const isValidCnh = (raw: string) => /^\d{11}$/.test(digits(raw));

export type DraftErrors = Partial<Record<keyof CourierDraft, string>>;

/** Mesmas regras da API, para avisar antes de enviar. */
export function validateDraft(draft: CourierDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.cityId) errors.cityId = 'Escolha a cidade onde você vai entregar.';
  if (!isValidCpf(draft.cpf)) errors.cpf = 'CPF inválido.';
  if (isMotorized(draft.vehicleType)) {
    if (!isValidPlate(draft.vehiclePlate)) {
      errors.vehiclePlate = 'Placa inválida. Use ABC1234 ou ABC1D23.';
    }
    if (!isValidCnh(draft.cnhNumber)) errors.cnhNumber = 'A CNH tem 11 dígitos.';
  }
  if (!draft.pixKey.trim()) errors.pixKey = 'Informe a chave Pix para receber.';
  return errors;
}

/** O que vai para a API: sem máscara e sem placa/CNH para bicicleta. */
export function draftToRequest(draft: CourierDraft) {
  const motorized = isMotorized(draft.vehicleType);
  return {
    cityId: draft.cityId,
    cpf: digits(draft.cpf),
    vehicleType: draft.vehicleType,
    vehiclePlate: motorized ? normalizePlate(draft.vehiclePlate) : null,
    cnhNumber: motorized ? digits(draft.cnhNumber) : null,
    pixKeyType: draft.pixKeyType,
    pixKey: draft.pixKey.trim(),
  };
}

export function draftFrom(courier: Courier): CourierDraft {
  return {
    cityId: courier.cityId,
    // O CPF não muda depois de gravado (só pelo suporte); a API ignora no PUT.
    cpf: '',
    vehicleType: courier.vehicleType,
    vehiclePlate: courier.vehiclePlate ?? '',
    cnhNumber: courier.cnhNumber ?? '',
    pixKeyType: courier.pixKeyType,
    pixKey: courier.pixKey,
  };
}

/** Documentos exigidos para enviar à análise (RN 2.4). */
export const requiredDocuments = (vehicle: VehicleType): DocumentType[] =>
  isMotorized(vehicle) ? ['SELFIE', 'CNH', 'CRLV'] : ['SELFIE'];

export const missingDocuments = (vehicle: VehicleType, sent: CourierDocument[]) =>
  requiredDocuments(vehicle).filter((type) => !sent.some((document) => document.type === type));

/** Dados e documentos só mudam com o cadastro pendente ou reprovado. */
export const isEditable = (status: CourierStatus) => status === 'PENDING' || status === 'REJECTED';

export type CourierStep = 'signup' | 'documents' | 'review' | 'rejected' | 'approved' | 'suspended';

/** Que tela o modo entregador mostra (G1 a G4, ou o início da Telas 9/13). */
export function courierStep(courier: Courier | null): CourierStep {
  if (!courier) return 'signup';
  switch (courier.status) {
    case 'PENDING':
      return 'documents';
    case 'IN_REVIEW':
      return 'review';
    case 'REJECTED':
      return 'rejected';
    case 'SUSPENDED':
      return 'suspended';
    default:
      return 'approved';
  }
}
