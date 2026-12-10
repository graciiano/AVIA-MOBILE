import { availableModes, isAppMode, resolveMode } from './AppMode';

describe('modos do app (RN 2)', () => {
  it('libera os modos conforme os papéis', () => {
    expect(availableModes(['CUSTOMER'])).toEqual(['cliente']);
    expect(availableModes(['CUSTOMER', 'COURIER'])).toEqual(['cliente', 'entregador']);
    expect(availableModes(['ATTENDANT'])).toEqual(['loja']);
    expect(availableModes(['CUSTOMER', 'STORE_OWNER', 'COURIER'])).toEqual([
      'cliente',
      'entregador',
      'loja',
    ]);
    expect(availableModes(['INTERNAL_OPS'])).toEqual([]);
  });

  it('com um papel vai direto; com dois, usa o último ou pede para escolher', () => {
    expect(resolveMode(['CUSTOMER'], null)).toBe('cliente');
    expect(resolveMode(['CUSTOMER'], 'entregador')).toBe('cliente');
    expect(resolveMode(['CUSTOMER', 'COURIER'], null)).toBeNull();
    expect(resolveMode(['CUSTOMER', 'COURIER'], 'entregador')).toBe('entregador');
    expect(resolveMode(['CUSTOMER', 'COURIER'], 'loja')).toBeNull();
  });

  it('reconhece só os modos conhecidos', () => {
    expect(isAppMode('loja')).toBe(true);
    expect(isAppMode('admin')).toBe(false);
    expect(isAppMode(null)).toBe(false);
  });
});
