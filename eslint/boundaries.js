/**
 * Fronteiras entre camadas (iguais às do AVIA-FRONTEND):
 *
 *   app (rotas) → presentation → application → domain
 *                                     ↑
 *                                   infra
 *
 * - domain: regras puras. Não conhece React, React Native, Expo nem as outras camadas.
 * - application: casos de uso e estado. Fala com o domínio e com portas (interfaces) do domínio.
 * - infra: implementa as portas (HTTP, armazenamento seguro, push). Nunca é importada pela UI.
 * - presentation: telas e componentes. Usa application e domain, nunca infra.
 * - shared: utilitários sem regra de negócio; pode ser usado por todos e não importa ninguém.
 */
const layer = (name) => [`@/${name}`, `@/${name}/**`, `**/${name}/**`];

const forbid = (files, layers, extra = []) => ({
  files,
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          ...layers.map((name) => ({
            group: layer(name),
            message: `Fronteira de camadas: esta camada não pode importar "${name}". Veja docs/ARQUITETURA_MOBILE.md.`,
          })),
          ...extra,
        ],
      },
    ],
  },
});

const noFramework = {
  group: ['react', 'react-native', 'react-native/**', 'expo', 'expo-*', 'expo-*/**', '@expo/**'],
  message: 'O domínio é TypeScript puro: sem React, React Native ou Expo.',
};

module.exports = [
  forbid(['src/domain/**'], ['application', 'infra', 'presentation', 'app'], [noFramework]),
  forbid(['src/application/**'], ['infra', 'presentation', 'app']),
  forbid(['src/infra/**'], ['presentation', 'app']),
  forbid(['src/presentation/**'], ['infra', 'app']),
  forbid(['src/shared/**'], ['domain', 'application', 'infra', 'presentation', 'app']),
];
