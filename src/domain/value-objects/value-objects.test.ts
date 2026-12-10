import { isValidEmail } from './Email';
import { maskBrazilianPhone, normalizeBrazilianPhone } from './Phone';

describe('telefone (igual ao PhoneNumbers da API)', () => {
  it.each([
    ['(31) 99999-0000', '5531999990000'],
    ['+55 31 99999 0000', '5531999990000'],
    ['031999990000', '5531999990000'],
    ['31 3333-0000', '553133330000'],
  ])('%s → %s', (raw, expected) => {
    expect(normalizeBrazilianPhone(raw)).toBe(expected);
  });

  it.each(['', '999990000', '(01) 99999-0000', '(31) 89999-0000', '(31) 1999-0000'])(
    'recusa %j',
    (raw) => {
      expect(normalizeBrazilianPhone(raw)).toBeNull();
    },
  );

  it('aplica a máscara enquanto digita', () => {
    expect(maskBrazilianPhone('3')).toBe('(3');
    expect(maskBrazilianPhone('319')).toBe('(31) 9');
    expect(maskBrazilianPhone('3133330000')).toBe('(31) 3333-0000');
    expect(maskBrazilianPhone('31999990000')).toBe('(31) 99999-0000');
    expect(maskBrazilianPhone('3199999000099')).toBe('(31) 99999-0000');
  });
});

describe('e-mail', () => {
  it('confere o formato básico', () => {
    expect(isValidEmail(' ana@exemplo.com ')).toBe(true);
    expect(isValidEmail('ana@exemplo')).toBe(false);
    expect(isValidEmail('ana exemplo.com')).toBe(false);
  });
});
