# AVIA — Tecnologias

> Visão geral da stack. Detalhes do back-end em [`BACKEND_STACK.md`](./BACKEND_STACK.md) e [`BACKEND_ESTRUTURA.md`](./BACKEND_ESTRUTURA.md).
> Itens marcados **[A DECIDIR]** ainda estão em aberto.

---

## 1. Visão da arquitetura

```
                ┌──────────────────────┐
                │   App AVIA (mobile)  │  Cliente · Entregador · Atendente · Loja · Interno
                └──────────┬───────────┘
                           │
┌───────────────┐   ┌──────┴────────┐   ┌──────────────────────┐
│ Landing page  │   │  API AVIA     │   │ Painel Web           │
│ (site público)│──►│ Spring Boot   │◄──│ Estabelecimento +    │
└───────────────┘   │ REST + WS     │   │ Backoffice Interno   │
                    └──────┬────────┘   └──────────────────────┘
                           │
        ┌──────────┬───────┼──────────┬──────────────┐
        ▼          ▼       ▼          ▼              ▼
   PostgreSQL    Redis   Storage    API de         Push / SMS /
   (+PostGIS)  (cache,  (S3/RustFS)  pagamentos,    WhatsApp
               filas)               Google login
```

Tudo roda em **containers Docker**, orquestrados localmente por **Docker Compose**.

---

## 2. Repositórios

Um repositório por aplicação (GitHub `graciiano`):

| Repositório | Pasta local | Conteúdo |
|---|---|---|
| **AVIA-BACKEND** | `AVIA/back` | API Java / Spring Boot, `docker-compose.yml`, docs de back-end |
| **AVIA-FRONTEND** | `AVIA/front` | Landing page + painel web (estabelecimento e interno), Design System |
| **AVIA-MOBILE** | `AVIA/mobile` | App AVIA, Design System |

Cada repositório tem uma pasta `docs/` com as regras de negócio e este arquivo. Os documentos detalhados do back-end (`BACKEND_STACK.md`, `BACKEND_ESTRUTURA.md`) ficam no AVIA-BACKEND. A fonte oficial dos documentos é o projeto AVIA no Claude; ao alterar, atualizar as cópias nos repositórios.

---

## 3. Back-end — decidido

| Item | Tecnologia |
|---|---|
| Linguagem | **Java 25 (LTS)** |
| Framework | **Spring Boot 4.2.x** (Spring Framework 7) |
| Persistência | **Spring Data JPA** (Hibernate 7) |
| Banco de dados | **PostgreSQL 18** + extensão **PostGIS** (geolocalização) |
| Migrações | **Flyway** |
| Segurança | **Spring Security** + JWT (access + refresh token) |
| Build | **Maven** |
| Containers | **Docker** + **Docker Compose** |

Detalhes, versões e justificativas em [`BACKEND_STACK.md`](./BACKEND_STACK.md).

---

## 4. Infraestrutura de apoio

| Necessidade | Tecnologia | Observação |
|---|---|---|
| Cache, sessões de OTP, rate limit, localização em tempo real de entregadores | **Redis** | Container no compose |
| Armazenamento de arquivos (fotos de produtos, documentos) | **RustFS** (dev) / **S3 compatível** (prod) | API compatível com S3. O MinIO deixou de publicar imagens no Docker Hub |
| E-mails em desenvolvimento | **Mailpit** | Captura e-mails localmente |
| Tempo real (status do pedido, novo pedido na loja, posição do entregador) | **WebSocket (STOMP)** via Spring | Pode evoluir para broker externo |
| Push notifications | **Firebase Cloud Messaging (FCM)** | Android e iOS |
| Login com Google | **Google Identity (OpenID Connect)** — Sign in with Google no web e Google Sign-In / Credential Manager no mobile | O back-end valida o ID token do Google e emite o JWT da AVIA |
| Código de acesso | **E-mail** (SMTP; Mailpit em dev). Provedor de produção [A DECIDIR] (sugestão: Brevo ou Resend, plano gratuito) | SMS/WhatsApp adiado (RN 2.0 v0.3) |
| API de pagamentos (Pix, cartão, split, assinaturas) | **[A DECIDIR]** (ex.: Mercado Pago, Asaas, Pagar.me, Stripe) | Precisa suportar split com subcontas, webhooks e tokenização de cartão no front/app |
| Mapas / geocodificação / rotas | **Mapbox** (plano gratuito) | Decidido em 07/12/2026. Atrás da interface `Geocoder`, para poder trocar por OpenStreetMap depois |
| CI/CD | **GitHub Actions** | Build, testes, imagem Docker |
| Observabilidade | Spring Boot Actuator + Micrometer + Prometheus/Grafana | Logs estruturados JSON |
| Hospedagem | **VPS com Docker Compose** (Hostinger KVM 2, 8 GB, São Paulo) | Decidido em 07/12/2026. API, PostGIS, Redis e front na mesma VPS; arquivos no **Cloudflare R2** em produção |

---

## 5. Front-end web — decidido

Decidido em 06/12/2026. Um único app no repositório **AVIA-FRONTEND**, com três áreas (site, painel da loja, backoffice) separadas por route groups do App Router.

| Item | Tecnologia |
|---|---|
| Framework | **Next.js 16** (App Router, Turbopack no dev) + **React 19** |
| Linguagem | **TypeScript** (strict) |
| Estilo | **styled-components**, com tema gerado do `Design System/AVIA/tokens.json`. Estilo sempre em arquivo `*.styles.ts` separado do componente |
| HTTP | **axios**, só na camada `infra/http`, falando com um BFF no próprio Next (token em cookie httpOnly) |
| Estado | **Redux Toolkit** + react-redux |
| Testes | **Vitest** + Testing Library + MSW; Playwright para E2E |
| Qualidade | ESLint (fronteiras entre camadas, sem estilo no componente) + Prettier |
| Pacotes | **pnpm** (via corepack) |

Arquitetura em camadas (`domain`, `application`, `infra`, `## 6. Mobile — decidido

Decidido em 07/12/2026. Um único app no repositório **AVIA-MOBILE**, para **Android e iOS**, com navegação condicionada ao perfil (cliente, entregador, atendente, loja).

| Item | Tecnologia |
|---|---|
| Framework | **React Native** com **Expo** |
| Linguagem | **TypeScript** (strict) |
| Navegação | **Expo Router** |
| Build e publicação | **EAS Build** (compila o iOS na nuvem, sem Mac) e **EAS Submit** para as lojas |
| Atualização sem loja | **EAS Update** (OTA) |
| Push | **Firebase Cloud Messaging** (APNs no iOS) |
| Mapas | **Mapbox** |

- **Sem código compartilhado com o AVIA-FRONTEND.** O app gera o próprio cliente tipado da API a partir do OpenAPI e tem arquitetura própria.
- **Desenvolvimento no Windows:** Expo Go no iPhone para começar; para push, localização em segundo plano e bibliotecas nativas, usar *development build* pelo EAS. O iOS exige conta Apple Developer (US$ 99/ano).
- **Requisitos obrigatórios:** localização em segundo plano (entregador), push, mapas, câmera (documentos e foto da entrega), offline básico para o entregador e Google Sign-In.
- **Flutter** foi descartado: UI e animações excelentes, mas com Dart separado do resto da stack, sem diferença para o produto.
- **Skills de IA** em `.agents/skills` (`skills-lock.json`): oficiais da Expo (`expo-router`, `expo-native-ui`, `expo-design-system`, `expo-data-fetching`, `expo-dev-client`, `eas-app-stores`, `eas-update`) e `vercel-react-native-skills`.

---

sitos obrigatórios em qualquer opção: localização em segundo plano (entregador), push, mapas, câmera (documentos/foto da entrega), modo offline básico para o entregador.

---

## 7. Padrões transversais

- **API**: REST JSON versionada (`/api/v1`), documentada com **OpenAPI/Swagger** (springdoc). Front e mobile podem gerar clientes tipados a partir do OpenAPI.
- **Datas**: sempre UTC no banco/API (ISO-8601); fuso da cidade usado só na exibição.
- **Dinheiro**: `BigDecimal` no Java e `NUMERIC(12,2)` no banco — nunca `double`.
- **Idioma**: código e banco em inglês; textos de UI e documentação em português.
- **Git**: branches `main` (produção), `develop` (integração), `feature/*`, `fix/*`; commits no padrão **Conventional Commits**.

---

## 8. Design (Figma)

| Arquivo | Link | Conteúdo |
|---|---|---|
| **AVIA — Design System** | <https://www.figma.com/design/R3EotWLGgsCgH40bsrn21X> | **Foundations** (Variables de cor claro e escuro, espaçamento, raio, 15 estilos de texto, logos, guia de imagens) · **Componentes** (biblioteca do app e da web) · **Telas** (app cliente, entregador e loja; web: landing, painel da loja e backoffice; tema escuro; protótipos navegáveis) |

- Plano gratuito do Figma: 1 modo por coleção (claro e escuro são as coleções `Color · Light` e `Color · Dark`, com os mesmos nomes de token), 3 páginas (seções no lugar de páginas extras) e sem Dev Mode. Para inspecionar medidas e tokens, use o painel de propriedades no modo visualização ou o MCP do Figma.
- A fonte da verdade dos tokens é `Design System/AVIA/tokens.json`. As Variables do Figma foram conferidas contra ele em 05/12/2026 com diferença zero. Ao mudar um token, mude no Figma e no `tokens.json` (PR no AVIA-MOBILE e cópia no AVIA-FRONTEND).
- Nomes de componentes e propriedades no Figma são os nomes a usar no código (lista no README do Design System).
