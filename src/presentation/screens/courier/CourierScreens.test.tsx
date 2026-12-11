import { act, fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { restoreSession } from '@/application/session/sessionSlice';
import { aUser, fakeDependencies } from '@/application/testing/fakes';
import type { Courier } from '@/domain/entities/Courier';

import { renderWithProviders } from '../../testing/render';
import { CourierHomeScreen } from './CourierHomeScreen';
import { CourierSignupScreen } from './CourierSignupScreen';

let mockPermission = { granted: true, canAskAgain: true };
const mockRequestPermission = jest.fn(async () => mockPermission);
let mockShots = 0;

jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-camera', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const CameraView = React.forwardRef(function CameraView(
    props: { onCameraReady?: () => void },
    ref: unknown,
  ) {
    React.useImperativeHandle(ref, () => ({
      takePictureAsync: async () => {
        mockShots += 1;
        return { uri: 'file:///cache/foto-' + mockShots + '.jpg' };
      },
    }));
    const { onCameraReady } = props;
    React.useEffect(() => onCameraReady?.(), [onCameraReady]);
    return React.createElement(View, { testID: 'camera' });
  });
  return {
    CameraView,
    useCameraPermissions: () => [mockPermission, mockRequestPermission],
  };
});

const tokens = { accessToken: 'a', refreshToken: 'r' };
const signedIn = (store: { dispatch: (action: unknown) => unknown }) =>
  store.dispatch(restoreSession()) as Promise<unknown>;

const aCourier = (over: Partial<Courier> = {}): Courier => ({
  id: 'u1',
  status: 'PENDING',
  statusReason: null,
  cityId: 'bh',
  vehicleType: 'MOTORCYCLE',
  vehiclePlate: 'ABC1D23',
  cnhNumber: '12345678901',
  pixKeyType: 'CPF',
  pixKey: '52998224725',
  ...over,
});

const courierUser = aUser(['CUSTOMER', 'COURIER']);

async function shoot(label: string) {
  await fireEvent.press(screen.getAllByText(label)[0]);
  await fireEvent.press(screen.getByText('Tirar foto'));
  await fireEvent.press(screen.getByText('Usar esta foto'));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPermission = { granted: true, canAskAgain: true };
  mockShots = 0;
});

describe('cadastro de entregador (G1)', () => {
  it('valida antes de enviar e, ao cadastrar, ganha o papel e entra no modo entregador', async () => {
    const deps = fakeDependencies({ tokens });
    const { store } = await renderWithProviders(<CourierSignupScreen />, deps, signedIn);

    await fireEvent.press(screen.getByText('Continuar'));
    expect(screen.getByText('CPF inválido.')).toBeOnTheScreen();
    expect(deps.couriers.register).not.toHaveBeenCalled();

    await fireEvent.press(await screen.findByText(/Divinópolis/));
    await fireEvent.changeText(screen.getByLabelText('Seu CPF'), '52998224725');
    await fireEvent.changeText(screen.getByLabelText('Placa'), 'abc1d23');
    await fireEvent.changeText(screen.getByLabelText('Número da CNH'), '12345678901');
    await fireEvent.changeText(screen.getByLabelText('Chave Pix'), '52998224725');
    await fireEvent.press(screen.getByText('Continuar'));

    expect(deps.couriers.register).toHaveBeenCalledWith(
      expect.objectContaining({ cpf: '529.982.247-25', vehicleType: 'MOTORCYCLE' }),
    );
    expect(store.getState().session.user?.roles).toContain('COURIER');
    expect(store.getState().session.mode).toBe('entregador');
  });

  it('bicicleta não pede placa nem CNH', async () => {
    await renderWithProviders(<CourierSignupScreen />, fakeDependencies({ tokens }), signedIn);

    await fireEvent.press(screen.getByText('Bicicleta'));

    expect(screen.queryByLabelText('Placa')).toBeNull();
    expect(screen.queryByLabelText('Número da CNH')).toBeNull();
  });
});

describe('documentos e análise (G2, G3)', () => {
  it('fotografa, envia, apaga do cache e manda para análise', async () => {
    const deps = fakeDependencies({ tokens, user: courierUser, courier: aCourier() });
    await renderWithProviders(<CourierHomeScreen />, deps, signedIn);

    const send = await screen.findByText('Enviar para análise');
    expect(screen.getByText('Selfie')).toBeOnTheScreen();
    expect(screen.getByText('Documento do veículo (CRLV)')).toBeOnTheScreen();

    await shoot('Fotografar');
    expect(deps.couriers.uploadDocument).toHaveBeenCalledWith(
      'SELFIE',
      expect.objectContaining({ uri: 'file:///cache/foto-1.jpg', type: 'image/jpeg' }),
    );
    expect(deps.photos.discard).toHaveBeenCalledWith('file:///cache/foto-1.jpg');
    await fireEvent.press(send);
    expect(deps.couriers.submit).not.toHaveBeenCalled();

    await shoot('Fotografar');
    await shoot('Fotografar');
    await fireEvent.press(screen.getByText('Enviar para análise'));

    expect(deps.couriers.submit).toHaveBeenCalled();
    expect(await screen.findByText('Cadastro em análise')).toBeOnTheScreen();
  });

  it('tirar de novo troca o documento enviado', async () => {
    const deps = fakeDependencies({
      tokens,
      user: courierUser,
      courier: aCourier({ vehicleType: 'BICYCLE', vehiclePlate: null, cnhNumber: null }),
      courierDocuments: [{ id: 'old', type: 'SELFIE', status: 'PENDING' }],
    });
    await renderWithProviders(<CourierHomeScreen />, deps, signedIn);

    expect(await screen.findByText('Enviado')).toBeOnTheScreen();
    expect(screen.queryByText('CNH')).toBeNull();
    await fireEvent.press(screen.getByText('Tirar de novo'));
    await fireEvent.press(screen.getByText('Tirar foto'));
    await fireEvent.press(screen.getByText('Tirar de novo'));
    await fireEvent.press(screen.getByText('Tirar foto'));
    await fireEvent.press(screen.getByText('Usar esta foto'));

    expect(deps.couriers.uploadDocument).toHaveBeenCalledTimes(1);
    expect(deps.couriers.uploadDocument).toHaveBeenCalledWith(
      'SELFIE',
      expect.objectContaining({ uri: 'file:///cache/foto-2.jpg' }),
    );
    expect(deps.couriers.deleteDocument).toHaveBeenCalledWith('old');
  });

  it('sem permissão de câmera, explica e abre os Ajustes', async () => {
    mockPermission = { granted: false, canAskAgain: false };
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const deps = fakeDependencies({ tokens, user: courierUser, courier: aCourier() });
    await renderWithProviders(<CourierHomeScreen />, deps, signedIn);

    await fireEvent.press((await screen.findAllByText('Fotografar'))[0]);
    expect(screen.getByText('Câmera para os documentos')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Abrir ajustes'));

    expect(openSettings).toHaveBeenCalled();
  });
});

describe('reprovado (G4)', () => {
  it('mostra o motivo e permite corrigir e reenviar', async () => {
    const deps = fakeDependencies({
      tokens,
      user: courierUser,
      courier: aCourier({ status: 'REJECTED', statusReason: 'A foto da CNH está ilegível.' }),
      courierDocuments: [
        { id: 'd1', type: 'SELFIE', status: 'APPROVED' },
        { id: 'd2', type: 'CNH', status: 'REJECTED' },
        { id: 'd3', type: 'CRLV', status: 'APPROVED' },
      ],
    });
    await renderWithProviders(<CourierHomeScreen />, deps, signedIn);

    expect(await screen.findByText('A foto da CNH está ilegível.')).toBeOnTheScreen();
    expect(screen.getByText('Recusado: tire de novo')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Corrigir dados'));
    await fireEvent.changeText(screen.getByLabelText('Chave Pix'), 'ana@exemplo.com');
    await fireEvent.press(screen.getByText('E-mail'));
    await fireEvent.press(screen.getByText('Salvar e ir para os documentos'));
    expect(deps.couriers.update).toHaveBeenCalledWith(
      expect.objectContaining({ pixKeyType: 'EMAIL', pixKey: 'ana@exemplo.com' }),
    );

    await fireEvent.press(screen.getByText('Reenviar para análise'));
    expect(deps.couriers.submit).toHaveBeenCalled();
    expect(await screen.findByText('Cadastro em análise')).toBeOnTheScreen();
  });

  it('aprovado no backoffice leva ao início do entregador', async () => {
    const deps = fakeDependencies({
      tokens,
      user: courierUser,
      courier: aCourier({ status: 'IN_REVIEW' }),
    });
    await renderWithProviders(<CourierHomeScreen />, deps, signedIn);
    expect(await screen.findByText('Cadastro em análise')).toBeOnTheScreen();

    deps.setCourierStatus('APPROVED');
    await act(async () => {
      await fireEvent.press(screen.getByText('Atualizar'));
    });

    expect(await screen.findByText('Você está offline')).toBeOnTheScreen();
  });
});
