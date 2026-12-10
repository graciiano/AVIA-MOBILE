/**
 * @jest-environment node
 */
import { ESLint } from 'eslint';
import path from 'node:path';

// A configuração vai como objeto: dentro do Jest o ESLint não consegue carregar o arquivo
// por import dinâmico.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const config = require('../../eslint.config.js');

const root = path.resolve(__dirname, '../..');
const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: config });

async function errorsFor(file: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath: path.join(root, file) });
  return result.messages.filter((m) => m.ruleId === 'no-restricted-imports');
}

describe('fronteiras entre camadas', () => {
  it.each([
    ['src/domain/order.ts', "import { http } from '@/infra/http';"],
    ['src/domain/order.ts', "import { View } from 'react-native';"],
    ['src/domain/order.ts', "import { useStore } from '../application/store';"],
    ['src/application/login.ts', "import { http } from '@/infra/http';"],
    ['src/presentation/screens/Home.tsx', "import { http } from '@/infra/http';"],
    ['src/infra/http.ts', "import { Home } from '@/presentation/screens/Home';"],
    ['src/shared/money.ts', "import { Order } from '@/domain/order';"],
  ])('%s não pode: %s', async (file: string, code: string) => {
    expect(await errorsFor(file, code)).not.toHaveLength(0);
  });

  it.each([
    ['src/application/login.ts', "import { Order } from '@/domain/order';"],
    ['src/presentation/screens/Home.tsx', "import { login } from '@/application/login';"],
    ['src/infra/http.ts', "import { Order } from '@/domain/order';"],
    ['src/app/index.tsx', "import { Home } from '@/presentation/screens/Home';"],
    ['src/domain/order.ts', "import { APP_NAME } from '@/shared/app';"],
  ])('%s pode: %s', async (file: string, code: string) => {
    expect(await errorsFor(file, code)).toHaveLength(0);
  });
});
