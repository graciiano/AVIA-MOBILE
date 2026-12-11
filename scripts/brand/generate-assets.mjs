// Gera ícone, ícone adaptativo do Android, splash e favicon a partir do Design System.
// Os traços do monograma são lidos do avia-app-icon.svg (nunca redesenhados).
//   npm run brand
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const source = readFileSync(
  join(root, 'Design System/AVIA/assets/Logos/avia-app-icon.svg'),
  'utf8',
);
const [letter, bar] = [...source.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
if (!letter || !bar) throw new Error('Monograma não encontrado no avia-app-icon.svg');

const INK = '#121417';
const PAPER = '#F8F9FA';
const ORANGE = '#FF5A1F';
// Monograma no viewBox 96×96 do ícone: x 21–75, y 18–74.
const CENTER = { x: 48, y: 46 };
const HEIGHT = 56;

const svg = (viewBox, body, background) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">` +
  (background ? `<rect width="96" height="96" fill="${background}"/>` : '') +
  body +
  '</svg>';
const mark = (a, b) => `<path d="${letter}" fill="${a}"/><path d="${bar}" fill="${b}"/>`;
/** viewBox quadrado em que o monograma ocupa `fraction` da altura. */
const around = (fraction) => {
  const side = HEIGHT / fraction;
  return `${CENTER.x - side / 2} ${CENTER.y - side / 2} ${side} ${side}`;
};

const out = (name) => join(root, 'assets/images', name);
const png = (markup, size, name) =>
  sharp(Buffer.from(markup), { density: 600 }).resize(size, size).png().toFile(out(name));

await Promise.all([
  // iOS e lojas: quadrado cheio; o sistema aplica a máscara (squircle).
  png(svg('0 0 96 96', mark(PAPER, ORANGE), INK), 1024, 'icon.png'),
  png(svg('0 0 96 96', mark(PAPER, ORANGE), INK), 48, 'favicon.png'),
  // Android adaptativo: fundo obsidiana e monograma dentro da zona segura (círculo de 66%).
  sharp({ create: { width: 1024, height: 1024, channels: 4, background: INK } })
    .png()
    .toFile(out('android-icon-background.png')),
  png(svg(around(0.4), mark(PAPER, ORANGE)), 1024, 'android-icon-foreground.png'),
  png(svg(around(0.4), mark('#FFFFFF', '#FFFFFF')), 1024, 'android-icon-monochrome.png'),
  // Splash: marca solta, tinta conforme o fundo (README dos logos).
  png(svg(around(0.8), mark(INK, ORANGE)), 512, 'splash-icon.png'),
  png(svg(around(0.8), mark(PAPER, ORANGE)), 512, 'splash-icon-dark.png'),
]);
console.log('Assets da marca gerados em assets/images.');
