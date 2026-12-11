import { scrub } from './scrub';

describe('scrub', () => {
  it('tira e-mail, telefone e campos sensíveis em qualquer nível', () => {
    const event = {
      message: 'Falha para ana@exemplo.com (+55 31 99999-0000)',
      user: { id: 'u1', email: 'ana@exemplo.com' },
      extra: {
        request: { headers: { Authorization: 'Bearer x' }, body: { phone: '31999990000' } },
      },
      breadcrumbs: [{ data: { latitude: -19.9, status: 500 } }],
    };
    expect(scrub(event)).toEqual({
      message: 'Falha para [email] ([telefone])',
      user: { id: 'u1', email: '[filtrado]' },
      extra: {
        request: { headers: { Authorization: '[filtrado]' }, body: { phone: '[filtrado]' } },
      },
      breadcrumbs: [{ data: { latitude: '[filtrado]', status: 500 } }],
    });
  });

  it('mantém números curtos e valores sem dado pessoal', () => {
    expect(scrub({ status: 422, code_http: 'x', count: 12 })).toEqual({
      status: 422,
      code_http: 'x',
      count: 12,
    });
  });
});
