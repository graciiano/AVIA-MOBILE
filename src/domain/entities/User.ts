/** Papéis da conta (espelho de br.com.avia.identity.Role). */
export const ROLES = [
  'CUSTOMER',
  'STORE_OWNER',
  'ATTENDANT',
  'COURIER',
  'INTERNAL_ADMIN',
  'INTERNAL_OPS',
  'INTERNAL_SUPPORT',
  'INTERNAL_FINANCE',
  'INTERNAL_SALES',
] as const;

export type Role = (typeof ROLES)[number];

export type User = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  /** Tem o necessário para pedir (telefone etc., RN 2.0). */
  canPlaceOrders: boolean;
  roles: Role[];
};
