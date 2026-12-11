import { pauseLabel, searchStock, type StockProduct } from './StoreOperation';

const product = (name: string, options: string[] = []): StockProduct => ({
  id: name,
  categoryId: 'c1',
  name,
  available: true,
  options: options.map((option) => ({
    id: option,
    name: option,
    groupName: 'Sabor',
    available: true,
  })),
});

describe('pausa e esgotados (RN 4.3)', () => {
  it('mostra quanto falta para a pausa acabar, ou que vale até retomar', () => {
    const now = new Date('2026-12-11T12:00:00Z').getTime();
    const base = { open: false, paused: true, pauseReason: 'Muito movimento' };
    expect(pauseLabel({ ...base, pausedUntil: '2026-12-11T12:14:10Z' }, now)).toBe(
      'Pausada · volta sozinha em 15 min',
    );
    expect(pauseLabel({ ...base, pausedUntil: null }, now)).toBe('Pausada até você retomar');
  });

  it('busca sem acento nem caixa, também nas opções', () => {
    const products = [product('Pão de Queijo'), product('Pizza', ['Calabresa', 'Muçarela'])];
    expect(searchStock(products, 'pao').map((p) => p.name)).toEqual(['Pão de Queijo']);
    expect(searchStock(products, 'MUCA').map((p) => p.name)).toEqual(['Pizza']);
    expect(searchStock(products, '  ')).toHaveLength(2);
  });
});
