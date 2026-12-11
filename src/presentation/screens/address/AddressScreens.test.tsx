import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { aPlace, anAddress, fakeDependencies } from '@/application/testing/fakes';

import { renderWithProviders } from '../../testing/render';
import { AddressListScreen } from './AddressListScreen';
import { NewAddressScreen } from './NewAddressScreen';

jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({ back: jest.fn(), canGoBack: () => false }),
}));

describe('lista de endereços', () => {
  it('marca o padrão e troca pelo escolhido', async () => {
    const deps = fakeDependencies({
      addresses: [anAddress(), anAddress({ id: 'a-trab', label: 'Trabalho', isDefault: false })],
    });
    const { store } = await renderWithProviders(<AddressListScreen />, deps);
    expect(await screen.findByRole('radio', { name: /Casa/, checked: true })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: /Trabalho/ }));
    await fireEvent.press(screen.getByText('Usar este endereço'));
    expect(deps.addresses.makeDefault).toHaveBeenCalledWith('a-trab');
    expect(store.getState().addresses.items[0]!.id).toBe('a-trab');
  });

  it('sem endereços convida a adicionar', async () => {
    await renderWithProviders(<AddressListScreen />);
    expect(await screen.findByText(/ainda não tem endereços/)).toBeOnTheScreen();
  });
});

describe('novo endereço', () => {
  it('busca, completa e salva o primeiro endereço como padrão', async () => {
    const deps = fakeDependencies({ places: [aPlace({ number: '' })] });
    const { store } = await renderWithProviders(<NewAddressScreen />, deps);
    await fireEvent.changeText(screen.getByLabelText('Buscar endereço'), 'Rua das Flores');
    await fireEvent.press(
      await screen.findByText(/Rua das Flores, 120 — Centro/, {}, { timeout: 2000 }),
    );

    expect(screen.getByRole('button', { name: 'Salvar endereço' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Número'), '120');
    await fireEvent.changeText(screen.getByLabelText('Complemento'), 'Apto 302');
    await fireEvent.press(screen.getByText('Salvar endereço'));

    await waitFor(() =>
      expect(deps.addresses.create).toHaveBeenCalledWith(
        expect.objectContaining({
          number: '120',
          complement: 'Apto 302',
          label: 'Casa',
          cityId: 'c1',
        }),
        true,
      ),
    );
    expect(store.getState().addresses.items).toHaveLength(1);
  });

  it('cidade não atendida pede o e-mail e registra o interesse', async () => {
    const deps = fakeDependencies();
    deps.geocoder.reverse.mockResolvedValueOnce(aPlace({ city: 'Itaúna', number: '88' }));
    await renderWithProviders(<NewAddressScreen />, deps);
    await fireEvent.press(screen.getByText('Usar minha localização'));
    await fireEvent.press(await screen.findByText('Salvar endereço'));

    expect(
      await screen.findByRole('header', { name: 'Ainda não chegamos em Itaúna' }),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Seu e-mail'), 'carla@email.com');
    await fireEvent.press(screen.getByText('Quero a AVIA aqui'));
    expect(deps.cities.requestCity).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'carla@email.com', city: 'Itaúna', state: 'MG' }),
    );
    expect(await screen.findByText(/Pedido anotado/)).toBeOnTheScreen();
  });

  it('sem permissão de localização explica e mantém a busca', async () => {
    const deps = fakeDependencies();
    deps.position.get.mockResolvedValueOnce(null);
    await renderWithProviders(<NewAddressScreen />, deps);
    await fireEvent.press(screen.getByText('Usar minha localização'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Busque pelo endereço/);
  });
});
