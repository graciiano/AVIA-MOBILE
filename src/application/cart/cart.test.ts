import { makeStore } from '../store';
import { aMenu, aProduct, fakeDependencies } from '../testing/fakes';
import { missingForMinimum } from '@/domain/entities/Cart';

import { addToCart, changeQuantity, hydrateCart, refreshCart } from './cartSlice';

const store = { storeId: 's-praca', storeName: 'Pizzaria da Praça', halfPizzaRule: 'MAX' as const };
const item = {
  productId: 'p-marg',
  name: 'Pizza Margherita M',
  quantity: 1,
  optionIds: ['trad'],
  summary: 'Tradicional',
  notes: null,
  unitPrice: 52.9,
  adultOnly: false,
};

describe('sacola', () => {
  it('fica guardada no aparelho e volta ao abrir o app', async () => {
    const deps = fakeDependencies();
    await makeStore(deps).dispatch(addToCart({ store, item }));
    expect(deps.current().savedCart?.items).toHaveLength(1);

    const reopened = makeStore(fakeDependencies({ savedCart: deps.current().savedCart }));
    await reopened.dispatch(hydrateCart());
    expect(reopened.getState().cart.cart?.storeName).toBe('Pizzaria da Praça');
  });

  it('item de outra loja pede confirmação e, com ela, começa de novo', async () => {
    const deps = fakeDependencies();
    const app = makeStore(deps);
    await app.dispatch(addToCart({ store, item }));
    const other = { storeId: 's-brasa', storeName: 'Hamburgueria Brasa', halfPizzaRule: null };
    const asked = await app
      .dispatch(addToCart({ store: other, item: { ...item, productId: 'x' } }))
      .unwrap();
    expect(asked).toEqual({ status: 'otherStore', currentStore: 'Pizzaria da Praça' });
    expect(app.getState().cart.cart?.storeId).toBe('s-praca');

    await app.dispatch(
      addToCart({ store: other, item: { ...item, productId: 'x' }, replace: true }),
    );
    expect(app.getState().cart.cart).toMatchObject({
      storeId: 's-brasa',
      items: [{ productId: 'x' }],
    });
  });

  it('zerar o último item esvazia a sacola', async () => {
    const deps = fakeDependencies();
    const app = makeStore(deps);
    await app.dispatch(addToCart({ store, item }));
    const key = app.getState().cart.cart!.items[0]!.key;
    await app.dispatch(changeQuantity({ key, quantity: 0 }));
    expect(app.getState().cart.cart).toBeNull();
    expect(deps.current().savedCart).toBeNull();
  });

  it('ao abrir a sacola mostra o preço novo do cardápio', async () => {
    const menu = aMenu();
    menu.categories[0]!.products[0] = aProduct({ currentPrice: 59.9 });
    const deps = fakeDependencies({ menu });
    const app = makeStore(deps);
    await app.dispatch(addToCart({ store, item }));
    await app.dispatch(refreshCart());
    expect(app.getState().cart.cart!.items[0]!.unitPrice).toBe(59.9);
  });

  it('mostra quanto falta para o pedido mínimo, com o mínimo atualizado a cada item', async () => {
    const app = makeStore(fakeDependencies());
    await app.dispatch(addToCart({ store, item: { ...item, unitPrice: 9.9 } }));
    expect(missingForMinimum(app.getState().cart.cart)).toBe(0);
    // Sacola salva antes do campo ganha o mínimo no próximo item.
    await app.dispatch(
      addToCart({ store: { ...store, minOrderValue: 20 }, item: { ...item, unitPrice: 9.9 } }),
    );
    expect(missingForMinimum(app.getState().cart.cart)).toBe(0.2);
  });
});
