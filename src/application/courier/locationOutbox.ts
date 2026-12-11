import type { GeoPosition } from '@/domain/ports';

/**
 * Fila das posições do entregador (RN 10). A API só guarda a última posição, então, sem rede,
 * basta segurar a mais recente: ela sai na próxima tentativa (a próxima posição, ~10 s depois,
 * ou quando a internet volta). Posições velhas não servem para o despacho.
 */
export class LocationOutbox {
  private pending: GeoPosition | null = null;
  private sending = false;

  constructor(private readonly send: (position: GeoPosition) => Promise<unknown>) {}

  /** Chamado pela tarefa de localização a cada posição nova. */
  async push(position: GeoPosition): Promise<void> {
    this.pending = position;
    await this.flush();
  }

  /** Tenta mandar a posição guardada (também ao reconectar). */
  async flush(): Promise<void> {
    if (this.sending || !this.pending) return;
    this.sending = true;
    try {
      while (this.pending) {
        const position: GeoPosition = this.pending;
        try {
          await this.send(position);
        } catch {
          // Sem rede ou API fora: fica guardada para a próxima.
          return;
        }
        // Chegou uma mais nova durante o envio? Ela continua na fila.
        if (this.pending === position) this.pending = null;
      }
    } finally {
      this.sending = false;
    }
  }

  hasPending(): boolean {
    return this.pending !== null;
  }
}
