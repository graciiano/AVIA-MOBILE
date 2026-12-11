import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

import type { Connectivity } from '@/domain/ports';

/**
 * Online quando há rede e a internet não foi dada como inalcançável. `isInternetReachable`
 * começa `null` (ainda testando): aí vale só a rede, para não piscar o banner ao abrir o app.
 */
export const isOnline = (state: Pick<NetInfoState, 'isConnected' | 'isInternetReachable'>) =>
  state.isConnected !== false && state.isInternetReachable !== false;

export class NetInfoConnectivity implements Connectivity {
  subscribe(listener: (online: boolean) => void): () => void {
    return NetInfo.addEventListener((state) => listener(isOnline(state)));
  }
}
