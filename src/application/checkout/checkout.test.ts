import { hydrateCart } from '@/application/cart/cartSlice';
import { makeStore } from '@/application/store';
import { fakeDependencies } from '@/application/testing/fakes';
import type { Cart } from '@/domain/entities/Cart';
import {
  changeProblem,
  checkoutRequest,
  emptyDraft,
  formatCountdown,
  needsAdultConfirmation,
  parseMoney,
  paymentOptions,
  secondsLeft,
} from '@/domain/entities/Order';

import { confirmFakePix, placeOrder, previewCheckout, refreshOrder } from './checkoutSlice';

const cart: Cart = {
  storeId: 's-praca',
  storeName: 'Pizzaria da Praça',
  halfPizzaRule: 'MAX',
  items: [
    {
      key: 'k1',
      productId: 'p-marg',
      name: 'Pizza Margherita M',
      quantity: 2,
      optionIds: ['integral', 'bacon', 'bacon'],
      summary: 'Integral · 2x Bacon extra',
      notes: 'bem assada',
      unitPrice: 68.9,
      adultOnly: false,
    },
    {
      key: 'k2',
      productId: 'b-suco',
      name: 'Suco',
      quantity: 1,
      optionIds: [],
      summary: '',
      notes: null,
      unitPrice: 9,
      adultOnly: false,
      unavailable: true,
    },
  ],
};

describe('checkout (domínio)', () => {
  it('monta o corpo só com ids e quantidades, sem itens esgotados', () => {
    const request = checkoutRequest(cart, {
      ...emptyDraft('a-casa'),
      paymentMethod: 'PIX',
      changeFor: 100,
      couponCode: ' bemvindo10 ',
      notes: '  ',
    });
    expect(request).toEqual({
      storeId: 's-praca',
      type: 'DELIVERY',
      addressId: 'a-casa',
      paymentMethod: 'PIX',
      changeFor: null,
      tip: 0,
      notes: null,
      adultConfirmed: false,
      couponCode: 'BEMVINDO10',
      items: [
        {
          productId: 'p-marg',
          quantity: 2,
          optionIds: ['integral', 'bacon', 'bacon'],
          notes: 'bem assada',
        },
      ],
    });
    const pickup = checkoutRequest(cart, {
      ...emptyDraft('a-casa'),
      type: 'PICKUP',
      paymentMethod: 'CASH',
      changeFor: 200,
    });
    expect(pickup.addressId).toBeNull();
    expect(pickup.changeFor).toBe(200);
  });

  it('troco só para valor maior que o total (RN 7.1)', () => {
    expect(changeProblem(null, 50)).toBeNull();
    expect(changeProblem(100, 62.9)).toBeNull();
    expect(changeProblem(62.9, 62.9)).toMatch(/maior que o total/);
    expect(changeProblem(Number.NaN, 10)).toMatch(/maior/);
    expect(parseMoney('100')).toBe(100);
    expect(parseMoney('R$ 1.050,50')).toBe(1050.5);
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('abc')).toBeNaN();
  });

  it('cartão no app fica de fora até o provedor de pagamentos', () => {
    expect(paymentOptions(['CASH', 'CARD', 'PIX', 'PIX_ON_DELIVERY'])).toEqual([
      'PIX',
      'CASH',
      'PIX_ON_DELIVERY',
    ]);
  });

  it('+18 pede confirmação só com item +18 disponível', () => {
    expect(needsAdultConfirmation(cart)).toBe(false);
    expect(
      needsAdultConfirmation({ ...cart, items: [{ ...cart.items[0]!, adultOnly: true }] }),
    ).toBe(true);
  });

  it('contador do Pix', () => {
    const now = Date.parse('2026-12-11T12:00:00Z');
    expect(secondsLeft('2026-12-11T12:15:00Z', now)).toBe(900);
    expect(secondsLeft('2026-12-11T11:59:00Z', now)).toBe(0);
    expect(formatCountdown(900)).toBe('15:00');
    expect(formatCountdown(65)).toBe('01:05');
    expect(formatCountdown(-3)).toBe('00:00');
  });
});

describe('checkout (casos de uso)', () => {
  const pixRequest = () =>
    checkoutRequest(cart, { ...emptyDraft('a-casa'), paymentMethod: 'PIX', tip: 2 });

  async function setup(over: Parameters<typeof fakeDependencies>[0] = {}) {
    const deps = fakeDependencies({ savedCart: cart, ...over });
    const store = makeStore(deps);
    await store.dispatch(hydrateCart());
    return { deps, store };
  }

  it('prévia mostra os valores do servidor e só a mais recente vale', async () => {
    const { store } = await setup();
    const first = store.dispatch(previewCheckout(pixRequest()));
    const second = store.dispatch(previewCheckout({ ...pixRequest(), tip: 5 }));
    await Promise.all([first, second]);
    expect(store.getState().checkout.preview).toMatchObject({ tip: 5, total: 90 });
  });

  it('cupom inválido volta como erro da prévia', async () => {
    const { store } = await setup({
      checkoutError: (request) =>
        request.couponCode ? { code: 'COUPON_NOT_FOUND', message: 'Cupom não encontrado.' } : null,
    });
    await store.dispatch(previewCheckout({ ...pixRequest(), couponCode: 'NADA' }));
    expect(store.getState().checkout.previewError).toMatchObject({
      code: 'COUPON_NOT_FOUND',
      message: 'Cupom não encontrado.',
    });
  });

  it('a mesma tentativa reaproveita a chave; outro pedido, outra chave', async () => {
    let failing = true;
    const { deps, store } = await setup({
      checkoutError: () => (failing ? { code: 'NETWORK', message: 'Sem conexão.' } : null),
    });
    await store.dispatch(placeOrder(pixRequest()));
    expect(store.getState().checkout.order).toBeNull();
    failing = false;
    await store.dispatch(placeOrder(pixRequest()));
    expect(deps.orders.place.mock.calls.map(([, key]) => key)).toEqual(['k1', 'k1']);

    await store.dispatch(placeOrder({ ...pixRequest(), tip: 10 }));
    expect(deps.orders.place.mock.calls[2]![1]).toBe('k2');
  });

  it('toque duplo enquanto envia não manda de novo', async () => {
    const { deps, store } = await setup();
    await Promise.all([
      store.dispatch(placeOrder(pixRequest())),
      store.dispatch(placeOrder(pixRequest())),
    ]);
    expect(deps.orders.place).toHaveBeenCalledTimes(1);
  });

  it('pagamento na entrega esvazia a sacola; Pix só depois de pago', async () => {
    const { deps, store } = await setup();
    await store.dispatch(placeOrder(pixRequest()));
    const order = store.getState().checkout.order!;
    expect(order.status).toBe('CREATED');
    expect(store.getState().cart.cart).not.toBeNull();

    await store.dispatch(refreshOrder(order.id));
    expect(store.getState().cart.cart).not.toBeNull();
    await store.dispatch(confirmFakePix(order.id));
    expect(store.getState().checkout.order!.status).toBe('AWAITING_ACCEPTANCE');
    expect(store.getState().cart.cart).toBeNull();
    expect(deps.current().savedCart).toBeNull();

    const cash = await setup();
    await cash.store.dispatch(
      placeOrder(checkoutRequest(cart, { ...emptyDraft('a-casa'), paymentMethod: 'CASH' })),
    );
    expect(cash.store.getState().cart.cart).toBeNull();
  });
});
