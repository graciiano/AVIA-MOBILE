import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../testing/render';
import { PermissionPrimer } from './PermissionPrimer';

describe('PermissionPrimer', () => {
  it('explica e chama o pedido só ao tocar', async () => {
    const onAllow = jest.fn();
    const onSkip = jest.fn();
    await renderWithProviders(
      <PermissionPrimer
        title="Localização"
        reason="Para achar o endereço."
        onAllow={onAllow}
        onSkip={onSkip}
      />,
    );
    expect(screen.getByText('Para achar o endereço.')).toBeOnTheScreen();
    expect(onAllow).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Permitir'));
    await fireEvent.press(screen.getByText('Agora não'));
    expect(onAllow).toHaveBeenCalledTimes(1);
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('recusada no sistema leva aos ajustes', async () => {
    const onOpenSettings = jest.fn();
    await renderWithProviders(
      <PermissionPrimer
        title="Câmera"
        reason="Para os documentos."
        onAllow={jest.fn()}
        blocked
        onOpenSettings={onOpenSettings}
      />,
    );
    expect(screen.queryByText('Permitir')).toBeNull();
    await fireEvent.press(screen.getByText('Abrir ajustes'));
    expect(onOpenSettings).toHaveBeenCalled();
  });
});
