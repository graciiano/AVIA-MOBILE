/** Cardápio como o cliente vê (`GET /customer/stores/{id}/menu`, RN 4.4). */
export type MenuOption = { id: string; name: string; extraPrice: number; available: boolean };

export type MenuGroup = {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  /** Sabores de pizza: o preço segue a regra da loja (maior ou média), não a soma. */
  flavor: boolean;
  options: MenuOption[];
};

export type MenuProduct = {
  id: string;
  name: string;
  description: string | null;
  photoUrl: string | null;
  price: number;
  promoPrice: number | null;
  currentPrice: number;
  available: boolean;
  adultOnly: boolean;
  tags: string[];
  prepMinutes: number | null;
  optionGroups: MenuGroup[];
};

export type MenuCategory = { id: string; name: string; products: MenuProduct[] };
export type Menu = { storeId: string; categories: MenuCategory[] };

/** Regra do meio a meio da loja: vale o sabor mais caro (padrão) ou a média. */
export type HalfPizzaRule = 'MAX' | 'AVERAGE';

/** Escolhas por grupo; o mesmo id repetido conta mais de uma vez (contador). */
export type Selection = Record<string, string[]>;

const cents = (value: number) => Math.round(value * 100);

/** Problema do grupo, ou `null` se a escolha vale (RN 4.4). */
export function groupProblem(group: MenuGroup, picks: readonly string[] = []): string | null {
  if (picks.length < group.minSelect) {
    return group.minSelect === 1
      ? `Escolha 1 em "${group.name}".`
      : `Escolha pelo menos ${group.minSelect} em "${group.name}".`;
  }
  if (picks.length > group.maxSelect) return `Escolha até ${group.maxSelect} em "${group.name}".`;
  const unavailable = group.options.find(
    (option) => picks.includes(option.id) && !option.available,
  );
  if (unavailable) return `"${unavailable.name}" está esgotado.`;
  return null;
}

export const selectionProblems = (product: MenuProduct, selection: Selection) =>
  product.optionGroups
    .map((group) => groupProblem(group, selection[group.id]))
    .filter((problem): problem is string => problem !== null);

export const canAdd = (product: MenuProduct, selection: Selection) =>
  product.available && selectionProblems(product, selection).length === 0;

/** Texto do grupo: "Escolha 1", "Escolha até 2", "Escolha de 2 a 3". */
export function groupRule(group: MenuGroup) {
  if (group.minSelect === group.maxSelect) return `Escolha ${group.minSelect}`;
  if (group.minSelect === 0) return `Escolha até ${group.maxSelect}`;
  return `Escolha de ${group.minSelect} a ${group.maxSelect}`;
}

/** Preço unitário igual ao do servidor (CatalogMenuPricing): sabores pelo maior ou pela média. */
export function unitPrice(product: MenuProduct, selection: Selection, rule: HalfPizzaRule | null) {
  let total = cents(product.currentPrice);
  for (const group of product.optionGroups) {
    const picks = selection[group.id] ?? [];
    const prices = picks
      .map((id) => group.options.find((option) => option.id === id))
      .filter((option): option is MenuOption => Boolean(option))
      .map((option) => cents(option.extraPrice));
    if (prices.length === 0) continue;
    if (!group.flavor) total += prices.reduce((sum, price) => sum + price, 0);
    else if (rule === 'AVERAGE')
      total += Math.round(prices.reduce((sum, p) => sum + p, 0) / prices.length);
    else total += Math.max(...prices);
  }
  return total / 100;
}

/** Ids na ordem dos grupos, repetidos pelo contador (formato do checkout). */
export const optionIds = (product: MenuProduct, selection: Selection) =>
  product.optionGroups.flatMap((group) => selection[group.id] ?? []);

/** Volta dos ids do checkout para as escolhas por grupo. */
export function toSelection(product: MenuProduct, ids: readonly string[]): Selection {
  const selection: Selection = {};
  for (const id of ids) {
    const group = product.optionGroups.find((g) => g.options.some((option) => option.id === id));
    if (group) (selection[group.id] ??= []).push(id);
  }
  return selection;
}

/** "Fina · 2x Bacon extra". */
export function selectionSummary(product: MenuProduct, selection: Selection) {
  return product.optionGroups
    .flatMap((group) =>
      group.options
        .map((option) => ({
          option,
          count: (selection[group.id] ?? []).filter((id) => id === option.id).length,
        }))
        .filter(({ count }) => count > 0)
        .map(({ option, count }) => (count > 1 ? `${count}x ${option.name}` : option.name)),
    )
    .join(' · ');
}

/** Escolha inicial: grupos de 1 obrigatório já vêm com a primeira opção disponível. */
export function defaultSelection(product: MenuProduct): Selection {
  const selection: Selection = {};
  for (const group of product.optionGroups) {
    if (group.minSelect === 1 && group.maxSelect === 1) {
      const first = group.options.find((option) => option.available);
      if (first) selection[group.id] = [first.id];
    }
  }
  return selection;
}

export const findProduct = (menu: Menu, productId: string) =>
  menu.categories
    .flatMap((category) => category.products)
    .find((product) => product.id === productId) ?? null;
