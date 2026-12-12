import type { Href } from 'expo-router';

/**
 * Rotas da compra (navegação v1.5), num lugar só.
 *
 * - As abas Início e Busca dividem a pasta `(inicio,pesquisa)`. Em empate, o Expo Router escolhe o
 *   grupo de nome que vem primeiro no alfabeto: por isso a Busca é `(pesquisa)`, e `/cliente`
 *   abre no Início.
 * - O gerador de tipos do Expo Router 58 pede `/index` no fim de `/sacola` e da loja, mas o
 *   roteador não casa esse caminho ("Unmatched Route"). Os caminhos certos ficam aqui, sem o
 *   sufixo, com o tipo afirmado uma vez (coberto por ClientNavigation.test.tsx).
 */
export type ShopTab = 'inicio' | 'pesquisa';

/** O único ponto em que o tipo gerado é contornado. */
const href = (value: string | object): Href => value as Href;

export const CART_SHEET = href('/sacola');

/** Sacola com o aviso do "Pedir de novo" (item que ficou de fora ou mudou de preço). */
export const cartSheetHref = (notice?: string | null) =>
  href({ pathname: '/sacola', params: notice ? { notice } : {} });

export const storeHref = (tab: ShopTab, id: string) =>
  href({ pathname: `/cliente/(${tab})/lojas/[id]`, params: { id } });

export const productHref = (tab: ShopTab, id: string, productId: string) =>
  href({ pathname: `/cliente/(${tab})/lojas/[id]/produto/[productId]`, params: { id, productId } });

/** Aba da compra a partir dos segmentos da rota atual (fora das abas, o Início). */
export const shopTabOf = (segments: readonly string[]): ShopTab =>
  segments.includes('(pesquisa)') ? 'pesquisa' : 'inicio';
