import { screen } from '@testing-library/react-native';

import { renderWithProviders } from '../testing/render';
import { WelcomeScreen } from './WelcomeScreen';

describe('WelcomeScreen', () => {
  it('mostra o nome do app como título', async () => {
    await renderWithProviders(<WelcomeScreen />);

    expect(screen.getByRole('header', { name: 'AVIA' })).toBeOnTheScreen();
  });
});
