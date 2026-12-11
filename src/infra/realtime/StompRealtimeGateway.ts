import { Client, ReconnectionTimeMode } from '@stomp/stompjs';

import type { ConnectionStatus, RealtimeGateway } from '@/domain/ports';

/** O pedaço do `Client` do stompjs que o gateway usa (permite testar sem WebSocket). */
export type StompLike = {
  activate(): void;
  deactivate(): Promise<void>;
  subscribe(
    destination: string,
    callback: (message: { body: string }) => void,
  ): { unsubscribe(): void };
};

export type StompConfig = {
  brokerURL: string;
  beforeConnect: (client: { connectHeaders: Record<string, string> }) => Promise<void>;
  onConnect: () => void;
  onWebSocketClose: () => void;
  onStompError: () => void;
};

const defaultClient = (config: StompConfig): StompLike =>
  new Client({
    ...config,
    reconnectDelay: 1_000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    maxReconnectDelay: 30_000,
    heartbeatIncoming: 10_000,
    heartbeatOutgoing: 10_000,
    // React Native: o WebSocket nativo corta o NULL do fim dos frames de texto.
    forceBinaryWSFrames: true,
    appendMissingNULLonIncoming: true,
  });

type Entry = {
  destination: string;
  handler: (payload: unknown) => void;
  current?: { unsubscribe(): void };
};

/** `http://host:8080` → `ws://host:8080/ws`. */
export const websocketUrl = (apiUrl: string) => `${apiUrl.replace(/^http/, 'ws')}/ws`;

/**
 * STOMP com `Authorization: Bearer <jwt>` no CONNECT (o back exige), lido do secure store a
 * cada conexão. Mesmo desenho do AVIA-FRONTEND: reconexão com backoff (1 s → 30 s) e
 * re-assinatura de tudo ao reconectar.
 */
export function createStompGateway(options: {
  url: string;
  getAuthorization: () => Promise<string | null>;
  createClient?: (config: StompConfig) => StompLike;
}): RealtimeGateway {
  const entries = new Map<number, Entry>();
  const listeners = new Set<() => void>();
  let status: ConnectionStatus = 'idle';
  let everConnected = false;
  let connected = false;
  let nextId = 0;

  const setStatus = (next: ConnectionStatus) => {
    if (next === status) return;
    status = next;
    listeners.forEach((listener) => listener());
  };

  const attach = (entry: Entry) => {
    entry.current = client.subscribe(entry.destination, (message) => {
      try {
        entry.handler(JSON.parse(message.body));
      } catch {
        // Fora do formato: ignora (tempo real é melhor esforço; a tela também consulta a API).
      }
    });
  };

  const dropped = () => {
    connected = false;
    entries.forEach((entry) => (entry.current = undefined));
    if (status !== 'idle') setStatus(everConnected ? 'reconnecting' : 'connecting');
  };

  const client = (options.createClient ?? defaultClient)({
    brokerURL: options.url,
    beforeConnect: async (c) => {
      const authorization = await options.getAuthorization().catch(() => null);
      c.connectHeaders = authorization ? { Authorization: authorization } : {};
    },
    onConnect: () => {
      connected = true;
      everConnected = true;
      entries.forEach(attach);
      setStatus('connected');
    },
    onWebSocketClose: dropped,
    onStompError: dropped,
  });

  return {
    start() {
      if (status !== 'idle') return;
      setStatus('connecting');
      client.activate();
    },
    async stop() {
      if (status === 'idle') return;
      setStatus('idle');
      connected = false;
      everConnected = false;
      await client.deactivate();
    },
    subscribe<T>(destination: string, handler: (payload: T) => void) {
      const id = nextId++;
      const entry: Entry = { destination, handler: handler as (payload: unknown) => void };
      entries.set(id, entry);
      if (connected) attach(entry);
      return () => {
        entry.current?.unsubscribe();
        entries.delete(id);
      };
    },
    status: () => status,
    onStatus(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
