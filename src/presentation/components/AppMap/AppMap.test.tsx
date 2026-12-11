import { screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../testing/render';
import { AppMap } from './AppMap';

describe('AppMap', () => {
  it('sem o módulo nativo (Expo Go, testes) mostra o aviso', async () => {
    await renderWithProviders(<AppMap center={[-44.0, -19.9]} />);
    expect(screen.getByText('Mapa indisponível nesta versão do app.')).toBeOnTheScreen();
  });
});
