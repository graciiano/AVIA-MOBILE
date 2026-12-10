/**
 * Converte `Design System/AVIA/tokens.json` (a fonte da verdade) no tema do app.
 * Usado por `npm run theme` e pelo teste que confere se o tema gerado está em dia.
 */
const camel = (name) => name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const px = (value) => {
  const n = Number(String(value).replace(/px$/, ''));
  if (!Number.isFinite(n)) throw new Error(`Valor em px inválido: ${value}`);
  return n;
};

/** Fontes carregadas pelo expo-font: no React Native cada peso é uma família. */
const FONT_FILES = {
  display: {
    600: 'PlusJakartaSans_600SemiBold',
    700: 'PlusJakartaSans_700Bold',
    800: 'PlusJakartaSans_800ExtraBold',
  },
  body: { 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold' },
  mono: { 500: 'JetBrainsMono_500Medium' },
};

function fontFamily(family, weight) {
  const file = FONT_FILES[family]?.[weight];
  if (!file) throw new Error(`Sem fonte carregada para ${family} ${weight}`);
  return file;
}

function convertTokens(tokens) {
  const themes = tokens.color.themes.map((t) => t.id);
  const colors = Object.fromEntries(
    themes.map((theme) => [
      theme,
      Object.fromEntries(tokens.color.tokens.map((t) => [camel(t.name), t.value[theme]])),
    ]),
  );
  const spacing = Object.fromEntries(
    tokens.spacing.tokens.map((t) => [camel(t.name.replace(/^gutter-/, '')), px(t.value)]),
  );
  const radius = Object.fromEntries(
    tokens.radius.tokens.map((t) => [camel(t.name.replace(/^radius-/, '')), px(t.value)]),
  );
  const typography = {};
  for (const group of tokens.type.groups) {
    for (const style of group.styles) {
      typography[camel(style.name)] = {
        fontFamily: fontFamily(group.family, Number(style.fontWeight)),
        fontSize: px(style.fontSize),
        lineHeight: px(style.lineHeight),
        letterSpacing: px(style.letterSpacing),
      };
    }
  }
  return { colors, spacing, radius, typography };
}

function render(theme) {
  return [
    '// Gerado por `npm run theme` a partir de Design System/AVIA/tokens.json. Não edite.',
    '',
    `export const colors = ${JSON.stringify(theme.colors, null, 2)} as const;`,
    '',
    `export const spacing = ${JSON.stringify(theme.spacing, null, 2)} as const;`,
    '',
    `export const radius = ${JSON.stringify(theme.radius, null, 2)} as const;`,
    '',
    `export const typography = ${JSON.stringify(theme.typography, null, 2)} as const;`,
    '',
  ].join('\n');
}

module.exports = { convertTokens, render, FONT_FILES };
