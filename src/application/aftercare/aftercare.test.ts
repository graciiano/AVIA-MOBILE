import { reorder } from '@/application/cart/cartSlice';
import { makeStore } from '@/application/store';
import { aMenu, anOrderDetail, fakeDependencies } from '@/application/testing/fakes';
import {
  canOpenIncident,
  canReview,
  reorderCart,
  reorderNotice,
  reviewComment,
} from '@/domain/entities/Aftercare';
import type { Cart } from '@/domain/entities/Cart';
import type { OrderDetail } from '@/domain/entities/Tracking';

import { loadHistory, openIncident, submitReview } from './aftercareSlice';

const delivered = (over: Partial<OrderDetail> = {}) =>
  anOrderDetail({
    status: 'DELIVERED',
    deliveredAt: '2026-12-11T12:40:00Z',
    items: [
      {
        productId: 'p-marg',
        name: 'Pizza Margherita M',
        quantity: 1,
        total: 62.9,
        notes: 'bem assada',
        optionIds: ['integral', 'bacon'],
      },
      {
        productId: 'p-suco',
        name: 'Suco de laranja',
        quantity: 2,
        total: 18,
        notes: null,
        optionIds: [],
      },
      {
        productId: 'p-cala',
        name: 'Pizza Calabresa G',
        quantity: 1,
        total: 54.9,
        notes: null,
        optionIds: [],
      },
    ],
    ...over,
  });

const cartStore = { storeId: 's-praca', storeName: 'Pizzaria da Praça', halfPizzaRule: null };

describe('depois da entrega (domínio)', () => {
  it('pedir de novo: preço de hoje e item esgotado fica de fora', () => {
    const outcome = reorderCart(delivered(), aMenu(), cartStore);
    expect(
      outcome.cart!.items.map((item) => [item.productId, item.quantity, item.unitPrice]),
    ).toEqual([
      ['p-marg', 1, 62.9],
      ['p-cala', 1, 44.9],
    ]);
    expect(outcome.cart!.items[0]).toMatchObject({
      notes: 'bem assada',
      summary: 'Integral · Bacon extra',
    });
    expect(outcome.missing).toEqual(['Suco de laranja']);
    expect(outcome.repriced).toEqual(['Pizza Calabresa G']);
    expect(reorderNotice(outcome)).toBe(
      'Suco de laranja ficou de fora: esgotou ou saiu do cardápio. O preço mudou: Pizza Calabresa G.',
    );
  });

  it('opção que sumiu do cardápio também deixa o item de fora', () => {
    const outcome = reorderCart(
      delivered({
        items: [
          {
            productId: 'p-marg',
            name: 'Pizza Margherita M',
            quantity: 1,
            total: 54.9,
            notes: null,
            optionIds: ['trad', 'azeitona'],
          },
        ],
      }),
      aMenu(),
      cartStore,
    );
    expect(outcome.cart).toBeNull();
    expect(outcome.missing).toEqual(['Pizza Margherita M']);
  });

  it('prazos: avaliar em 7 dias e ocorrência em 48 h', () => {
    const at = Date.parse('2026-12-11T12:40:00Z');
    const order = delivered();
    expect(canReview(order, at + 6 * 24 * 3600_000)).toBe(true);
    expect(canReview(order, at + 8 * 24 * 3600_000)).toBe(false);
    expect(canReview(anOrderDetail(), at)).toBe(false);
    expect(canOpenIncident(order, at + 47 * 3600_000)).toBe(true);
    expect(canOpenIncident(order, at + 49 * 3600_000)).toBe(false);
    expect(canOpenIncident(anOrderDetail({ status: 'CANCELED' }), at)).toBe(false);
  });

  it('motivos entram no começo do comentário', () => {
    expect(reviewComment(['Chegou quente', 'Bem embalado'], '  Ótima!  ')).toBe(
      'Chegou quente · Bem embalado. Ótima!',
    );
    expect(reviewComment([], '   ')).toBeNull();
  });
});

describe('depois da entrega (casos de uso)', () => {
  it('avaliar duas vezes o mesmo pedido não é possível', async () => {
    const deps = fakeDependencies({ details: [delivered()] });
    const store = makeStore(deps);
    const draft = { storeRating: 5, courierRating: 4, comment: null };
    await store.dispatch(submitReview({ orderId: 'o1', draft }));
    expect(store.getState().aftercare.reviews.o1).toMatchObject({ storeRating: 5 });

    const again = await store.dispatch(submitReview({ orderId: 'o1', draft }));
    expect(submitReview.rejected.match(again)).toBe(true);
    expect(again.payload).toMatchObject({ code: 'REVIEW_ALREADY_EXISTS' });
  });

  it('ocorrência vai com tipo, descrição e fotos; erro da API volta', async () => {
    const deps = fakeDependencies({ details: [delivered()] });
    const store = makeStore(deps);
    const photo = { uri: 'file:///foto.jpg', name: 'foto.jpg', type: 'image/jpeg' };
    await store.dispatch(
      openIncident({
        orderId: 'o1',
        type: 'MISSING_ITEM',
        description: ' Faltou o suco ',
        photos: [photo],
      }),
    );
    expect(deps.support.open).toHaveBeenCalledWith('o1', 'MISSING_ITEM', 'Faltou o suco', [photo]);

    const late = makeStore(
      fakeDependencies({
        supportError: { code: 'SUPPORT_WINDOW_CLOSED', message: 'Prazo encerrado.' },
      }),
    );
    const result = await late.dispatch(
      openIncident({ orderId: 'o1', type: 'OTHER', description: 'x', photos: [] }),
    );
    expect(result.payload).toMatchObject({ code: 'SUPPORT_WINDOW_CLOSED' });
  });

  it('histórico paginado sem repetir e sem pedir além do fim', async () => {
    const details = Array.from({ length: 25 }, (_, i) => anOrderDetail({ id: `o${i + 1}` }));
    const deps = fakeDependencies({ details });
    const store = makeStore(deps);
    await store.dispatch(loadHistory({ reset: true }));
    await store.dispatch(loadHistory());
    await store.dispatch(loadHistory());
    expect(store.getState().aftercare.history.items).toHaveLength(25);
    expect(deps.orders.list).toHaveBeenCalledTimes(2);
  });

  it('pedir de novo monta a sacola e pergunta antes de trocar de loja', async () => {
    const other: Cart = {
      storeId: 's-outra',
      storeName: 'Outra Loja',
      halfPizzaRule: null,
      items: [
        {
          key: 'x',
          productId: 'p-x',
          name: 'X',
          quantity: 1,
          optionIds: [],
          summary: '',
          notes: null,
          unitPrice: 10,
          adultOnly: false,
        },
      ],
    };
    const deps = fakeDependencies({ savedCart: other });
    const store = makeStore(deps);
    const first = await store.dispatch(reorder({ order: delivered() }));
    expect(first.payload).toEqual({ status: 'otherStore', currentStore: 'Outra Loja' });
    expect(store.getState().cart.cart!.storeId).toBe('s-outra');

    const replaced = await store.dispatch(reorder({ order: delivered(), replace: true }));
    expect(replaced.payload).toMatchObject({ status: 'added' });
    expect(store.getState().cart.cart!.items.map((item) => item.productId)).toEqual([
      'p-marg',
      'p-cala',
    ]);
    expect(deps.current().savedCart!.storeId).toBe('s-praca');
  });
});
