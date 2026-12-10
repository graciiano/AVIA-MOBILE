import { render, screen } from '@testing-library/react-native';

import { WelcomeScreen } from './WelcomeScreen';

describe('WelcomeScreen', () => {
  it('mostra o nome do app como título', async () => {
    await render(<WelcomeScreen />);

    expect(screen.getByRole('header', { name: 'AVIA' })).toBeOnTheScreen();
  });
});
