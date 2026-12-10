// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

const boundaries = require('./eslint/boundaries');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  ...boundaries,
  {
    ignores: ['dist/*', '.expo/*', 'Design System/**', '.agents/**', 'coverage/**'],
  },
]);
