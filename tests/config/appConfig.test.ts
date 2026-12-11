import config, { googleSignInPlugin, resolveAppVariant } from '../../app.config';

describe('variante do app por APP_ENV (Infra 3/8)', () => {
  it('sem APP_ENV é local: "AVIA Dev", bundle .dev e API da máquina', () => {
    expect(resolveAppVariant({})).toEqual({
      appEnv: 'local',
      name: 'AVIA Dev',
      bundleId: 'br.com.avia.app.dev',
      scheme: 'avia-dev',
      apiUrl: 'http://localhost:8080',
    });
    expect(resolveAppVariant({ EXPO_PUBLIC_API_URL: 'http://10.0.2.2:8080/' }).apiUrl).toBe(
      'http://10.0.2.2:8080',
    );
  });

  it('staging e produção têm nome e bundle próprios, para os três conviverem no celular', () => {
    const api = { EXPO_PUBLIC_API_URL: 'https://api.exemplo.test' };
    const staging = resolveAppVariant({ APP_ENV: 'staging', ...api });
    const production = resolveAppVariant({ APP_ENV: 'production', ...api });

    expect(staging).toMatchObject({ name: 'AVIA Beta', bundleId: 'br.com.avia.app.preview' });
    expect(production).toMatchObject({ name: 'AVIA', bundleId: 'br.com.avia.app', scheme: 'avia' });
    expect(
      new Set([staging.bundleId, production.bundleId, resolveAppVariant({}).bundleId]).size,
    ).toBe(3);
  });

  it('staging e produção exigem a API em HTTPS (RN 15)', () => {
    expect(() => resolveAppVariant({ APP_ENV: 'production' })).toThrow(/obrigatória/);
    expect(() =>
      resolveAppVariant({ APP_ENV: 'staging', EXPO_PUBLIC_API_URL: 'http://api.exemplo.test' }),
    ).toThrow(/HTTPS/);
  });

  it('APP_ENV desconhecido falha o build em vez de cair num ambiente errado', () => {
    expect(() => resolveAppVariant({ APP_ENV: 'prod' })).toThrow(/APP_ENV inválido/);
  });

  it('o app.config usa a variante e mantém a identidade do Infra 2/8', () => {
    expect(config.ios?.bundleIdentifier).toBe(config.android?.package);
    expect(config.extra?.appEnv).toBe('local');
    expect(config.slug).toBe('avia');
  });
});

describe('plugin do Google Sign-In', () => {
  it('usa o client id do iOS ao contrário como esquema de URL', () => {
    expect(googleSignInPlugin('123-abc.apps.googleusercontent.com')).toEqual([
      [
        '@react-native-google-signin/google-signin',
        { iosUrlScheme: 'com.googleusercontent.apps.123-abc' },
      ],
    ]);
  });

  it('sem client id não entra no build', () => {
    expect(googleSignInPlugin(undefined)).toEqual([]);
  });
});
