# Arquitetura do app AVIA (mobile)

App único para Android e iOS, em **React Native + Expo** (SDK 58), com **Expo Router**. Decisão em `TECNOLOGIAS.md` §6.

## Camadas

```
src/
  app/            rotas do Expo Router (cada arquivo é uma tela; _layout.tsx define a navegação)
  presentation/   telas e componentes visuais
  application/    casos de uso e estado
  domain/         entidades, regras e portas (interfaces). TypeScript puro.
  infra/          implementações das portas: HTTP, armazenamento seguro, push, localização, mapa, Sentry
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
- As pastas `android/` e `ios/` são geradas (Continuous Native Generation) e não vão para o Git. Configuração nativa só no `app.config.ts` e em config plugins.
- O Expo Go só tem os módulos nativos dele. Push, localização em segundo plano, Mapbox e Google Sign-In precisam de *development build* (card Infra 3/8).

## Base do app (Infra 4/8)

### Tema

- A fonte da verdade é `Design System/AVIA/tokens.json`. `npm run theme` gera `src/presentation/theme/tokens.generated.ts` (não edite à mão); um teste falha se o arquivo gerado estiver desatualizado.
- `ThemeProvider` segue o tema do sistema, com troca manual (`setPreference`). Estilos que dependem do tema ficam em `*.styles.ts` (`makeStyles(theme)`) e entram com `useThemedStyles`.
- Fontes via `expo-font` (`FONTS`): Plus Jakarta Sans (display), Inter (corpo), JetBrains Mono (números). No React Native cada peso é uma família.
- Componentes base em `src/presentation/components`: `AppText`, `Button`, `Input`, `Card`, `Screen`.

### API e sessão

- `HttpClient` (`src/infra/http`) usa `EXPO_PUBLIC_API_URL` + `/api/v1`, manda `Authorization: Bearer` e converte o problem+json em `DomainError`.
- Refresh automático no 401, numa **fila única**: o refresh token é rotativo e reusar um já trocado derruba todas as sessões da conta. Refresh recusado apaga os tokens e volta ao login.
- Tokens, `deviceId` e último modo ficam no `expo-secure-store` (Keychain/Keystore), nunca no AsyncStorage nem em log (RN 15).
- DTOs em `src/infra/http/dto.ts`, espelho manual; `npm run api:types` gera os tipos do `/v3/api-docs` com a API rodando.
- Estado com Redux Toolkit: [ADR 0001](./adr/0001-estado-redux-toolkit.md).

### Navegação por perfil (RN 2)

Rotas em `src/app`: `index` (carregando), `entrar` (boas-vindas e `entrar/email`), `cliente`, `entregador`, `loja`, `modo` (seletor), `sem-acesso` (conta só interna) e `indisponivel` (sem conexão). O `RootNavigator` envolve cada uma num `Stack.Protected` com as guardas de `routeGuards`. **No máximo uma guarda vale por vez**: quando a sessão muda, o Expo Router vai sozinho para a única tela liberada.

| Papéis | Abre em |
|---|---|
| só `CUSTOMER` / `COURIER` / `STORE_OWNER` ou `ATTENDANT` | direto no modo |
| dois ou mais | último modo usado; sem histórico, o seletor |
| só `INTERNAL_*` | aviso para usar o painel web |

### Login (card [MOB] Login)

- E-mail + código (RN 2.0): `entrar/email` pede o código (`POST /auth/email/code`), respeita o `resendIn` e o `Retry-After` (429) com contagem e entra com 6 dígitos (`textContentType="oneTimeCode"`).
- Primeiro acesso: o 422 `SIGNUP_DATA_REQUIRED` abre o cadastro (nome, celular com máscara, aceite dos termos) e o **mesmo código** é reenviado com os dados. O telefone é validado no app com a mesma regra da API (`PhoneNumbers`).
- Versão dos termos em `EXPO_PUBLIC_TERMS_VERSION` (igual ao `TERMS_VERSION` da API); link opcional em `EXPO_PUBLIC_TERMS_URL`.
- Ao abrir a sessão, as guardas levam ao modo (ou ao seletor).
- **Google:**
  - `@react-native-google-signin/google-signin` atrás da porta `GoogleIdentity` (`NativeGoogleIdentity`): Credential Manager no Android, Google Sign-In no iOS;
  - o ID token vai para `POST /auth/google` com o `deviceId`. O `webClientId` é a audiência que a API valida, e o `iosClientId` muda por variante;
  - conta nova: o 422 `SIGNUP_DATA_REQUIRED` mostra o aceite dos termos nas boas-vindas e chama de novo com `termsVersion`, usando `signInSilently` (sem abrir o seletor de novo);
  - sem o módulo nativo (Expo Go) ou sem Play Services: erro `GOOGLE_UNAVAILABLE` com explicação, e o e-mail segue disponível;
  - o plugin entra no `app.config.ts` só com `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (esquema de URL = client id ao contrário). Sair também desconecta a conta Google do app;
  - o telefone de contato de quem entrou pelo Google (`canPlaceOrders=false`) é pedido antes do primeiro pedido, no checkout (Telas 4/13).

### Push (Infra 5/8)

- Decisão em `docs/adr/0002-push.md`: `expo-notifications` com o token nativo do aparelho (FCM no Android), atrás da porta `PushMessaging`.
- Logado, o app registra o token se a permissão já existe (`enablePush({ ask: false })`). O pedido do sistema só abre pelo botão do `PushPrimerCard`, que explica o uso antes (RN 15).
- O token registrado fica no `expo-secure-store`. Quando muda, é registrado de novo; no logout sai da API (`DELETE /me/device-token`) antes de a sessão acabar.
- Tocar na notificação: `routeForNotification` (domínio) leva `orderId` para `/pedido/{id}` e `type: OFFER` para o início do entregador. Para o cliente, `/pedido/{id}` é o acompanhamento (Telas 5/13); a tela do pedido para o entregador vem nas Telas 12/13.
- Canal Android `pedidos` (importância máxima, com som). iOS pendente da conta Apple (chave APNs).

### Nativo: permissões, localização, câmera, mapa e Sentry (Infra 6/8)

- **Permissões (RN 15):** textos em português no `app.config.ts`, pelos plugins de `expo-location`, `expo-camera` e `expo-image-picker`. Antes do pedido do sistema, a tela mostra o `PermissionPrimer` (explicação e "Agora não"; se já foi recusada, leva aos ajustes). Recusar não trava o app, só a função.
- **Localização do entregador (RN 10):**
  - `ExpoLocationTracker` (porta `LocationTracker`) usa `startLocationUpdatesAsync` a cada ~10 s ou 30 m, com o serviço em primeiro plano do Android ("Você está online");
  - a tarefa `avia-courier-location` é definida no escopo global e manda cada posição para `PUT /couriers/me/location`;
  - `syncLocationTracking(online)` liga e desliga conforme o estado online e só liga com a permissão "sempre". A fila offline fica com o card Telas 9/13.
- **Câmera e fotos:** só a configuração e as permissões; o uso entra nos cards de cadastro e entrega.
- **Mapa (Mapbox):**
  - `AppMap` (presentation) usa `@rnmapbox/maps` com o estilo claro ou escuro do tema e o token público `EXPO_PUBLIC_MAPBOX_TOKEN`;
  - o SDK nativo só entra no build com o token secreto `RNMAPBOX_MAPS_DOWNLOAD_TOKEN` nas variáveis do EAS (`react-native.config.js` e o plugin são condicionais);
  - sem o token, no Expo Go e nos testes, o `AppMap` mostra "Mapa indisponível".
- **Sentry:**
  - `initMonitoring` (infra) liga o Sentry com `EXPO_PUBLIC_SENTRY_DSN`, `environment` = `APP_ENV`, `sendDefaultPii: false` e `scrub` em todo evento e breadcrumb (e-mail, telefone, tokens, coordenadas e endereço viram `[filtrado]`);
  - os source maps saem do `metro.config.js` (`getSentryExpoConfig`) e do plugin, com o `SENTRY_AUTH_TOKEN` só nas variáveis do EAS.

## Telas do cliente

### Endereços (Telas 1/13, RN 2.1 e RN 3)

- **Rotas:** `/enderecos` (lista) e `/enderecos/novo`, só no modo cliente. O início do cliente mostra o endereço padrão e leva à lista.
- **Lista:** o padrão vem primeiro e marcado; "Usar este endereço" troca o padrão (`PUT /customer/addresses/{id}/default`). Excluir o padrão faz a API escolher outro, e o app relê a lista.
- **Novo endereço:**
  - busca por texto ou "Usar minha localização" (permissão "durante o uso", porta `CurrentPosition`);
  - pino fixo no centro do mapa: arrastar o mapa refaz a geocodificação reversa;
  - rua, número, bairro, complemento e apelido (Casa, Trabalho ou outro nome). O primeiro endereço vira o padrão.
- **Geocodificação:** porta `Geocoder`, montada como `FallbackGeocoder(MapboxGeocoder, DeviceGeocoder)`:
  - primeiro a Mapbox (Geocoding API v6, token público `EXPO_PUBLIC_MAPBOX_TOKEN`, só Brasil, perto da posição);
  - sem token, sem resultado ou com erro, o geocodificador do aparelho (`expo-location`: Apple no iOS, Google no Android), sem chave. Funciona no Expo Go. O estado por extenso vira a sigla, e no Android a cidade vem de `subregion`.
- **Digitar o endereço:** a pessoa escolhe a cidade entre as atendidas (`GET /public/cities`) e preenche rua, número, bairro, CEP opcional, complemento e referência.
  - A API exige latitude e longitude, porque o back não geocodifica (`NoGeocoder`). Por isso o app procura "rua, número - bairro, cidade - UF" no geocodificador e manda o ponto achado.
  - Sem ponto, avisa "Não achamos esse endereço no mapa" e não salva.
- **Cidade:** vem do lugar geocodificado e precisa estar em `GET /public/cities` (comparação sem acento, com a UF). Fora da lista, ou se a API responder `CITY_NOT_SERVED` / `ADDRESS_OUTSIDE_CITY`, a tela vira "Ainda não chegamos em X" e envia um lead `CITY_REQUEST` (`POST /public/leads`).
- **Editar** (`/enderecos/[id]`): o mesmo formulário, preenchido. Sem mexer no pino, salva com a cidade já gravada (`cityId`); mexendo, a cidade vem do lugar novo e passa de novo pela RN 3. Excluir pede confirmação.
- **Ponto de referência** opcional, para o entregador achar a porta.
- **Cidades atendidas** (`/cidades`, RN 3 v0.4, Figma "B4 · Cidades atendidas"): chips das UFs que têm cidade ativa ("PB · 1"), busca por nome sem acento e lista da UF escolhida. Com uma UF só, ela já vem escolhida. Tocar numa cidade abre `/enderecos/novo?cidade=<id>`, que entra direto no modo digitado com a cidade marcada. A lista vem de `loadCities` (`GET /public/cities`, uma vez por sessão) e o filtro é local (`domain/entities/ServedCities.ts`); a API também aceita `?state=UF`. Atalhos: "Ver cidades atendidas" no novo endereço e na tela de cidade não atendida.

### Início e busca (Telas 2/13, RN 3, RN 4.3 e RN 5)

- **Abas do cliente** (`src/app/cliente/`, `ClientTabs`): Início, Busca, Pedidos (meus pedidos, Telas 6/13) e Perfil (trocar modo, push e sair).
- **Início:**
  - cabeçalho "Entregar em" com o endereço padrão (abre `/enderecos`);
  - atalho para a busca, categorias em chips e "Perto de você";
  - sem endereço, convida a adicionar um.
- **Busca:**
  - texto com espera de 300 ms (`q` na API, nome ou descrição sem acento);
  - chips "Aberto agora", "Até 30 min", "Entrega grátis", "Nota 4,5+", "Favoritos" e ordenação (relevância, perto, taxa, tempo, nota);
  - nada encontrado sugere limpar os filtros.
- **Vitrine** (`storefrontSlice`):
  - duas listas independentes (`home` e `search`) para o endereço padrão (RN 3). Trocar o endereço padrão recarrega o início;
  - puxar para atualizar e rolagem infinita (páginas de 20). Uma resposta antiga da busca é descartada (`requestId`);
  - a API já põe as fechadas no fim (ordenação por relevância) e esconde as pausadas (RN 4.3). Fechada aparece apagada, com o selo "FECHADO".
- **Favoritos** (RN 5): o coração muda na hora; se a API falhar, volta e mostra um aviso por 4 s.
- **Query:** `storeQuery()` no domínio só manda os filtros ativos (`maxFee=0` para "Entrega grátis").
- **Pendente:** foto de capa e logo das lojas (a API ainda não devolve) e o selo "TURBO" do Figma (sem regra definida).

### Loja, produto e sacola (Telas 3/13, RN 4.3, RN 4.4 e RN 5)

- **Rotas** (modo cliente):
  - `/lojas/[id]` (loja);
  - `/lojas/[id]/produto/[productId]` (modal);
  - `/sacola`;
  - `/checkout` (Telas 4/13).

  O card da vitrine abre a loja. `/loja` continua sendo o modo loja.
- **Loja:**
  - `catalogSlice` busca juntos `GET /customer/stores/{id}?addressId=` e `GET .../menu`, e guarda por loja;
  - chips de categoria no topo levam à seção e acompanham a rolagem;
  - esgotado aparece apagado e não abre;
  - loja fechada mostra o cardápio sem deixar pedir (RN 4.3).
- **Produto:**
  - rádio quando o máximo do grupo é 1, contador por opção quando é maior;
  - "OBRIGATÓRIO" até atingir o mínimo;
  - o primeiro item disponível já vem marcado em grupos de 1 obrigatório;
  - observação, quantidade e selo +18;
  - "Adicionar" só com todos os mínimos, o produto disponível e a loja aberta.
- **Preço** (`domain/entities/Menu.ts`): igual ao `CatalogMenuPricing` do back.
  - Complementos são somados, contando o contador.
  - Grupos de sabor (`flavor`) seguem a regra da loja: o maior (`MAX`, padrão) ou a média arredondada ao centavo (`AVERAGE`).
  - Contas em centavos. O servidor recalcula tudo no checkout (RN 7.2): o preço do app é só para mostrar.
- **Sacola** (`domain/entities/Cart.ts` e `cartSlice`):
  - de uma loja só (RN 5): item de outra loja pergunta "Esvaziar a sacola e começar de novo?";
  - itens iguais (produto, complementos e observação) se juntam; zerar o último item apaga a sacola;
  - fica no AsyncStorage (`AsyncCartStorage`, chave `avia.cart.v1`), com ids, nomes e preços, nada sensível;
  - ao abrir a sacola, `refreshCart` confere com o cardápio atual: preço novo e itens esgotados. Esgotado sai do subtotal e bloqueia o "Continuar";
  - a barra "Ver sacola · n itens · R$" aparece no início, na busca e na loja da sacola.
- **Checkout:** entrega, taxa de serviço, cupom, gorjeta e aceite do +18 estão na seção a seguir.
- **Pendente:** foto dos produtos e capa da loja (a API devolve `photoUrl`, mas ainda não há upload no painel).

### Checkout e Pix (Telas 4/13, RN 7.1, RN 7.2, RN 6.2, RN 4.4 e RN 2.0)

- **Rotas:**
  - `/checkout`;
  - `/pix/[id]`;
  - `/pedido/[id]`: o acompanhamento (Telas 5/13).
- **Valores do servidor:** cada mudança no checkout pede uma prévia (`POST /customer/orders/preview`, com espera de 400 ms) e a tela mostra o que a API calcula: subtotal, desconto, entrega, serviço, gorjeta, total e tempo (RN 7.2).
  - Só a prévia mais recente vale (`requestId`).
  - Enquanto ela não chega, entrega e total ficam "calculando…" e o botão fica desligado.
- **Cupom:**
  - "Aplicar" pede uma prévia com o cupom;
  - recusado (`COUPON_*`), a mensagem fica embaixo do campo e o cupom não entra;
  - aceito, aparece a linha de desconto.
- **Pagamento:** só as formas que a loja aceita.
  - "Cartão no app" fica desligado (`CARD_IN_APP_ENABLED`) até o provedor de pagamentos ([DEC]).
  - Dinheiro tem o campo "Troco para quanto?", que precisa ser maior que o total (RN 7.1).
- **Telefone:** sem `canPlaceOrders`, a tela pede o celular (`PUT /me/phone`) antes de liberar o pedido (RN 2.0).
- **+18:** sacola com item +18 exige marcar "Tenho 18 anos ou mais" (RN 4.4).
- **Retirada:** só aparece quando a loja permite.
- **Um pedido por toque:** o caso de uso barra um segundo envio enquanto o primeiro está em curso, e cada tentativa manda um `Idempotency-Key` (`expo-crypto`).
  - Repetir o mesmo pedido (rede caiu) reaproveita a chave; mudar qualquer coisa gera outra.
  - A API devolve o pedido já criado para a mesma chave.
- **Sacola:** esvazia quando o pedido já está com a loja (pagamento na entrega). Com Pix, só depois de pago: Pix vencido não perde a sacola.
- **Pix** (Figma D4/D5):
  - QR (`react-native-qrcode-svg`), copia-e-cola com cópia (`expo-clipboard`) e contador até o vencimento da API (15 min);
  - a tela confere o pedido a cada 5 s e, pago, vai para `/pedido/[id]`;
  - vencido: "Gerar novo Pix" (novo pedido com os mesmos itens, outra chave) ou "Trocar a forma de pagamento".
- **Pix de desenvolvimento:**
  - enquanto não há provedor, a API em `dev` gera um Pix de mentira (`avia.order.fake-payments`);
  - o botão "Simular pagamento (dev)" aparece em `__DEV__` ou com `EXPO_PUBLIC_FAKE_PAYMENTS=true`;
  - com a API sem esse modo, a tela mostra `PAYMENT_PROVIDER_UNAVAILABLE` e oferece trocar a forma de pagamento.
- **Pendente:** cartão no app pelo componente seguro do provedor (depois da [DEC]).

### Acompanhamento, chat e cancelamento (Telas 5/13, RN 6.1, RN 6.4, RN 6.5, RN 10 e RN 13)

- **Rotas:**
  - `/pedido/[id]`: acompanhamento. É o destino do toque no push e do deep link `avia://pedido/{id}`.
  - `/conversa/[id]?with=store|courier`: chat.
- **Tempo real:** `RealtimeGateway` (porta) com STOMP (`@stomp/stompjs`, `src/infra/realtime`), o mesmo desenho do AVIA-FRONTEND.
  - O CONNECT manda `Authorization: Bearer <jwt>` lido do secure store. Se o token vence em menos de 30 s, o app troca antes.
  - Reconexão com backoff (1 s → 30 s) e re-assinatura de tudo.
  - Frames binários e NULL no fim (`forceBinaryWSFrames`, `appendMissingNULLonIncoming`), por causa do WebSocket do React Native.
  - O gateway para ao sair da conta ou quando a sessão expira: a próxima conexão usa o token de quem entrar.
- **Filas** (`watchOrder`):

  | Fila | O que o app faz |
  |---|---|
  | `/user/queue/orders/{id}` | Mudança de status: recarrega o pedido pela API |
  | `/user/queue/orders/{id}/courier` | Posição do entregador |
  | `/user/queue/orders/{id}/chat` | Mensagens novas, sem repetir pelo id |

- **Segundo plano:** ao voltar para o app (`AppState` ativo), o pedido é recarregado. Uma recarga que falha não tira o pedido da tela.
- **Estágios** (Figma E1 a E5, `trackingStage`):
  - **E1 · Esperando a loja:** contagem dos 5 min do aceite.
  - **E2 · Em preparo:** previsão em minutos.
  - **E3 · A caminho:** mapa com o destino e o entregador. O entregador só aparece em `OUT_FOR_DELIVERY` (RN 10).
  - **E4 · Entregue:** convite para avaliar (a avaliação é das Telas 6/13).
  - **E5 · Cancelado:** quem cancelou, o motivo e o aviso de reembolso quando o pagamento foi online.
  - Em todos os estágios, menos o cancelado, há a linha do tempo com horários.
- **Código de entrega** (RN 6.5): 4 dígitos em destaque enquanto o pedido de entrega está ativo. Só o dono do pedido recebe o código da API.
- **Cancelar** (RN 6.4, `cancelAction`):
  - antes do aceite, "Cancelar pedido" cancela na hora;
  - em preparo, "Pedir cancelamento" abre um pedido para a loja decidir;
  - com o pedido já pedido, a tela mostra "aguardando a loja";
  - a caminho, não há botão (só o suporte).
  - O motivo vem de opções prontas ou é digitado (até 300 caracteres).
- **Chat** (RN 13):
  - com a loja durante todo o pedido; com o entregador só quando há entregador (`hasCourier`);
  - ninguém vê telefone: a API manda só o primeiro nome de quem escreveu (RN 15);
  - conversa encerrada ou sem entregador: o campo some e a tela explica por quê.
- **Mapa:** `AppMap` ganhou `markers`. Sem o módulo nativo (Expo Go, testes), o aviso lista os pontos em texto.

### Avaliação, ocorrência, meus pedidos e pedir de novo (Telas 6/13, RN 11, RN 14 e RN 5)

- **Rotas:**
  - aba `/cliente/pedidos` (F3);
  - `/avaliar/[id]` (F1);
  - `/ocorrencia/[id]` (F2).
  - O acompanhamento de um pedido entregue mostra os atalhos: "Avaliar pedido", "Abrir ocorrência" e "Pedir de novo".
- **Meus pedidos** (`GET /customer/orders`):
  - lista paginada de 20 em 20, com rolagem infinita e puxar para atualizar;
  - status e data em cada pedido; tocar abre `/pedido/[id]` (acompanhamento ou detalhe);
  - pedido terminado tem "Pedir de novo".
- **Pedir de novo** (`reorder` em `cartSlice`, `reorderCart` no domínio):
  - remonta a sacola com o cardápio de hoje e o preço atual (mesmas opções e observações);
  - item esgotado, fora do cardápio ou com opção que sumiu fica de fora;
  - a sacola abre com um aviso (`/sacola?notice=`) do que ficou de fora e do que mudou de preço;
  - sacola de outra loja: o app pergunta antes de esvaziar.
- **Avaliação** (RN 11, `POST` e `GET /customer/orders/{id}/review`):
  - estrelas da loja e do entregador separadas (entregador só em pedido de entrega e opcional);
  - chips de motivo, que mudam com a nota e entram no começo do comentário (a API guarda só texto);
  - comentário opcional de até 1000 caracteres.
  - Uma por pedido: já avaliado, a tela mostra a avaliação e a resposta da loja. `REVIEW_ALREADY_EXISTS` recarrega a avaliação.
  - Prazo de 7 dias depois da entrega (o mesmo da API).
- **Ocorrência** (RN 14, `POST /customer/support/tickets` em multipart):
  - tipo (item faltando, pedido errado, não chegou, qualidade ou atraso, outro) e descrição;
  - até 3 fotos da câmera ou da galeria (`expo-image-picker`, qualidade 0,6);
  - só até 48 h depois da entrega (ou da devolução): depois disso o botão some e a tela explica. A API confere de novo (`SUPPORT_WINDOW_CLOSED`).
- **HttpClient:** um corpo `FormData` vai sem `Content-Type`, e o fetch monta o boundary.

### Perfil, termos, sem conexão e carregando (Telas 7/13, RN 2.0, RN 2 e RN 15)

- **Perfil (F4)**: `screens/account/ProfileScreen`, na aba `cliente/perfil`. Mostra nome e e-mail, telefone de contato editável (`savePhone`, com a mesma máscara do checkout), vincular ou desvincular o Google, `PushPrimerCard`, Meus endereços, Trocar modo (só com mais de um modo), termos, exportar meus dados e sair.
- **Google**: `GET /me` traz `hasPassword` e `googleLinked`. `linkGoogle` abre o seletor do Google e manda o ID token para `POST /me/identities/google`; `unlinkGoogle` chama `DELETE`. O botão de desvincular só aparece quando sobra outra forma de entrar (`canUnlinkGoogle`: e-mail ou senha). É a mesma regra da API, que responde `LAST_LOGIN_METHOD`.
- **Exportar (LGPD)**: `GET /me/data-export` vira JSON e vai para o compartilhamento do sistema (`Share`). O app não grava o arquivo.
- **Excluir a conta**: confirmação dupla, primeiro o aviso e depois digitar EXCLUIR. Chama `POST /me/account-deletion` com `confirmation=EXCLUIR` e, se der certo, `signOut`. As recusas da API (`ORDERS_IN_PROGRESS`, `ACCOUNT_HAS_OTHER_ROLES`) aparecem no próprio bloco.
- **Termos (RN 15)**: `restoreSession` consulta `GET /me/terms`. Se a conta não aceitou a versão vigente, `session.termsVersion` fica preenchido e a guarda `terms` libera só a rota `termos`. Em `TermsScreen` a pessoa lê os termos e toca em "Li e aceito" (`POST /me/terms`), ou sai. Qualquer chamada logada que volte com `TERMS_VERSION_OUTDATED` dispara `checkTerms` por `HttpClient.onTermsOutdated` e cai na mesma tela.
- **Sem conexão (F5)**:
  - Porta `Connectivity`, com o adaptador `NetInfoConnectivity` (`@react-native-community/netinfo`). O app só fica offline quando não há rede ou quando a internet foi dada como inalcançável.
  - `watchConnectivity`, iniciado no `RootNavigator`, mantém `connectivity.online` e conta `reconnects`. O `OfflineBanner` global aparece no topo.
  - Quando a internet volta, o início, Meus pedidos e o acompanhamento recarregam (eles dependem de `reconnects`). Se a primeira carga tinha falhado (tela `indisponivel`), a sessão é tentada de novo sozinha. A tela `indisponivel` continua com o botão "Tentar de novo".
- **Carregando (F6)**: `Skeleton` e `ListSkeleton` nas listas de lojas e de pedidos. Eles pulsam e param com "reduzir movimento".
- **Nativo**: o NetInfo é um módulo nativo, então precisa de um novo build do dev client.

## Telas do entregador

### Cadastro, documentos e aprovação (Telas 8/13, RN 2.4 e RN 15)

- **Entrada**: no perfil do cliente, "Quero entregar com a AVIA" abre `entregador-cadastro` (`CourierSignupScreen`). `POST /couriers/me` cria o cadastro `PENDING` e dá o papel COURIER à conta. O app relê a conta (`reloadUser`) e escolhe o modo entregador. `/couriers/**` só exige login: quem ainda é só cliente pode se cadastrar.
- **G1 · Dados** (`CourierForm`): cidade (de `GET /public/cities`), CPF, veículo, placa e CNH (só moto e carro) e chave Pix. A validação no aparelho é igual à da API: CPF com dígitos verificadores, placa ABC1234 ou ABC1D23, CNH com 11 dígitos. Tudo vai sem máscara. No cadastro reprovado, o mesmo formulário corrige os dados por `PUT`, sem o CPF, que só muda pelo suporte.
- **Rota do modo** (`CourierHomeScreen` em `entregador.tsx`): `courierStep` escolhe a tela pelo status. `PENDING` mostra os documentos (G2), `IN_REVIEW` a análise (G3, com "Atualizar"), `REJECTED` o motivo e "Corrigir dados" e "Reenviar" (G4), `SUSPENDED` o aviso, e `APPROVED` o início do entregador (Telas 9/13; por enquanto, o `ModeHomeScreen`). O cadastro recarrega quando a internet volta.
- **G2 · Documentos**: selfie, e para moto ou carro também CNH e CRLV (`requiredDocuments`).
  - `DocumentCamera` usa o `expo-camera`, com guia de enquadramento (oval para a selfie com a câmera frontal, moldura para o documento), prévia, "Tirar de novo" e "Usar esta foto".
  - Sem permissão, entra o `PermissionPrimer`; se a permissão foi negada de vez, ele leva aos Ajustes.
  - O envio é multipart (`type`, `file`). Ao trocar a foto de um documento, o anterior é apagado na API.
  - "Enviar para análise" só libera quando nada falta.
- **RN 15**: a foto fica no cache do app (`takePictureAsync`), nunca na galeria. Depois do envio, a porta `PhotoCache` (`FilePhotoCache`, `expo-file-system`) apaga o arquivo.
- **Limites**: o upload mostra "Enviando…", sem porcentagem, porque o `fetch` não informa o progresso. A data de nascimento (18+) do Figma não existe na API (`CourierRequest`) e fica para uma mudança no back.

### Ficar online e localização em segundo plano (Telas 9/13, RN 2.4 e RN 10)

- **Tela**: o entregador aprovado cai no `CourierOnlineScreen` (G5 e G6), aberto pelo `CourierHomeScreen`.
- **G5 · Offline**: "Ficar online" segue os passos de `goOnline`:
  1. Confere a permissão e, se faltar, pede "durante o uso" e depois "sempre".
  2. Confere o GPS (`LocationTracker.servicesEnabled`).
  3. Pega a posição atual.
  4. Chama `POST /couriers/me/online` com ela.
  5. Liga a tarefa em segundo plano (`syncLocationTracking`).

  Sem "Permitir sempre", a pessoa continua offline e vê a explicação, com "Abrir ajustes". O mesmo vale para GPS desligado, sem posição e `COURIER_NOT_APPROVED`.
- **G6 · Online**: mapa com a posição, tempo online do dia e "Ficar offline" (`POST /offline` e parar a tarefa). "Trocar modo" fica desabilitado enquanto online.
- **Tempo online do dia**: contado no aparelho (`OnlineClock` em `domain/entities/Presence.ts`, salvo no `PreferenceStore`). Soma as sessões do dia e zera à meia-noite; a sessão aberta passa a contar desde 0h.
- **Segundo plano**: a tarefa `avia-courier-location` (Infra 6/8) manda a posição a cada ~10 s ou a cada 30 m, com a notificação fixa do Android.
  - O destino é o `LocationOutbox`: sem rede, ele guarda só a posição mais recente (a API só usa a última) e a manda na próxima tentativa.
- **Ao abrir o app**: `loadPresence` compara a API com o aparelho.
  - Se a API tirou do online (sem posição por um tempo, por exemplo com o app fechado), o app para a localização, fecha o relógio e mostra "Você ficou offline".
  - Se ainda está online, religa a tarefa.
  - A tela recarrega quando a internet volta.
- **Sair**: `signOut` com a localização ligada chama `POST /offline` e para a tarefa antes de apagar o token.
- **Teste manual pendente**: a posição chegando à API com a tela do Android desligada por 5 min. Precisa de development build e emulador com rota simulada.

### Oferta, corrida e confirmação da entrega (Telas 10/13, RN 10, RN 6.2, RN 6.5, RN 4.4, RN 15)

- **Estado**: `application/courier/deliverySlice.ts` guarda a oferta aberta, a corrida em andamento (`GET /couriers/me/deliveries/current`) e o fechamento da última. O `CourierOnlineScreen` troca o início pela corrida quando há uma.
- **Ofertas ao vivo**: `watchOffers` assina `/user/queue/offers` enquanto o entregador está online.
  - `OFFER` abre a oferta; `OFFER_CLOSED` a tira da tela.
  - Com o app fechado, chega o push `type: OFFER` (prioridade alta) e o app abre em `/entregador`. Lá, `loadDelivery` busca as ofertas abertas.
- **G7 · Oferta**: modal em tela cheia que vibra ao abrir. Mostra loja, bairro, distância, valor, forma de pagamento e quanto cobrar.
  - Contador de 45 s calculado a partir do `expiresAt`; ao zerar, a oferta some.
  - "Aceitar" com 409 `OFFER_NOT_AVAILABLE` avisa que outro pegou; "Recusar" passa a vez.
- **G8 · Retirar**:
  - "Abrir rota" abre o app de mapas com o destino.
  - "Cheguei na loja" (`/arrived`).
  - Conferência dos itens (obrigatória) e "Retirei o pedido" (`/picked-up`).
- **G9 · Entregar**: primeiro nome do cliente, endereço com complemento e referência, e telefone mascarado `(31) •••••-1234` (RN 15).
  - No pagamento na entrega, aparecem o valor a cobrar e o troco.
- **G10 · Confirmar**: código de 4 dígitos (`/complete`).
  - Depois de 3 códigos errados (ou do bloqueio da API), aparece "Entregar com foto e localização": câmera com prova, `POST /complete-with-proof` com a posição atual, e a foto sai do cache.
  - Pedido com item +18 exige marcar que o documento foi conferido (RN 4.4).
- **G11 · Problema**: motivo (cliente ausente, endereço não encontrado, recusou) em `/issue`.
  - Depois disso, dá para confirmar a entrega ou "Devolver à loja" (`/return`).
- **Pendente**:
  - Chat com o cliente e ligação pela central (não há central telefônica).
  - Som próprio da oferta com o app aberto (hoje só vibra; o push toca o som do canal).

### Ganhos e extrato (Telas 11/13, RN 8)

- **Rota**: `entregador-ganhos` (`CourierEarningsScreen`), aberta por "Meus ganhos" no início do entregador.
- **Dados**: `GET /couriers/me/statement`, com os lançamentos mais recentes primeiro e até 100 por página.
  - `loadEarnings` busca páginas até passar do começo do mês (ou da semana, quando ela começou no mês anterior), com teto de 5 páginas.
- **Totais** (`domain/entities/Earnings.ts`): hoje, semana (começa na segunda) e mês, no fuso do aparelho.
  - Ganhos = corridas (`DELIVERY_FEE`) + gorjetas (`TIP`, 100% do entregador) + ajustes e estornos.
  - O dinheiro recebido dos clientes (`CASH_COLLECTED`) aparece à parte.
- **Saldo**: positivo é "A receber"; negativo é "A repassar à AVIA" (dinheiro recebido acima do que há a receber). O repasse sai no fechamento semanal.
- **Pendente**: data do próximo repasse (a API ainda não expõe o ciclo).

## Telas da loja

### Fila de pedidos e alerta (Telas 12/13, RN 2.3, RN 6.2, RN 6.4, RN 13, RN 15)

- **Rota**: `loja` (`StoreQueueScreen`), no lugar do início provisório. Estado em `application/storeStaff/storeOrdersSlice.ts`.
- **Seletor de loja**: `GET /store/memberships`. Com uma loja, entra direto; com mais de uma, pergunta, e há "Trocar loja".
- **H1 · Fila**: `GET /store/stores/{id}/orders` (só os ativos), em abas com contagem.
  - Abas: Novos (`AWAITING_ACCEPTANCE`), Em preparo, Prontos (`READY`, `AWAITING_PICKUP`, `AWAITING_COURIER`, `COURIER_TO_STORE`) e Em entrega.
  - Pedido novo mostra "Aceite em m:ss", contados 5 min a partir do `placedAt`.
- **Tempo real**: `/topic/store/{id}/orders`. Cada mudança recarrega a fila pela API.
  - Pedido novo cancelado por outra pessoa (sem aceite em 5 min, ou pelo cliente) sai com aviso, menos quando foi este aparelho que recusou.
  - O pedido de cancelamento do cliente também avisa; a decisão é no painel.
- **H2 · Alerta** (RN 13): o port `AlertSound` (`infra/sound/ExpoAlertSound.ts`, `expo-audio`) toca `assets/sounds/new-order.wav` em loop, mesmo no silencioso, e vibra em loop.
  - Toca enquanto houver pedido em `AWAITING_ACCEPTANCE` e para ao aceitar, recusar, cancelar ou sair da tela.
  - O toque foi gerado para o projeto: dois tons e uma pausa.
  - Com o app fechado, quem avisa é o push `type: NEW_ORDER`, de prioridade alta, enviado ao dono e aos atendentes. Tocar abre `/loja`.
- **H3 · Detalhe** (modal): itens com complementos e observação, observação do pedido, primeiro nome e telefone mascarado (RN 15), endereço, pagamento e troco.
- **H4 · Recusar**: o motivo é obrigatório, escolhido entre os sugeridos ou digitado em "Outro" (RN 6.4).
- **H5**: "Pedido pronto" (`/ready`). Na retirada, depois vem "Cliente retirou" (`/hand-over`). Na entrega, quem confirma a retirada é o entregador.
- **Ações otimistas**: aceitar, recusar, pronto e retirou mudam a fila na hora. Se a API recusar, o pedido volta como estava e o erro aparece.
- **Permissões**: aceitar, recusar e pronto valem para dono e atendente. As permissões da API (preços, banco, plano, relatórios, atendentes) não tocam nessas telas.
- **Pendente**:
  - Chat do pedido com o cliente.
  - Decidir o pedido de cancelamento do cliente no app (hoje só no painel).
  - Teste em aparelho: alerta em menos de 2 s e som com a tela bloqueada.

### Pausar a loja e esgotados (Telas 13, RN 2.3, RN 4.3)

- **Situação**: `GET /store/stores/{id}/operation`, carregada com a fila. Fora do horário, a fila avisa que a loja não está recebendo pedidos.
- **H6 · Pausar**: "Pausar loja" abre a escolha de motivo (Muito movimento, Falta de entregador ou "Outro", que pede texto) e de duração (15 min, 30 min, 1 hora ou até retomar). Envia `POST /pause {reason, minutes}`, com `minutes` nulo para "até retomar".
  - Pausada, a fila mostra a faixa "Loja pausada" com o tempo restante, que se atualiza a cada 30 s, e o botão "Retomar pedidos" (`POST /resume`).
  - A pausa com duração termina sozinha na API.
- **H7 · Esgotados**: rota `loja-esgotados` (`StoreStockScreen`), aberta pelo botão "Esgotados" da fila.
  - Lista os produtos (`GET /store/stores/{id}/menu/products`), cada um com suas opções e uma chave de disponível ou esgotado.
  - A busca ignora acento e caixa e procura no produto e nas opções.
  - A chave é otimista (`PUT .../products/{id}/availability` ou `.../options/{id}/availability`): muda na hora e volta como estava se a API recusar.
- Estado em `application/storeStaff/storeOperationSlice.ts`, port `StoreOperationRepository`.

## Identidade do app

- `app.config.ts`: nome **AVIA**, `scheme` `avia`, versão 0.1.0, `ios.bundleIdentifier` e `android.package` `br.com.avia.app`.
- Ícone, ícone adaptativo do Android (frente, fundo e monocromático), splash claro e escuro e favicon saem de `Design System/AVIA/assets/Logos/avia-app-icon.svg` com `npm run brand` (`scripts/brand/generate-assets.mjs`). Os traços são lidos do SVG, nunca redesenhados.
- O ícone de iOS sai em quadrado cheio, porque o sistema aplica a máscara. No Android, o monograma fica dentro da zona segura.
- Projeto no EAS: `@diogograciano/avia`; `owner` e `extra.eas.projectId` (públicos) ficam no `app.config.ts`.

## Ambientes

`APP_ENV` (`local`, `staging`, `production`) define nome, bundle id, `scheme` e a exigência de API em HTTPS fora do local (`resolveAppVariant` no `app.config.ts`, testado em `tests/config`). Os perfis do `eas.json` fixam o `APP_ENV` e o ambiente de variáveis do EAS (`development`, `preview`, `production`). Comandos no README.

## CI/CD (Infra 7/8)

- **`ci.yml`** (PR e push em `develop` e `main`): `npm ci`, lint, typecheck, testes e `expo-doctor`. É o check obrigatório da `develop`.
- **`preview.yml`** (merge na `develop`):
  - gera o fingerprint do nativo (`eas fingerprint:generate`);
  - se já existe um build de preview com o mesmo fingerprint, publica um **EAS Update** no canal `preview`;
  - se não existe, gera um **build** novo de preview.
  - Por enquanto só Android; o iOS entra com a conta Apple.
- **`release.yml`** (tag `v*` que esteja na `main`): build de produção do Android. O `--auto-submit` e o iOS entram com as contas das lojas (Infra 8/8).
- **`runtimeVersion`** pela política `fingerprint` e `updates.url` do projeto EAS: um update nunca cai num binário com nativo diferente. Cada perfil do `eas.json` tem um canal (`development`, `preview`, `production`).
- Os dois workflows de publicação exigem o secret **`EXPO_TOKEN`** no repositório (token de acesso do Expo, criado pelo dono da conta). Sem ele, o `preview.yml` só registra um aviso e o `release.yml` falha com a explicação.
