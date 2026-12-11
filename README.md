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
npm run start:go   # abre no Expo Go
```

Leia o QR code com o Expo Go (Android) ou com a câmera (iPhone). Celular e computador precisam estar na mesma rede Wi-Fi; se não conectar, use `npx expo start --go --tunnel`.

O Expo Go serve para telas e lógica. Push, localização em segundo plano, mapa e login com Google precisam de um *development build* (veja **Ambientes e builds**). Com ele instalado no celular, use `npm start` (sem `--go`).

### Acesso à API local

| Onde o app roda | `EXPO_PUBLIC_API_URL` |
|---|---|
| Emulador Android | `http://10.0.2.2:8080` |
| Celular (Android ou iPhone) | `http://<IP do computador na rede>:8080` (`ipconfig` no Windows) |
| Simulador iOS (Mac) | `http://localhost:8080` |

## Ambientes e builds (EAS)

O `app.config.ts` lê `APP_ENV` e monta a variante. Os três apps convivem no mesmo celular:

| `APP_ENV` | Perfil do `eas.json` | Nome | Bundle id | API |
|---|---|---|---|---|
| `local` (padrão) | `development`, `development-simulator` | AVIA Dev | `br.com.avia.app.dev` | `.env` local |
| `staging` | `preview` | AVIA Beta | `br.com.avia.app.preview` | variável do EAS, só HTTPS |
| `production` | `production` | AVIA | `br.com.avia.app` | variável do EAS, só HTTPS |

Uma vez, com a conta da AVIA (feito pelo dono da conta): `npx eas-cli@latest login` e depois `npx eas-cli@latest init`. Em seguida, defina `EAS_PROJECT_ID` e a API de cada ambiente:

```bash
npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://<api-de-staging> --visibility plaintext
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_API_URL --value https://<api-de-produção> --visibility plaintext
```

Builds:

```bash
npx eas-cli@latest build -p android --profile development         # APK do development build
npx eas-cli@latest build -p ios --profile development             # iPhone registrado (ad hoc)
npx eas-cli@latest build -p ios --profile development-simulator   # simulador iOS
npx eas-cli@latest build -p all --profile preview                 # teste interno no staging
```

Variáveis `EXPO_PUBLIC_*` ficam visíveis dentro do app. Segredos (token de download do Mapbox, auth token do Sentry, arquivos do Firebase) entram como variáveis **secret** do EAS, nunca no repositório (RN 15).

## Antes de abrir um PR

```bash
npm run lint
npm run typecheck
npm test
```

Fluxo: branch a partir de `develop`, Conventional Commits, PR para `develop`, merge com o CI verde.
