# AVIA-MOBILE — instruções para agentes

App **AVIA** em Expo/React Native (Android e iOS). Leia `docs/ARQUITETURA_MOBILE.md`, `docs/TECNOLOGIAS.md` e `docs/REGRAS_DE_NEGOCIO.md` antes de mudar código. Textos do app, commits e docs em português.

## O Expo muda a cada SDK: não confie na memória

1. Veja a versão major de `expo` no `package.json`.
2. Consulte a doc da versão: `https://docs.expo.dev/versions/v<major>.0.0/`.
3. Para o resto, use https://docs.expo.dev/llms.txt e siga os links.

Skills em `.agents/skills` (Expo, EAS, RNTL, GitHub Actions, Sentry): use a que couber antes de escrever código.

## Comandos

```bash
npx expo install <pacote>   # sempre, em vez de npm install <pacote>
npx expo start              # servidor de desenvolvimento
npm run lint && npm run typecheck && npm test   # antes de dar uma tarefa por pronta
npm run doctor              # expo-doctor
```

## Regras

- Camadas e fronteiras: `docs/ARQUITETURA_MOBILE.md`. O lint barra import proibido.
- Rotas em `src/app/` só reexportam telas de `src/presentation/screens`.
- Nunca criar ou editar `android/` e `ios/` à mão: usar `app.json`/`app.config.ts` e config plugins.
- Tokens de sessão só no `expo-secure-store`; nunca em AsyncStorage nem em log (RN 15).
- Segredos (tokens do Mapbox, DSN do Sentry, arquivos do Firebase) nas variáveis do EAS, nunca no repositório.
- Git: branch a partir de `develop`, Conventional Commits, PR para `develop`, merge só com CI verde.
