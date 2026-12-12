import { fireEvent, screen } from '@testing-library/react-native';

import { fakeDependencies } from '@/application/testing/fakes';

import { renderWithProviders } from '../../testing/render';
import { ServedCitiesScreen } from './ServedCitiesScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({ back: jest.fn(), canGoBack: () => false, push: mockPush }),
}));

const cities = [
  { id: 'it', name: 'Itajubá', state: 'MG' },
  { id: 'an', name: 'Alagoa Nova', state: 'PB' },
  { id: 'pa', name: 'Pouso Alegre', state: 'MG' },
];

beforeEach(() => mockPush.mockClear());

describe('cidades atendidas', () => {
  it('escolhe a Paraíba, lista as cidades dela e abre o endereço com a cidade', async () => {
    await renderWithProviders(<ServedCitiesScreen />, fakeDependencies({ cities }));
    expect(await screen.findByText('Escolha um estado para ver as cidades.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'PB · 1' }));
    expect(screen.getByRole('header', { name: 'Paraíba' })).toBeOnTheScreen();
    expect(screen.queryByText('Itajubá')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Alagoa Nova - PB' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/enderecos/novo',
      params: { cidade: 'an' },
    });
  });

  it('busca pelo nome dentro do estado e avisa quando não acha', async () => {
    await renderWithProviders(<ServedCitiesScreen />, fakeDependencies({ cities }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'MG · 2' }));
    expect(screen.getByText('Itajubá')).toBeOnTheScreen();
    expect(screen.getByText('Pouso Alegre')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Buscar cidade'), 'pouso');
    expect(screen.queryByText('Itajubá')).toBeNull();
    expect(screen.getByText('Pouso Alegre')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Buscar cidade'), 'recife');
    expect(screen.getByText(/Nenhuma cidade com esse nome em Minas Gerais/)).toBeOnTheScreen();
  });

  it('com um estado só, já mostra as cidades dele', async () => {
    await renderWithProviders(
      <ServedCitiesScreen />,
      fakeDependencies({ cities: [{ id: 'an', name: 'Alagoa Nova', state: 'PB' }] }),
    );
    expect(await screen.findByText('Alagoa Nova')).toBeOnTheScreen();
  });

  it('sem conexão mostra o erro e tenta de novo', async () => {
    const deps = fakeDependencies({ cities });
    deps.cities.listActive.mockRejectedValueOnce(new Error('offline'));
    await renderWithProviders(<ServedCitiesScreen />, deps);
    expect(await screen.findByRole('alert')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Tentar de novo'));
    expect(await screen.findByRole('radio', { name: 'MG · 2' })).toBeOnTheScreen();
  });
});
