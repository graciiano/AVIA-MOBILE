import {
  clockStarted,
  clockStopped,
  formatDuration,
  localDay,
  onlineSecondsToday,
  todayClock,
} from './Presence';

const at = (iso: string) => new Date(iso).getTime();

describe('tempo online do dia', () => {
  it('soma as sessões do dia e conta a que está aberta', () => {
    let clock = clockStarted(null, at('2026-12-11T08:00:00'));
    clock = clockStopped(clock, at('2026-12-11T09:30:00'));
    clock = clockStarted(clock, at('2026-12-11T12:00:00'));

    expect(onlineSecondsToday(clock, at('2026-12-11T12:15:00'))).toBe(105 * 60);
    expect(formatDuration(105 * 60)).toBe('1 h 45 min');
  });

  it('zera na virada do dia; a sessão aberta conta desde a meia-noite', () => {
    const clock = clockStarted(null, at('2026-12-11T23:00:00'));
    const next = at('2026-12-12T00:20:00');

    expect(todayClock(clock, next).day).toBe(localDay(next));
    expect(onlineSecondsToday(clock, next)).toBe(20 * 60);
    expect(onlineSecondsToday(clockStopped(clock, next), next)).toBe(20 * 60);
  });

  it('formata durações curtas', () => {
    expect(formatDuration(30)).toBe('menos de 1 min');
    expect(formatDuration(12 * 60)).toBe('12 min');
  });
});
