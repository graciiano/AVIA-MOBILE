/** Campos que nunca saem do aparelho para o Sentry (RN 15). */
const SENSITIVE_KEYS =
  /^(email|e-mail|phone|telefone|cpf|document|documento|name|nome|token|accessToken|refreshToken|fcmToken|authorization|cookie|password|senha|code|codigo|address|endereco|latitude|longitude)$/i;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE = /\+?\d[\d ()-]{8,}\d/g;

/** Troca dados pessoais por `[filtrado]` em qualquer profundidade. */
export function scrub<T>(value: T, depth = 0): T {
  if (depth > 8) return value;
  if (typeof value === 'string') {
    return value.replace(EMAIL, '[email]').replace(PHONE, '[telefone]') as T;
  }
  if (Array.isArray(value)) return value.map((item) => scrub(item, depth + 1)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SENSITIVE_KEYS.test(key) ? '[filtrado]' : scrub(item, depth + 1);
    }
    return out as T;
  }
  return value;
}
