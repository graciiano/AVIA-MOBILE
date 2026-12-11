import type { LocationPermission, LocationTracker } from '@/domain/ports';

import { syncLocationTracking } from './locationTracking';

function fakeTracker(permission: LocationPermission, running = false) {
  let tracking = running;
  const location = {
    permission: jest.fn(async () => permission),
    requestPermission: jest.fn(async () => permission),
    isTracking: jest.fn(async () => tracking),
    servicesEnabled: jest.fn(async () => true),
    start: jest.fn(async () => {
      tracking = true;
    }),
    stop: jest.fn(async () => {
      tracking = false;
    }),
  } satisfies LocationTracker;
  return { location };
}

describe('localização do entregador', () => {
  it('online com permissão "sempre" liga uma vez só', async () => {
    const deps = fakeTracker('granted');
    expect(await syncLocationTracking(deps, true)).toEqual({
      tracking: true,
      permission: 'granted',
    });
    await syncLocationTracking(deps, true);
    expect(deps.location.start).toHaveBeenCalledTimes(1);
  });

  it('offline para o envio', async () => {
    const deps = fakeTracker('granted', true);
    expect(await syncLocationTracking(deps, false)).toMatchObject({ tracking: false });
    expect(deps.location.stop).toHaveBeenCalledTimes(1);
  });

  it('só "durante o uso" não liga e avisa a tela', async () => {
    const deps = fakeTracker('foregroundOnly');
    expect(await syncLocationTracking(deps, true)).toEqual({
      tracking: false,
      permission: 'foregroundOnly',
    });
    expect(deps.location.start).not.toHaveBeenCalled();
  });
});
