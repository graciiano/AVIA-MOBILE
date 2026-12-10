/** npm run theme: tokens.json → src/presentation/theme/tokens.generated.ts (formatado pelo Prettier). */
const fs = require('node:fs');
const path = require('node:path');
const prettier = require('prettier');

const { convertTokens, render } = require('./convert-tokens');

const root = path.resolve(__dirname, '../..');
const tokens = require(path.join(root, 'Design System/AVIA/tokens.json'));
const out = path.join(root, 'src/presentation/theme/tokens.generated.ts');

(async () => {
  const options = (await prettier.resolveConfig(out)) ?? {};
  fs.writeFileSync(
    out,
    await prettier.format(render(convertTokens(tokens)), { ...options, filepath: out }),
  );
  console.log(`Tema → ${path.relative(root, out)}`);
})();
