import { DomainError } from '@/domain/errors/DomainError';

import { loadAddresses } from '../address/addressSlice';
import { makeStore } from '../store';
import { aStore, anAddress, fakeDependencies } from '../testing/fakes';
import { loadMoreStores, loadStores, toggleFavorite } from './storefrontSlice';

const manyStores = Array.from({ length: 45 }, (_, i) => aStore({ id: `s${i}`, name: `Loja ${i}` }));

async function ready(deps = fakeDependencies({ addresses: [anAddress()], stores: manyStores })) {
  const store = makeStore(deps);
  await store.dispatch(loadAddresses());
  return { store, deps };
}

describe('vitrine', () => {
  it('lista as lojas do endereço padrão e pagina', async () => {
    const { store, deps } = await ready();
    await store.dispatch(loadStores({ feed: 'home', filter: {} }));
    expect(deps.storefront.list).toHaveBeenCalledWith('a-casa', {}, 0);
    expect(store.getState().storefront.home.items).toHaveLength(20);

    await store.dispatch(loadMoreStores({ feed: 'home' }));
    await store.dispatch(loadMoreStores({ feed: 'home' }));
    expect(store.getState().storefront.home.items).toHaveLength(45);
    await store.dispatch(loadMoreStores({ feed: 'home' }));
    expect(deps.storefront.list).toHaveBeenCalledTimes(3);
  });

  it('sem endereço padrão pede um endereço', async () => {
    const store = makeStore(fakeDependencies());
    const result = await store.dispatch(loadStores({ feed: 'home', filter: {} }));
    expect(result.payload).toMatchObject({ code: 'NO_ADDRESS' });
  });

  it('resposta antiga da busca não sobrescreve a mais nova', async () => {
    const { store, deps } = await ready();
    let release: () => void = () => undefined;
    deps.storefront.list.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({ items: [aStore({ id: 'velha' })], page: 0, size: 20, total: 1 });
        }),
    );
    const slow = store.dispatch(loadStores({ feed: 'search', filter: { query: 'p' } }));
    await store.dispatch(loadStores({ feed: 'search', filter: { query: 'loja 1' } }));
    release();
    await slow;
    expect(store.getState().storefront.search.items.map((s) => s.id)).not.toContain('velha');
  });

  it('favorito otimista volta e avisa se a API falhar', async () => {
    const { store, deps } = await ready();
    await store.dispatch(loadStores({ feed: 'home', filter: {} }));
    deps.storefront.favorite.mockRejectedValueOnce(new DomainError('NETWORK', 'Sem conexão.'));

    const pending = store.dispatch(toggleFavorite({ storeId: 's0', favorite: true }));
    expect(store.getState().storefront.home.items[0]!.favorite).toBe(true);
    await pending;
    expect(store.getState().storefront.home.items[0]!.favorite).toBe(false);
    expect(store.getState().storefront.notice).toMatch(/Não deu para favoritar/);
  });
});
