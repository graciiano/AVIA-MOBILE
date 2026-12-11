import type { LocationPermission } from '@/domain/ports';

import type { Dependencies } from '../dependencies';

export type TrackingResult = { tracking: boolean; permission: LocationPermission };

/**
 * Liga ou desliga o envio da posição conforme o entregador fica online ou offline (RN 10).
 * Sem a permissão "sempre" não liga: a tela explica e o entregador continua offline.
 */
export async function syncLocationTracking(
  { location }: Pick<Dependencies, 'location'>,
  online: boolean,
): Promise<TrackingResult> {
  const running = await location.isTracking();
  if (!online) {
    if (running) await location.stop();
    return { tracking: false, permission: await location.permission() };
  }
  const permission = await location.permission();
  if (permission !== 'granted') return { tracking: false, permission };
  if (!running) await location.start();
  return { tracking: true, permission };
}
