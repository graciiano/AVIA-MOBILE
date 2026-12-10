/**
 * Endereço da API. Vem de `EXPO_PUBLIC_API_URL` (arquivo `.env`, veja `.env.example`).
 * No emulador Android, `localhost` do computador é `10.0.2.2`; no celular, use o IP da rede.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080').replace(
  /\/$/,
  '',
);
