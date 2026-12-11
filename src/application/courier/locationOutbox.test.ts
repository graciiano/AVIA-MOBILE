import { LocationOutbox } from './locationOutbox';

const at = (latitude: number) => ({ latitude, longitude: -44 });

describe('fila de posições do entregador (RN 10)', () => {
  it('manda na hora quando há rede', async () => {
    const send = jest.fn(async (_position: { latitude: number }) => undefined);
    const outbox = new LocationOutbox(send);

    await outbox.push(at(1));

    expect(send).toHaveBeenCalledWith(at(1));
    expect(outbox.hasPending()).toBe(false);
  });

  it('sem rede, segura só a mais recente e manda quando volta', async () => {
    let online = false;
    const sent: number[] = [];
    const outbox = new LocationOutbox(async (position) => {
      if (!online) throw new Error('offline');
      sent.push(position.latitude);
    });

    await outbox.push(at(1));
    await outbox.push(at(2));
    expect(outbox.hasPending()).toBe(true);

    online = true;
    await outbox.flush();

    expect(sent).toEqual([2]);
    expect(outbox.hasPending()).toBe(false);
  });

  it('uma posição que chega durante o envio sai logo depois', async () => {
    const releases: (() => void)[] = [];
    const sent: number[] = [];
    const outbox = new LocationOutbox(
      (position) =>
        new Promise<void>((resolve) => {
          sent.push(position.latitude);
          releases.push(resolve);
        }),
    );

    const first = outbox.push(at(1));
    const second = outbox.push(at(2));
    releases[0]?.();
    await new Promise((resolve) => setImmediate(resolve));
    releases[1]?.();
    await Promise.all([first, second]);

    expect(sent).toEqual([1, 2]);
    expect(outbox.hasPending()).toBe(false);
  });
});
