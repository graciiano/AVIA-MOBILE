/**
 * Gera src/infra/http/schema.generated.ts a partir do OpenAPI da API rodando.
 *   API_URL=http://localhost:8080 npm run api:types
 * Depois, os tipos de src/infra/http/dto.ts viram aliases de `components["schemas"][...]`.
 * (openapi-typescript roda via npx: a versão atual ainda pede TypeScript 5 como par.)
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const apiUrl = (process.env.API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const out = path.resolve(import.meta.dirname, '../src/infra/http/schema.generated.ts');

execFileSync('npx', ['-y', 'openapi-typescript@7', `${apiUrl}/v3/api-docs`, '-o', out], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
console.log(`OpenAPI → ${path.relative(process.cwd(), out)}`);
