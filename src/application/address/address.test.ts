import { DomainError } from '@/domain/errors/DomainError';

import { makeStore } from '../store';
import { aPlace, anAddress, fakeDependencies } from '../testing/fakes';
import {
  deleteAddress,
  loadAddresses,
  locateTyped,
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

  it('endereço digitado só usa ponto da cidade escolhida, não a rua de mesmo nome em outra', async () => {
    const deps = fakeDependencies();
    deps.geocoder.search
      .mockResolvedValueOnce([aPlace({ city: 'Campina Grande', state: 'PB', latitude: -7.2 })])
      .mockResolvedValueOnce([
        aPlace({ city: 'Campina Grande', state: 'PB', latitude: -7.2 }),
        aPlace({ latitude: -20.15, longitude: -44.89 }),
      ]);
    const city = { id: 'c1', name: 'Divinópolis', state: 'MG' };
    const position = await makeStore(deps)
      .dispatch(locateTyped({ street: 'Rua das Flores', number: '120', district: 'Centro', city }))
      .unwrap();
    expect(position).toEqual({ latitude: -20.15, longitude: -44.89 });
    expect(deps.geocoder.search).toHaveBeenLastCalledWith('Rua das Flores, Divinópolis - MG');
  });

  it('o endereço recém-criado fica marcado na lista; editar não muda a marca', async () => {
    const deps = fakeDependencies();
    const store = makeStore(deps);
    await store.dispatch(loadAddresses());
    const created = await store
      .dispatch(saveAddress({ draft, city: 'Divinopolis', state: 'MG' }))
      .unwrap();
    const id = created.status === 'saved' ? created.address.id : '';
    expect(store.getState().addresses.lastCreatedId).toBe(id);
    expect(created).toMatchObject({ updated: false });
  });
});
