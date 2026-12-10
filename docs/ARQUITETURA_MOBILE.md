# Arquitetura do app AVIA (mobile)

App único para Android e iOS, em **React Native + Expo** (SDK 58), com **Expo Router**. Decisão em `TECNOLOGIAS.md` §6.

## Camadas

```
src/
  app/            rotas do Expo Router (cada arquivo é uma tela; _layout.tsx define a navegação)
  presentation/   telas e componentes visuais
  application/    casos de uso e estado
  domain/         entidades, regras e portas (interfaces). TypeScript puro.
  infra/          implementações das portas: HTTP, armazenamento seguro, push
  shared/         utilitários sem regra de negócio
```

As mesmas camadas do AVIA-FRONTEND, para o domínio e os casos de uso poderem ser parecidos nos dois.

| Camada | Pode importar |
|---|---|
| `app` | `presentation`, `application`, `domain`, `shared` |
| `presentation` | `application`, `domain`, `shared` |
| `application` | `domain`, `shared` |
| `infra` | `application`, `domain`, `shared` |
| `domain` | `shared` (sem React, React Native ou Expo) |
| `shared` | nada do app |

As regras estão em `eslint/boundaries.js` e são verificadas por `npm run lint` e pelo teste `tests/architecture/boundaries.test.ts`. A `infra` é ligada às portas na composição do app (raiz em `src/app/_layout.tsx`), nunca importada pelas telas.

## Rotas

As rotas ficam em `src/app/`. Telas de verdade ficam em `src/presentation/screens` e a rota só reexporta, para a tela poder ser testada sem o roteador.

## Qualidade

| Comando | O que faz |
|---|---|
| `npm run lint` | ESLint (`eslint-config-expo` + fronteiras + Prettier) |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm test` | Jest (`jest-expo`) + React Native Testing Library v14 (`render` é assíncrono) |
| `npm run doctor` | `expo-doctor`: versões e config do Expo |

O CI (`.github/workflows/ci.yml`) roda os quatro em todo PR para `develop` e `main`.

## Regras do Expo

- Instalar pacotes com `npx expo install <pacote>`, que escolhe a versão compatível com o SDK.
- As pastas `android/` e `ios/` são geradas (Continuous Native Generation) e não vão para o Git. Configuração nativa só no `app.json`/`app.config.ts` e em config plugins.
- O Expo Go só tem os módulos nativos dele. Push, localização em segundo plano, Mapbox e Google Sign-In precisam de *development build* (card Infra 3/8).
