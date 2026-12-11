import { formatMoney, hasActiveFilters, storeQuery, storeSummary } from './Store';

describe('vitrine', () => {
  it('monta a query só com os filtros ativos', () => {
    expect(storeQuery('a1', {})).toEqual({ addressId: 'a1', page: '0', size: '20' });
    expect(
      storeQuery(
        'a1',
        {
          query: '  pizza ',
          category: 'PIZZERIA',
          openNow: true,
          freeDelivery: true,
          maxMinutes: 30,
          favoritesOnly: true,
          minRating: 4.5,
          sort: 'FEE',
        },
        2,
      ),
    ).toEqual({
      addressId: 'a1',
      page: '2',
      size: '20',
      q: 'pizza',
      category: 'PIZZERIA',
      openNow: 'true',
      maxFee: '0',
      maxMinutes: '30',
      favoritesOnly: 'true',
      minRating: '4.5',
      sort: 'FEE',
    });
  });

  it('relevância é o padrão e não conta como filtro', () => {
    expect(storeQuery('a1', { sort: 'RELEVANCE' }).sort).toBeUndefined();
    expect(hasActiveFilters({ sort: 'RELEVANCE', query: 'x' })).toBe(false);
    expect(hasActiveFilters({ openNow: true })).toBe(true);
  });

  it('formata valores e o resumo do card', () => {
    expect(formatMoney(5)).toBe('R$ 5,00');
    expect(formatMoney(1234.5)).toBe('R$ 1.234,50');
    expect(
      storeSummary({ rating: 4.9, isNew: false, minMinutes: 25, maxMinutes: 35, deliveryFee: 5 }),
    ).toBe('4.9 · 25–35 min · R$ 5,00');
    expect(
      storeSummary({ rating: null, isNew: true, minMinutes: 30, maxMinutes: 45, deliveryFee: 0 }),
    ).toBe('Novo · 30–45 min · Entrega grátis');
  });
});
