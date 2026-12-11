import { act, fireEvent, screen } from '@testing-library/react-native';
import { Share } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { watchConnectivity } from '@/application/connectivity/connectivitySlice';
import { restoreSession } from '@/application/session/sessionSlice';
import { aUser, fakeDependencies } from '@/application/testing/fakes';
import { OfflineBanner } from '@/presentation/components';

import { renderWithProviders } from '../../testing/render';
import { ProfileScreen } from './ProfileScreen';
import { TermsScreen } from './TermsScreen';

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => mockRouter,
}));

const signedIn = (store: { dispatch: (action: unknown) => unknown }) =>
  store.dispatch(restoreSession()) as Promise<unknown>;

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const banner = (
  <SafeAreaProvider initialMetrics={metrics}>
    <OfflineBanner />
  </SafeAreaProvider>
);

const tokens = { accessToken: 'a', refreshToken: 'r' };

beforeEach(() => jest.clearAllMocks());

describe('Perfil (F4)', () => {
  it('mostra os dados e salva o telefone de contato', async () => {
    const deps = fakeDependencies({ tokens, user: aUser(['CUSTOMER'], { phone: null }) });
    const { store } = await renderWithProviders(<ProfileScreen />, deps, signedIn);

    expect(screen.getByText('Ana')).toBeOnTheScreen();
    expect(screen.getByText('ana@exemplo.com')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Adicionar'));
    await fireEvent.changeText(screen.getByLabelText('Celular com DDD'), '31999990000');
    await fireEvent.press(screen.getByText('Salvar telefone'));

    expect(deps.session.updatePhone).toHaveBeenCalledWith('5531999990000');
    expect(store.getState().session.user?.phone).toBe('5531999990000');
    expect(screen.getByText('(31) 99999-0000')).toBeOnTheScreen();
  });

  it('vincula e desvincula o Google', async () => {
    const deps = fakeDependencies({ tokens, user: aUser(['CUSTOMER'], { googleLinked: false }) });
    await renderWithProviders(<ProfileScreen />, deps, signedIn);

    await fireEvent.press(screen.getByText('Vincular Google'));
    expect(deps.session.linkGoogle).toHaveBeenCalledWith('google-id-token');
    expect(await screen.findByText('Desvincular Google')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Desvincular Google'));
    expect(deps.session.unlinkGoogle).toHaveBeenCalled();
    expect(await screen.findByText('Vincular Google')).toBeOnTheScreen();
  });

  it('não oferece desvincular quando o Google é a única forma de entrar', async () => {
    const user = aUser(['CUSTOMER'], { email: null, hasPassword: false, googleLinked: true });
    await renderWithProviders(<ProfileScreen />, fakeDependencies({ tokens, user }), signedIn);

    expect(screen.getByText(/única forma de entrar/)).toBeOnTheScreen();
    expect(screen.queryByText('Desvincular Google')).toBeNull();
  });

  it('exporta os dados pelo compartilhamento do sistema', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const deps = fakeDependencies({ tokens });
    await renderWithProviders(<ProfileScreen />, deps, signedIn);

    await fireEvent.press(screen.getByText('Exportar meus dados'));

    expect(deps.session.exportData).toHaveBeenCalled();
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
  });

  it('exclui a conta só depois da confirmação dupla e sai do aparelho', async () => {
    const deps = fakeDependencies({ tokens });
    const { store } = await renderWithProviders(<ProfileScreen />, deps, signedIn);

    await fireEvent.press(screen.getByText('Excluir minha conta'));
    await fireEvent.press(screen.getByText('Quero excluir'));
    await fireEvent.press(screen.getByText('Excluir conta definitivamente'));
    expect(deps.session.deleteAccount).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Digite EXCLUIR para confirmar'), 'excluir');
    await fireEvent.press(screen.getByText('Excluir conta definitivamente'));

    expect(deps.session.deleteAccount).toHaveBeenCalledTimes(1);
    expect(deps.tokens.clear).toHaveBeenCalled();
    expect(store.getState().session.status).toBe('anonymous');
  });

  it('mostra o motivo quando a API recusa a exclusão', async () => {
    const deps = fakeDependencies({ tokens, user: aUser(['CUSTOMER', 'COURIER']) });
    await renderWithProviders(<ProfileScreen />, deps, signedIn);

    await fireEvent.press(screen.getByText('Excluir minha conta'));
    await fireEvent.press(screen.getByText('Quero excluir'));
    await fireEvent.changeText(screen.getByLabelText('Digite EXCLUIR para confirmar'), 'EXCLUIR');
    await fireEvent.press(screen.getByText('Excluir conta definitivamente'));

    expect(await screen.findByText(/excluídas pelo suporte/)).toBeOnTheScreen();
  });

  it('sai da conta', async () => {
    const deps = fakeDependencies({ tokens });
    const { store } = await renderWithProviders(<ProfileScreen />, deps, signedIn);

    await fireEvent.press(screen.getByText('Sair'));

    expect(deps.session.logout).toHaveBeenCalled();
    expect(store.getState().session.status).toBe('anonymous');
  });
});

describe('Novo aceite dos termos (RN 15)', () => {
  it('ao abrir com termos pendentes, trava até aceitar', async () => {
    const deps = fakeDependencies({ tokens, termsPending: '2.0' });
    const { store } = await renderWithProviders(<TermsScreen />, deps, signedIn);

    expect(store.getState().session.termsVersion).toBe('2.0');
    expect(screen.getByText(/versão 2.0/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Li e aceito'));

    expect(deps.session.acceptTerms).toHaveBeenCalledWith('2.0');
    expect(store.getState().session.termsVersion).toBeNull();
  });
});

describe('Sem conexão (F5)', () => {
  it('mostra o banner offline e conta a reconexão', async () => {
    const deps = fakeDependencies({ tokens });
    const { store } = await renderWithProviders(banner, deps);
    const stop = store.dispatch(watchConnectivity());

    expect(screen.queryByText(/Sem internet/)).toBeNull();
    await act(async () => deps.setOnline(false));
    expect(screen.getByText(/Sem internet/)).toBeOnTheScreen();

    await act(async () => deps.setOnline(true));
    expect(screen.queryByText(/Sem internet/)).toBeNull();
    expect(store.getState().connectivity.reconnects).toBe(1);
    stop();
  });

  it('com a internet de volta, tenta de novo a sessão que não abriu', async () => {
    const deps = fakeDependencies({ tokens, online: false });
    deps.session.me.mockRejectedValueOnce(new Error('offline'));
    const { store } = await renderWithProviders(banner, deps, signedIn);
    expect(store.getState().session.status).toBe('unavailable');

    const stop = store.dispatch(watchConnectivity());
    await act(async () => deps.setOnline(true));

    expect(store.getState().session.status).toBe('authenticated');
    stop();
  });
});
