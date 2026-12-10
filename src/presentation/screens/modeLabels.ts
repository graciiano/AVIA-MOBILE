import type { AppMode } from '@/domain/entities/AppMode';

export const MODE_LABELS: Record<AppMode, { title: string; description: string }> = {
  cliente: { title: 'Cliente', description: 'Pedir nas lojas da sua cidade' },
  entregador: { title: 'Entregador', description: 'Aceitar e fazer entregas' },
  loja: { title: 'Loja', description: 'Receber e preparar pedidos' },
};
