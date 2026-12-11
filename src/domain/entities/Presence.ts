/** Presença do entregador (`/couriers/me/presence`, RN 2.4 e RN 10). */
export type Presence = {
  online: boolean;
  /** Última posição que chegou à API (ISO), ou `null`. */
  lastLocationAt: string | null;
  latitude: number | null;
  longitude: number | null;
};

/**
 * Tempo online do dia, contado no aparelho: o total já fechado de hoje e, se está online, desde
 * quando. Vira o dia: o total zera.
 */
export type OnlineClock = { day: string; seconds: number; since: number | null };

/** Dia local no formato AAAA-MM-DD. */
export const localDay = (now: number) => {
  const date = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const startOfDay = (now: number) => {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

/** O relógio de hoje: se o guardado é de outro dia, recomeça (e a sessão aberta conta de 0h). */
export function todayClock(clock: OnlineClock | null, now: number): OnlineClock {
  const day = localDay(now);
  if (!clock) return { day, seconds: 0, since: null };
  if (clock.day === day) return clock;
  return { day, seconds: 0, since: clock.since === null ? null : startOfDay(now) };
}

export function clockStarted(clock: OnlineClock | null, now: number): OnlineClock {
  const today = todayClock(clock, now);
  return today.since === null ? { ...today, since: now } : today;
}

export function clockStopped(clock: OnlineClock | null, now: number): OnlineClock {
  const today = todayClock(clock, now);
  if (today.since === null) return today;
  return { ...today, seconds: today.seconds + Math.floor((now - today.since) / 1000), since: null };
}

export function onlineSecondsToday(clock: OnlineClock | null, now: number): number {
  const today = todayClock(clock, now);
  const running = today.since === null ? 0 : Math.floor((now - today.since) / 1000);
  return today.seconds + Math.max(0, running);
}

/** "2 h 05 min", "12 min" ou "menos de 1 min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return 'menos de 1 min';
  const hours = Math.floor(minutes / 60);
  if (!hours) return `${minutes} min`;
  return `${hours} h ${String(minutes % 60).padStart(2, '0')} min`;
}
