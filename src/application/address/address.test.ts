import { DomainError } from '@/domain/errors/DomainError';

import { makeStore } from '../store';
import { anAddress, fakeDependencies } from '../testing/fakes';
import {
  deleteAddress,
  loadAddresses,
  makeDefaultAddress,
  requestCity,
  saveAddress,
  selectDefaultAddress,
} from './addressSlice';

const draft = {
  label: 'Casa',
  street: 'Rua das Flores',
  number: '120',
  complement: null,
  district: 'Centro',
  zipCode: null,
  reference: null,
  latitude: -20.14,
  longitude: -44.88,
};

describe('endereços', () => {
  it('o primeiro endereço vira o padrão, com a cidade ativa do lugar', async () => {
    const deps = fakeDependencies();
    const store = makeStore(deps);
    await store.dispatch(loadAddresses());
    const result = await store
      .dispatch(saveAddress({ draft, city: 'Divinopolis', state: 'MG' }))
      .unwrap();
    expect(result.status).toBe('saved');
    expect(deps.addresses.create).toHaveBeenCalledWith({ ...draft, cityId: 'c1' }, true);
    expect(selectDefaultAddress(store.getState())?.street).toBe('Rua das Flores');
  });

  it('cidade não ativa não é salva (RN 3)', async () => {
    const deps = fakeDependencies();
    const store = makeStore(deps);
    const result = await store
      .dispatch(saveAddress({ draft, city: 'Itaúna', state: 'MG' }))
      .unwrap();
    expect(result).toEqual({ status: 'notServed', city: 'Itaúna', state: 'MG' });
    expect(deps.addresses.create).not.toHaveBeenCalled();
  });

  it('a API recusando a cidade também cai em "não atendida"', async () => {
    const deps = fakeDependencies();
    deps.addresses.create.mockRejectedValueOnce(new DomainError('ADDRESS_OUTSIDE_CITY', 'Fora.'));
    const store = makeStore(deps);
    const result = await store
      .dispatch(saveAddress({ draft, city: 'Divinópolis', state: 'MG' }))
      .unwrap();
    expect(result.status).toBe('notServed');
  });

  it('troca o padrão e, ao excluir o padrão, relê a lista', async () => {
    const deps = fakeDependencies({
      addresses: [anAddress(), anAddress({ id: 'a-trab', label: 'Trabalho', isDefault: false })],
    });
    const store = makeStore(deps);
    await store.dispatch(loadAddresses());
    await store.dispatch(makeDefaultAddress('a-trab'));
    expect(selectDefaultAddress(store.getState())?.id).toBe('a-trab');

    await store.dispatch(deleteAddress('a-trab'));
    expect(store.getState().addresses.items.map((a) => a.id)).toEqual(['a-casa']);
    expect(selectDefaultAddress(store.getState())?.id).toBe('a-casa');
  });

  it('pede a cidade nova como lead', async () => {
    const deps = fakeDependencies();
    const store = makeStore(deps);
    await store.dispatch(
      requestCity({ name: 'Ana', email: 'ana@x.com', city: 'Itaúna', state: 'MG' }),
    );
    expect(deps.cities.requestCity).toHaveBeenCalledWith({
      name: 'Ana',
      email: 'ana@x.com',
      city: 'Itaúna',
      state: 'MG',
    });
  });
});
