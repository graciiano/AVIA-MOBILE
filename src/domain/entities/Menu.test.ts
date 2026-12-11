import { addItem, repriceCart, setQuantity, subtotal, type Cart } from './Cart';
import {
  canAdd,
  defaultSelection,
  groupProblem,
  groupRule,
  optionIds,
  selectionSummary,
  toSelection,
  unitPrice,
  type Menu,
  type MenuGroup,
  type MenuProduct,
} from './Menu';

const group = (over: Partial<MenuGroup>): MenuGroup => ({
  id: 'g',
  name: 'Grupo',
  minSelect: 0,
  maxSelect: 1,
  flavor: false,
  options: [],
  ...over,
});

const pizza: MenuProduct = {
  id: 'p-marg',
  name: 'Pizza Margherita M',
  description: null,
  photoUrl: null,
  price: 52.9,
  promoPrice: null,
  currentPrice: 52.9,
  available: true,
  adultOnly: false,
  tags: [],
  prepMinutes: 30,
  optionGroups: [
    group({
      id: 'massa',
      name: 'Escolha a massa',
      minSelect: 1,
      maxSelect: 1,
      options: [
        { id: 'trad', name: 'Tradicional', extraPrice: 0, available: true },
        { id: 'integral', name: 'Integral', extraPrice: 4, available: true },
      ],
    }),
    group({
      id: 'sabores',
      name: 'Sabores',
      minSelect: 2,
      maxSelect: 3,
      flavor: true,
      options: [
        { id: 'calabresa', name: 'Calabresa', extraPrice: 10, available: true },
        { id: 'quatro', name: 'Quatro queijos', extraPrice: 15, available: true },
        { id: 'atum', name: 'Atum', extraPrice: 12.5, available: false },
      ],
    }),
    group({
      id: 'adicionais',
      name: 'Adicionais',
      minSelect: 0,
      maxSelect: 2,
      options: [{ id: 'bacon', name: 'Bacon extra', extraPrice: 6, available: true }],
    }),
  ],
};

describe('complementos (RN 4.4)', () => {
  it('"escolha 2 a 3" bloqueia com 1 e libera com 2', () => {
    const sabores = pizza.optionGroups[1]!;
    expect(groupProblem(sabores, ['calabresa'])).toBe('Escolha pelo menos 2 em "Sabores".');
    expect(groupProblem(sabores, ['calabresa', 'quatro'])).toBeNull();
    expect(groupProblem(sabores, ['calabresa', 'quatro', 'calabresa', 'quatro'])).toBe(
      'Escolha até 3 em "Sabores".',
    );
    expect(groupProblem(sabores, ['calabresa', 'atum'])).toBe('"Atum" está esgotado.');
  });

  it('só adiciona com todos os mínimos e produto disponível', () => {
    const selection = defaultSelection(pizza);
    expect(selection).toEqual({ massa: ['trad'] });
    expect(canAdd(pizza, selection)).toBe(false);
    expect(canAdd(pizza, { ...selection, sabores: ['calabresa', 'quatro'] })).toBe(true);
    expect(
      canAdd({ ...pizza, available: false }, { ...selection, sabores: ['calabresa', 'quatro'] }),
    ).toBe(false);
  });

  it('descreve a regra do grupo', () => {
    expect(groupRule(pizza.optionGroups[0]!)).toBe('Escolha 1');
    expect(groupRule(pizza.optionGroups[1]!)).toBe('Escolha de 2 a 3');
    expect(groupRule(pizza.optionGroups[2]!)).toBe('Escolha até 2');
  });
});

describe('preço como o servidor', () => {
  const selection = {
    massa: ['integral'],
    sabores: ['calabresa', 'quatro'],
    adicionais: ['bacon', 'bacon'],
  };

  it('sabores pelo maior (padrão) e adicionais somados com o contador', () => {
    // 52,90 + 4 (integral) + 15 (maior sabor) + 2 x 6 (bacon)
    expect(unitPrice(pizza, selection, 'MAX')).toBe(83.9);
    expect(unitPrice(pizza, selection, null)).toBe(83.9);
  });

  it('sabores pela média, arredondada ao centavo', () => {
    // média de 10 e 15 = 12,50
    expect(unitPrice(pizza, selection, 'AVERAGE')).toBe(81.4);
    expect(
      unitPrice(pizza, { sabores: ['calabresa', 'quatro', 'calabresa'] }, 'AVERAGE'),
      // (10 + 15 + 10) / 3 = 11,666… → 11,67
    ).toBe(64.57);
  });

  it('ids do checkout na ordem dos grupos e de volta', () => {
    const ids = optionIds(pizza, selection);
    expect(ids).toEqual(['integral', 'calabresa', 'quatro', 'bacon', 'bacon']);
    expect(toSelection(pizza, ids)).toEqual(selection);
    expect(selectionSummary(pizza, selection)).toBe(
      'Integral · Calabresa · Quatro queijos · 2x Bacon extra',
    );
  });
});

describe('sacola (RN 5)', () => {
  const store = { storeId: 's1', storeName: 'Pizzaria da Praça', halfPizzaRule: 'MAX' as const };
  const item = {
    productId: 'p-marg',
    name: 'Pizza Margherita M',
    quantity: 1,
    optionIds: ['trad', 'calabresa', 'quatro'],
    summary: '',
    notes: null,
    unitPrice: 67.9,
    adultOnly: false,
  };

  it('junta itens iguais e soma o subtotal', () => {
    let cart = addItem(null, store, item);
    cart = addItem(cart, store, { ...item, optionIds: ['quatro', 'calabresa', 'trad'] });
    cart = addItem(cart, store, { ...item, notes: 'sem cebola' });
    expect(cart.items.map((i) => i.quantity)).toEqual([2, 1]);
    expect(subtotal(cart)).toBe(203.7);
  });

  it('recusa item de outra loja', () => {
    const cart = addItem(null, store, item);
    expect(() => addItem(cart, { ...store, storeId: 's2' }, item)).toThrow();
  });

  it('quantidade zero tira o item e a sacola vazia some', () => {
    const cart = addItem(null, store, item);
    expect(setQuantity(cart, cart.items[0]!.key, 3)!.items[0]!.quantity).toBe(3);
    expect(setQuantity(cart, cart.items[0]!.key, 0)).toBeNull();
  });

  it('confere com o cardápio: preço novo e esgotados fora do subtotal', () => {
    const cart: Cart = addItem(null, store, item);
    const menu: Menu = {
      storeId: 's1',
      categories: [{ id: 'c', name: 'Pizzas', products: [{ ...pizza, currentPrice: 60 }] }],
    };
    expect(repriceCart(cart, menu).items[0]).toMatchObject({ unitPrice: 75, unavailable: false });

    const soldOut: Menu = {
      ...menu,
      categories: [{ id: 'c', name: 'Pizzas', products: [{ ...pizza, available: false }] }],
    };
    const repriced = repriceCart(cart, soldOut);
    expect(repriced.items[0]!.unavailable).toBe(true);
    expect(subtotal(repriced)).toBe(0);
  });
});
