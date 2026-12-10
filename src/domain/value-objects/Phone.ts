/** DDD (11–99, sem zero) + 8 dígitos (fixo) ou 9 começando com 9 (celular). Igual ao back. */
const NATIONAL = /^[1-9][1-9](?:9\d{8}|[2-5]\d{7})$/;

/**
 * Espelho de `PhoneNumbers.normalizeBrazilian` da API: aceita o que a pessoa digitar e devolve
 * `55` + DDD + número, ou `null` se não for um telefone brasileiro válido.
 */
export function normalizeBrazilianPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = digits.slice(1);
  return NATIONAL.test(digits) ? `55${digits}` : null;
}

/** Máscara enquanto digita: (31) 99999-0000 ou (31) 3333-0000. */
export function maskBrazilianPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  const split = rest.length > 8 ? 5 : 4;
  if (rest.length <= split) return `(${ddd}) ${rest}`;
  return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}
