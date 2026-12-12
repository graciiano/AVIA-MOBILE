import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { aPlace, anAddress, fakeDependencies } from '@/application/testing/fakes';

import { renderWithProviders } from '../../testing/render';
import { AddressListScreen } from './AddressListScreen';
import { EditAddressScreen } from './EditAddressScreen';
import { NewAddressScreen } from './NewAddressScreen';

const params: { id?: string; cidade?: string } = { id: 'a-casa' };
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({ back: jest.fn(), canGoBack: () => false, push: jest.fn() }),
  useLocalSearchParams: () => params,
}));

afterEach(() => {
  delete params.cidade;
});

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

  it('o endereço recém-criado já vem marcado na lista', async () => {
    const deps = fakeDependencies({
      addresses: [anAddress(), anAddress({ id: 'a-novo', label: 'Trabalho', isDefault: false })],
    });
    const { store } = await renderWithProviders(<AddressListScreen />, deps);
    store.dispatch({
      type: 'addresses/save/fulfilled',
      payload: {
        status: 'saved',
        updated: false,
        address: anAddress({ id: 'a-novo', label: 'Trabalho', isDefault: false }),
      },
    });
    expect(await screen.findByRole('radio', { name: /Trabalho/, checked: true })).toBeOnTheScreen();
  });

  it('excluir pede confirmação antes', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const deps = fakeDependencies({
      addresses: [anAddress(), anAddress({ id: 'a-trab', label: 'Trabalho', isDefault: false })],
    });
    await renderWithProviders(<AddressListScreen />, deps);
    await fireEvent.press(await screen.findByRole('button', { name: 'Excluir Trabalho' }));
    expect(deps.addresses.remove).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0]![2]!;
    buttons.find((button) => button.text === 'Excluir')!.onPress!();
    await waitFor(() => expect(deps.addresses.remove).toHaveBeenCalledWith('a-trab'));
    alert.mockRestore();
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

  it('digitado à mão: escolhe a cidade, acha o ponto pelo endereço e salva', async () => {
    const deps = fakeDependencies();
    deps.geocoder.search.mockResolvedValueOnce([aPlace({ latitude: -20.15, longitude: -44.89 })]);
    await renderWithProviders(<NewAddressScreen />, deps);

    await fireEvent.press(screen.getByText('Digitar o endereço'));
    await fireEvent.changeText(screen.getByLabelText('Rua'), 'Rua Goiás');
    await fireEvent.changeText(screen.getByLabelText('Número'), '45');
    await fireEvent.changeText(screen.getByLabelText('Bairro'), 'Centro');
    await fireEvent.changeText(screen.getByLabelText('CEP (opcional)'), '35500-024');
    expect(screen.getByRole('button', { name: 'Salvar endereço' })).toBeDisabled();
    await fireEvent.press(await screen.findByText('Divinópolis - MG'));
    await fireEvent.press(screen.getByText('Salvar endereço'));

    expect(deps.geocoder.search).toHaveBeenCalledWith('Rua Goiás, 45 - Centro, Divinópolis - MG');
    await waitFor(() =>
      expect(deps.addresses.create).toHaveBeenCalledWith(
        expect.objectContaining({
          street: 'Rua Goiás',
          number: '45',
          zipCode: '35500024',
          cityId: 'c1',
          latitude: -20.15,
          longitude: -44.89,
        }),
        true,
      ),
    );
  });

  it('digitado à mão sem ponto no mapa avisa e não salva', async () => {
    const deps = fakeDependencies();
    // Sem resultado com número e bairro nem só com a rua.
    deps.geocoder.search.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    await renderWithProviders(<NewAddressScreen />, deps);

    await fireEvent.press(screen.getByText('Digitar o endereço'));
    await fireEvent.changeText(screen.getByLabelText('Rua'), 'Rua Inexistente');
    await fireEvent.changeText(screen.getByLabelText('Número'), '1');
    await fireEvent.changeText(screen.getByLabelText('Bairro'), 'Nenhum');
    await fireEvent.press(await screen.findByText('Divinópolis - MG'));
    await fireEvent.press(screen.getByText('Salvar endereço'));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Não achamos esse endereço/);
    expect(deps.addresses.create).not.toHaveBeenCalled();
  });

  it('vindo de Cidades atendidas, abre digitado com a cidade já escolhida', async () => {
    params.cidade = 'c1';
    const deps = fakeDependencies();
    deps.geocoder.search.mockResolvedValueOnce([aPlace({ latitude: -20.15, longitude: -44.89 })]);
    await renderWithProviders(<NewAddressScreen />, deps);

    expect(
      await screen.findByRole('radio', { name: /Divinópolis - MG/, checked: true }),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Rua'), 'Rua Goiás');
    await fireEvent.changeText(screen.getByLabelText('Número'), '45');
    await fireEvent.changeText(screen.getByLabelText('Bairro'), 'Centro');
    await fireEvent.press(screen.getByText('Salvar endereço'));
    await waitFor(() =>
      expect(deps.addresses.create).toHaveBeenCalledWith(
        expect.objectContaining({ cityId: 'c1' }),
        true,
      ),
    );
  });

  it('localização que chega depois de escolher digitar à mão é ignorada', async () => {
    const deps = fakeDependencies();
    let answer: (value: { latitude: number; longitude: number }) => void = () => undefined;
    deps.position.get.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await renderWithProviders(<NewAddressScreen />, deps);
    // Sem await: o GPS ainda não respondeu.
    void fireEvent.press(screen.getByText('Usar minha localização'));
    expect(await screen.findByRole('button', { name: /Buscando sua localização/ })).toBeDisabled();

    await fireEvent.press(screen.getByText('Digitar o endereço'));
    answer({ latitude: -20.14, longitude: -44.88 });
    // Continua no formulário digitado (cidade e CEP), sem trocar pelo lugar do GPS.
    expect(await screen.findByLabelText('CEP (opcional)')).toBeOnTheScreen();
    expect(screen.getByLabelText('Rua')).toHaveDisplayValue('');
  });

  it('sem permissão de localização explica e mantém a busca', async () => {
    const deps = fakeDependencies();
    deps.position.get.mockResolvedValueOnce(null);
    await renderWithProviders(<NewAddressScreen />, deps);
    await fireEvent.press(screen.getByText('Usar minha localização'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Busque pelo endereço/);
  });

  it('edita um endereço salvo sem mexer no pino, mantendo a cidade', async () => {
    const deps = fakeDependencies({
      addresses: [anAddress({ label: 'Casa da mãe', complement: null, reference: null })],
    });
    await renderWithProviders(<EditAddressScreen />, deps);
    expect(await screen.findByDisplayValue('Rua das Flores')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Casa da mãe')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Ponto de referência'), 'Portão azul');
    await fireEvent.press(screen.getByText('Salvar endereço'));
    await waitFor(() =>
      expect(deps.addresses.update).toHaveBeenCalledWith(
        'a-casa',
        expect.objectContaining({ reference: 'Portão azul', label: 'Casa da mãe', cityId: 'c1' }),
      ),
    );
    expect(deps.cities.listActive).not.toHaveBeenCalled();
  });
});
