/**
 * @jest-environment node
 */
import fs from 'node:fs';
import path from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { convertTokens } = require('../../scripts/theme/convert-tokens');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const tokens = require('../../Design System/AVIA/tokens.json');

import * as generated from '@/presentation/theme/tokens.generated';

describe('tema a partir do tokens.json', () => {
  const theme = convertTokens(tokens);

  it('tem as cores dos dois temas, em camelCase', () => {
    expect(theme.colors.light.primary).toBe('#ff5a1f');
    expect(theme.colors.dark.surface).toBe('#121417');
    expect(theme.colors.light.onSurfaceVariant).toBe('#45474a');
    expect(Object.keys(theme.colors.light)).toEqual(Object.keys(theme.colors.dark));
  });

  it('converte px em número e cada peso em uma família de fonte', () => {
    expect(theme.spacing.md).toBe(16);
    expect(theme.radius.full).toBe(9999);
    expect(theme.typography.displayLg).toEqual({
      fontFamily: 'PlusJakartaSans_800ExtraBold',
      fontSize: 48,
      lineHeight: 54,
      letterSpacing: -1.2,
    });
    expect(theme.typography.bodyMd.fontFamily).toBe('Inter_400Regular');
  });

  it('o tema gerado está em dia com o tokens.json (rode `npm run theme`)', () => {
    expect(JSON.parse(JSON.stringify(generated))).toEqual(JSON.parse(JSON.stringify(theme)));
  });

  it('mudar um token muda o tema', () => {
    const changed = JSON.parse(JSON.stringify(tokens));
    changed.color.tokens.find((t: { name: string }) => t.name === 'primary').value.light =
      '#000000';
    expect(convertTokens(changed).colors.light.primary).toBe('#000000');
  });

  it('o arquivo gerado avisa que não deve ser editado', () => {
    const file = path.resolve(__dirname, '../../src/presentation/theme/tokens.generated.ts');
    expect(fs.readFileSync(file, 'utf8')).toMatch(/^\/\/ Gerado por `npm run theme`/);
  });
});
