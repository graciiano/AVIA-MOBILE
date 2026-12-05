# AVIA

Entrega urbana multicategoria: restaurantes, lanchonetes, farmácias e adegas numa só sacola, em minutos. A linguagem visual é rápida e urbana — geometria aerodinâmica, superfícies de alto contraste, dados em mono — e evita de propósito os clichês de delivery (moto, scooter, sacola de papel, talheres cruzados, verde de "fresquinho").

Este sistema foi construído a partir do guia de identidade AVIA v1.0 e das oito telas de produto que vieram com ele (boas-vindas, login, início, busca, detalhe de loja, sacola, acompanhamento de pedido, perfil). Todos os valores aqui são os valores exatos do guia; nada foi arredondado nem inventado.

## Princípios

1. **Direção, não decoração.** O eixo de 12° para frente é o único gesto gráfico da marca. Ele aparece na travessa do monograma e em mais nada: sem setas sobrando, sem linhas de velocidade, sem itálico.
2. **Borda, não sombra.** A hierarquia se faz com `outline-variant` e com os três níveis de `surface-container`. A única sombra do sistema está na moldura de celular dos espécimes, que não é interface.
3. **Laranja é ação, verde é confiança.** `tangerine` move o pedido para frente (CTA, turbo, rota ativa). `emerald` diz que algo é confiável ou está disponível (farmácia, loja verificada, aberto, grátis). Nenhum dos dois é decorativo: um acento que não significa nada é um acento errado.
4. **Dado é mono.** Preço, nota, ETA, horário e contagem vão em `mono-sm` (ou `mono-lg`, quando o número é o protagonista: ETA, valor da corrida, código de entrega, métrica) com `tabular-nums`, para não dançar enquanto atualizam. Texto é `Inter`, títulos são `Plus Jakarta Sans`.
5. **Obsidiana é o palco.** Momentos de marca — splash, onboarding, banner turbo, cartão de rota ao vivo — são blocos `obsidian` dentro da tela clara. O resto é branco quente e quieto.

## Cores

Quatro cores de marca, oito cores semânticas de ação, oito de superfície, duas de erro. Dois temas: `light` (o tema do produto hoje) e `dark` (aplicado às telas principais no Figma). Os valores completos e a nota de uso de cada token estão na aba Colors.

### As quatro cores de marca

| Token | Valor | O que é |
| --- | --- | --- |
| `tangerine` | `#FF5A1F` | Acento primário. CTA, badge turbo, rota ativa. |
| `emerald` | `#00A878` | Acento secundário. Farmácia, disponibilidade, verificação. |
| `obsidian` | `#121417` | Tinta e superfície escura. Títulos, chão do ícone, splash. |
| `off-white` | `#F8F9FA` | Tela do produto e tinta sobre obsidiana. |

### A regra que não pode ser quebrada

`tangerine` e `emerald` são **cores de preenchimento, nunca de texto sobre fundo claro.** Sobre `surface` claro elas dão 2,96:1 e 2,90:1 — as duas reprovam o mínimo de 4,5:1.

Para escrever ou desenhar ícone na cor do acento, use o par escuro:

| Em vez de | Use | Contraste sobre `surface` claro |
| --- | --- | --- |
| `tangerine` como texto | `on-tangerine-tint` (`#5E1700`) | 12,46:1 |
| `emerald` como texto | `secondary` (`#006C4C`) | 6,46:1 |

No tema escuro os pares legíveis são `on-tangerine-tint` (`#FFDBD0`) e `secondary` (`#37C18F`, 8,07:1) sobre `surface`; `tangerine` também passa sobre o `surface` escuro (5,92:1). As telas já seguem essa regra — o ícone de aba ativa, o rótulo `DESTAQUE DA CASA` e o `OPEN` da farmácia usam os tokens escuros, não os de marca. O sistema só torna a regra explícita.

Dois outros pares conferidos: `on-surface` sobre `surface` dá 17,5:1, `on-surface-variant` sobre `surface` dá 8,84:1 no claro e 10,8:1 no escuro. `on-tangerine` sobre `tangerine` dá 5,92:1 — por isso o rótulo de botão laranja é obsidiano e não branco (branco daria 3,12:1, válido só a partir de 24px).

### Botão primário: laranja nos dois temas (decidido em 05/12/2026)

O guia herdado tinha `primary` obsidiano (`#121417`) no tema claro e laranja clareado (`#FF8B66`) no escuro, e as telas misturavam os dois (`Finalizar pedido` obsidiano, `Ver sacola` e `Entrar na AVIA` laranja). **Decisão: o botão primário é `tangerine` (`#FF5A1F`) com rótulo obsidiano (`#121417`, 5,92:1), igual nos dois temas.** É a regra "laranja é ação" aplicada a um único acento de ação no fluxo inteiro. `primary` e `on-primary` passaram a esses valores no `tokens.json` e no `tokens.css`; a ação secundária usa contorno (`outline`) sobre `surface`, e o bloco escuro continua sendo `obsidian` quando o fundo precisa ser escuro.

## Tipografia

Duas famílias, três papéis.

- **Plus Jakarta Sans** (700/800) — display, headline, title e **label**. Geométrica, contraforte aberto, boa em caixa alta apertada. Note que rótulo de botão e de chip são Jakarta, não Inter: é o que dá o ar de interface rápida.
- **Inter** (400/500) — body e metadado. Contraforte aberto e numeral tabular mantêm dosagem de farmácia, ETA e preço fáceis de varrer no celular.
- **JetBrains Mono** (500) — `mono-sm` e `mono-lg`, só dado.

Quinze estilos ao todo, na aba Typography. As três coisas a lembrar:

- Pares mobile existem e são obrigatórios: `display-lg` só em web, `display-lg-mobile` no celular. O mesmo para `display-md`.
- `letterSpacing` é negativo em tudo acima de 14px e positivo nos rótulos pequenos. Não zere: é o que faz o título fechar e o rótulo abrir.
- `body-md` (14/20) é o piso do texto corrido. Abaixo disso, só `label-sm` e `mono-sm`, e só para rótulo e dado.

As três fontes são do Google Fonts e não têm arquivo local neste sistema. Carregue os pesos 600/700/800 de Plus Jakarta Sans, 400/500/600 de Inter e 500 de JetBrains Mono.

## Espaçamento e raio

Grade de 4px. `gutter-md` (16px) é o padding de cartão e a margem de tela no mobile — é o valor que aparece mais vezes no produto. `page-margin` (32px) é só web e tablet.

O raio carrega significado: **`radius-full` para tudo que se toca ou se lê como status** (botão, chip, pílula, badge, avatar, campo de busca), `radius-lg` para o que contém conteúdo, `radius-xl` para destaque e moldura. O raio DEFAULT do tema é 12px, igual a `radius-md`.

## Movimento

Três durações, herdadas do guia e deliberadamente curtas:

| Papel | Duração | Curva |
| --- | --- | --- |
| Mudança de estado (hover, pressed, chip selecionado) | 120ms | `ease-out` |
| Entrada de superfície (sheet, modal, cartão) | 240ms | `cubic-bezier(0.2, 0, 0, 1)` |
| Saída de superfície | 160ms | `cubic-bezier(0.3, 0, 1, 1)` |

Saída mais rápida que entrada, sempre. Nada se move por mais de 240ms, e nada se move só para enfeitar — o que anima é estado e posição. (O formato deste sistema não guarda tokens de movimento, por isso eles ficam escritos aqui.)

## Iconografia

**Material Symbols Outlined**, peso variável, tamanho casado com o estilo de texto ao lado (`title-lg` para ícone de 18px em aba e cartão, `title-md` para 15px em linha).

- Estado ativo preenche o ícone (`font-variation-settings: 'FILL' 1`) em vez de trocar a cor sozinho — é assim que a aba de navegação marca a página atual.
- Ícone colorido segue a regra de contraste das cores: `on-tangerine-tint` e `secondary`, não `tangerine` e `emerald`.
- Vocabulário por categoria, fixo no produto: `restaurant` e `ramen_dining` (restaurantes), `local_cafe` (lanchonetes), `local_pharmacy` (farmácias), `local_bar` (bebidas), `bolt` (turbo), `near_me` (em rota), `location_on` (endereço), `receipt_long` (pedidos).
- Ícone nunca é o único portador de significado: sempre acompanhado de rótulo ou de `aria-label`.

## Logos

Sete arquivos vetoriais na aba Assets, grupo **Logos**, com a tabela de qual usar sobre qual fundo. Resumo: `avia-mark-tile.svg` nos cabeçalhos do app, `avia-app-icon.svg` como ícone de app, `avia-wordmark.svg` no splash e no onboarding, variantes `-ink` para fundo claro. Copie os arquivos; o monograma não se redesenha.

## Figma

Arquivo **AVIA — Design System**: <https://www.figma.com/design/R3EotWLGgsCgH40bsrn21X>

| Página | O que tem |
| --- | --- |
| Foundations | Variables (`Color · Light`, `Color · Dark`, `Spacing`, `Radius`), os 15 estilos de texto, logos e o guia de imagens. |
| Componentes | A biblioteca abaixo, com variantes e propriedades. Ícones próprios em `Icon/*` (traço de 2px, 24px), porque Material Symbols não existe no Figma; no código use Material Symbols com o mesmo nome quando houver equivalente. |
| Telas | App do cliente (A–F), entregador (G), loja (H), web: landing (I), painel da loja (J), backoffice (K) e tema escuro. Protótipos em Present: 6 fluxos do app e 3 da web. |

As Variables foram conferidas contra o `tokens.json` em 05/12/2026: diferença zero. Se um token mudar, mude nos dois lugares.

## Componentes (o nome no Figma é o nome no código)

Use o mesmo nome em PascalCase para o componente e os mesmos nomes de propriedade e de valor (`type="primary"`, `size="lg"`). Os rótulos de propriedade do Figma estão em português quando descrevem estado de negócio (`Status=Aberto`); no código, traduza o valor para inglês em minúsculas (`status="open"`) e mantenha o nome do componente.

| Grupo | Componentes |
| --- | --- |
| Ação | `Button` (Primary, Secondary, Ghost, Destructive · sm, md, lg), `IconButton` (Filled, Tonal, Standard), `Chip` |
| Status e identidade | `Badge` (Aberto, Fechado, Turbo, Verificado, +18, Esgotado, Novo), `Avatar`, `Divider` |
| Formulário | `Input` (Text, Phone, Search, Select, Textarea × Default, Focus, Error, Disabled), `OTP`, `OptionGroup` (Radio, Checkbox) |
| Feedback | `Toast`, `Modal`, `BottomSheet`, `EmptyState`, `Skeleton/StoreCard` |
| Cliente | `StoreCard`, `ProductRow`, `CartLine`, `PriceSummary`, `OrderStepper`, `DeliveryCode`, `LiveRouteCard`, `ChatBubble`, `BottomNav` (Cliente, Entregador, Loja) |
| Entregador | `OfferCard`, `Countdown`, `StatementRow` |
| Web | `Sidebar`, `NavItem`, `Topbar`, `FilterBar`, `MetricCard`, `DataTable`, `OrderCard` (Default, Novo, Atrasado), `KanbanColumn`, `FormSection`, `MapArea` |

## Tema escuro

Aplicado no Figma às telas principais (início, loja, sacola, acompanhamento, oferta do entregador e fila da loja), trocando cada Variable de `Color · Light` pela de mesmo nome em `Color · Dark`. Todos os textos dessas telas passam em 4,5:1 contra o fundo real; nada precisou mudar nos tokens. No código, o tema escuro é só a troca do conjunto de valores: nenhum componente tem cor própria.

## Imagens

Guia completo na página Foundations. Os limites são os do upload do back-end (`StorageService`): JPEG, PNG ou WebP, até 10 MB (PDF só para documentos de cadastro).

| Imagem | Proporção | Tamanho mínimo |
| --- | --- | --- |
| Logo da loja | 1:1 | 512 × 512 px |
| Banner da loja | 16:9 no app, 3:1 na web | 1600 px de largura |
| Foto de produto | 1:1 na lista, 4:3 no detalhe | 1080 × 1080 px |

Texto sobre foto leva o véu obsidiano: gradiente de `obsidian` 0% (até 35% da altura) a 85% na base, texto `on-obsidian` embaixo à esquerda. Sem foto, use o placeholder: fundo `surface-container-high` com o ícone em `outline` (loja para logo e banner, câmera para produto).

## O que ainda não existe

- **Nenhum componente com código.** Os componentes estão desenhados no Figma (lista acima) e prontos para serem implementados com os mesmos nomes.
- **Sem fontes locais.** As três famílias vêm do Google Fonts; se o app precisar funcionar offline, os arquivos `.woff2` entram em `fonts/`.
- **Fotos próprias.** O guia diz como devem ser; as telas usam placeholders.
