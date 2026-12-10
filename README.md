# AVIA-MOBILE

App **AVIA**: um único app para Android e iOS, para todos os perfis (cliente, loja, atendente, entregador), com navegação conforme o papel logado.

React Native + **Expo** (SDK 58) + Expo Router + TypeScript. Arquitetura em [docs/ARQUITETURA_MOBILE.md](./docs/ARQUITETURA_MOBILE.md).

- [Regras de negócio](./docs/REGRAS_DE_NEGOCIO.md) · [Tecnologias](./docs/TECNOLOGIAS.md) · [ADRs](./docs/adr)
- Design System (tokens, logos): [`Design System/AVIA`](./Design%20System/AVIA)
- API: repositório **AVIA-BACKEND**

## Rodar no Windows

Pré-requisitos: Node 24 e o app **Expo Go** no celular (Play Store ou App Store).

```bash
npm install
cp .env.example .env   # ajuste EXPO_PUBLIC_API_URL para o IP do computador
npx expo start
```

Leia o QR code com o Expo Go (Android) ou com a câmera (iPhone). Celular e computador precisam estar na mesma rede Wi-Fi; se não conectar, use `npx expo start --tunnel`.

O Expo Go serve para telas e lógica. Push, localização em segundo plano, mapa e login com Google precisam de um *development build* (EAS), descrito no card Infra 3/8.

## Antes de abrir um PR

```bash
npm run lint
npm run typecheck
npm test
```

Fluxo: branch a partir de `develop`, Conventional Commits, PR para `develop`, merge com o CI verde.
