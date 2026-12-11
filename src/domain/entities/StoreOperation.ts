/** Pausa e esgotados da loja no celular (`/operation`, `/pause`, `/resume`, disponibilidade; RN 4.3). */

/** Situação agora (`GET /store/stores/{id}/operation`). */
export type OperationStatus = {
  /** Recebendo pedidos (aberta pelo horário e sem pausa). */
  open: boolean;
  paused: boolean;
  pauseReason: string | null;
  /** `null` com pausa: vale até retomar. */
  pausedUntil: string | null;
};

export const PAUSE_REASONS = ['Muito movimento', 'Falta de entregador', 'Outro'] as const;

/** Durações da pausa em minutos; `null` = até retomar (RN 4.3). */
export const PAUSE_DURATIONS: { minutes: number | null; label: string }[] = [
  { minutes: 15, label: '15 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 hora' },
  { minutes: null, label: 'Até eu retomar' },
];

export function pauseLabel(status: OperationStatus, now: number): string {
  if (!status.pausedUntil) return 'Pausada até você retomar';
  const minutes = Math.max(1, Math.ceil((new Date(status.pausedUntil).getTime() - now) / 60_000));
  return `Pausada · volta sozinha em ${minutes} min`;
}

/** Produto do cardápio com as opções, só o que a tela de esgotados precisa. */
export type StockProduct = {
  id: string;
  categoryId: string;
  name: string;
  available: boolean;
  options: { id: string; name: string; groupName: string; available: boolean }[];
};

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Busca sem acento nem caixa, no nome do produto ou de uma opção. */
export function searchStock(products: StockProduct[], query: string): StockProduct[] {
  const term = normalize(query);
  if (!term) return products;
  return products.filter(
    (product) =>
      normalize(product.name).includes(term) ||
      product.options.some((option) => normalize(option.name).includes(term)),
  );
}
