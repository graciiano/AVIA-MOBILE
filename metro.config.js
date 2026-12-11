// Sentry: gera os source maps no build (card [MOB] Infra 6/8).
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
