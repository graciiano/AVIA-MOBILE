# AVIA — Regras de Negócio

> Documento vivo. Versão 0.4 — dezembro/2026 (0.3: conta verificada por e-mail, telefone só como contato; 0.4: consulta de cidades atendidas por UF).
> Regras marcadas com **[SUGESTÃO]** foram adicionadas além do escopo inicial e devem ser validadas.
> Valores marcados com **[A DEFINIR]** são placeholders.

---

## 1. Visão geral

O **AVIA** é uma plataforma de delivery voltada para **cidades pequenas e médias** onde os grandes players (iFood, Rappi etc.) não operam ou operam mal. O objetivo é ser simples, barato para o estabelecimento e próximo da realidade local (pagamento em dinheiro, entregador conhecido do bairro, atendimento via WhatsApp).

A plataforma é composta por:

| Canal | Público | Descrição |
|---|---|---|
| **App AVIA** (mobile) | Cliente, Entregador, Atendente, Estabelecimento, Interno | Um único app; a interface muda conforme o perfil logado |
| **Site institucional** (landing page) | Público geral / estabelecimentos interessados | Apresentação, planos, cadastro de interesse, cidades atendidas |
| **Painel Web do Estabelecimento** | Estabelecimento e Atendente | Gestão de cardápio, pedidos em tempo real, relatórios, financeiro |
| **Painel Web Interno (Backoffice)** | Equipe AVIA | Aprovação de cadastros, cidades, planos, suporte, financeiro |

---

## 2. Perfis de usuário

Todos os perfis usam a **mesma conta/autenticação**. Uma pessoa pode ter **mais de um perfil** (ex.: um entregador que também é cliente). Ao logar com múltiplos perfis, o app pergunta qual "modo" usar e permite alternar.

### 2.0 Formas de login

| Forma | Onde | Observação |
|---|---|---|
| **Login com Google** | App, painel web e landing page | Nome, e-mail (já verificado pelo Google) e foto vêm da conta Google |
| **E-mail + código** | App e painel web | Código de 6 dígitos enviado por e-mail, válido por 10 min. Sem senha |
| **E-mail + senha** | Painel web | Alternativa para quem não usa Google |

Regras:
- **A conta é verificada pelo e-mail**: pelo Google ou pelo código enviado por e-mail. E-mail verificado é obrigatório para fazer pedidos, aceitar entregas ou operar uma loja.
- **Telefone de contato é obrigatório** no cadastro (o entregador e a loja precisam falar com o cliente), mas **não é verificado por SMS** no lançamento — só tem o formato validado (DDD + número). Quem entrou com Google informa o telefone no primeiro acesso, antes do primeiro pedido.
- **[SUGESTÃO]** Verificação do telefone por SMS/WhatsApp fica para depois, só onde houver risco: cadastro de entregador/loja ou se aparecer abuso de cupons.
- Proteção contra abuso do código por e-mail: 1 envio a cada 60 s e 5 por hora por e-mail, 20 por hora por IP; 5 códigos errados bloqueiam o e-mail por 15 min. A resposta ao pedir o código é a mesma exista ou não conta com o e-mail (não revela quem é cliente).
- **Vinculação de contas**: se o e-mail da conta Google (verificado pelo Google) já pertencer a uma conta AVIA, o login com Google é vinculado a essa conta em vez de criar outra. O usuário pode vincular ou desvincular o Google nas configurações, desde que mantenha ao menos uma outra forma de acesso.
- A AVIA **nunca recebe nem guarda a senha do Google**; só recebe a confirmação de identidade do Google.
- Se a conta Google for desativada ou o acesso for revogado, o usuário continua entrando pelo código enviado ao mesmo e-mail.
- **Perfis internos** só podem usar login com Google com contas do domínio corporativo da AVIA (Google Workspace) **[A DEFINIR domínio]**, sempre com verificação em duas etapas; contas Google pessoais não dão acesso ao backoffice.

### 2.1 Cliente
- Pessoa que faz pedidos.
- Cadastro aberto (auto-cadastro) **com Google** ou com e-mail (verificado por código), nome, telefone de contato e aceite dos Termos de Uso.
- CPF **opcional**, exigido apenas para emissão de nota fiscal ou pagamento que o exija.
- Pode cadastrar vários endereços; um deles é o padrão.

### 2.2 Estabelecimento (Dono / Gestor)
- Responsável legal pela loja na plataforma (CNPJ ou CPF para MEI/autônomo).
- Cadastro passa por **aprovação do time Interno** antes de ficar visível aos clientes.
- Gerencia: dados da loja, cardápio, horários, área e taxa de entrega, atendentes, entregadores próprios, plano e financeiro.
- Um usuário pode ser dono de **mais de um estabelecimento** (ex.: rede com 2 lojas).

### 2.3 Atendente
- Funcionário vinculado a **um ou mais estabelecimentos**, convidado pelo dono (convite por telefone/e-mail).
- Pode: aceitar/recusar pedidos, alterar status de preparo, pausar a loja, marcar itens como indisponíveis, falar com o cliente via chat do pedido, registrar pedidos de balcão/telefone.
- **Não pode**: alterar preços, dados bancários, plano, ver relatórios financeiros consolidados nem gerenciar outros atendentes — salvo se o dono conceder a permissão específica **[SUGESTÃO: permissões granulares]**.

### 2.4 Entregador
- Pessoa que realiza entregas. Dois tipos:
  - **Entregador próprio da loja**: vinculado a um estabelecimento, recebe só pedidos daquela loja. O pagamento dele é acertado diretamente com a loja.
  - **Entregador parceiro AVIA (autônomo)**: aprovado pelo time Interno, recebe ofertas de entregas de qualquer loja da cidade que use a logística AVIA.
- Cadastro exige: nome, telefone, CPF, foto de selfie, CNH (se motorizado), tipo de veículo (bicicleta, moto, carro), chave Pix para repasse.
- Só recebe ofertas quando está **online** e com localização ativa.

### 2.5 Interno (equipe AVIA)
Subperfis com permissões distintas:

| Subperfil | Pode |
|---|---|
| **Admin** | Tudo, incluindo gerenciar outros internos |
| **Operações / Cidade** | Aprovar lojas e entregadores da(s) sua(s) cidade(s), gerenciar áreas, acompanhar pedidos em tempo real |
| **Suporte** | Ver pedidos, falar com cliente/loja/entregador, abrir e resolver disputas, emitir reembolso até limite **[A DEFINIR]** |
| **Financeiro** | Repasses, faturas de planos, conciliação, estornos |
| **Comercial** | Gerenciar leads da landing page, planos, cupons de campanha |

---

## 3. Cidades e cobertura

- A plataforma opera por **cidade**. Cada estabelecimento, entregador parceiro e pedido pertence a uma cidade.
- Uma cidade pode estar: `EM_IMPLANTACAO` (só cadastro de lojas), `ATIVA` (aberta a clientes) ou `SUSPENSA`.
- O cliente só vê lojas da cidade do endereço selecionado.
- **Cidades atendidas por UF** (v0.4): no app, qualquer pessoa pode consultar onde a AVIA já opera. Escolhe a UF e vê as cidades `ATIVA` dela, em ordem alfabética, com busca por nome. Só aparecem as UFs com pelo menos uma cidade ativa; cidades `EM_IMPLANTACAO` e `SUSPENSA` não aparecem. Tocar numa cidade abre o cadastro de endereço digitado com ela já escolhida. Há atalho no cadastro de endereço e na tela de cidade não atendida.
- **[SUGESTÃO]** Na landing page, usuários de cidades não atendidas podem deixar e-mail/telefone ("Quero o AVIA na minha cidade") — vira dado para decidir expansão.

---

## 4. Estabelecimento

### 4.1 Cadastro e aprovação
1. Loja se cadastra (app, painel web ou landing page).
2. Envia documentos: CNPJ/CPF, comprovante de endereço, alvará (opcional conforme cidade), dados bancários/Pix.
3. Escolhe um plano (seção 9).
4. Status: `PENDENTE` → `EM_ANALISE` → `APROVADO` | `REPROVADO` (com motivo).
5. Após aprovada, a loja é cadastrada como **recebedor (subconta) na API de pagamentos**, que faz a própria verificação de identidade e dados bancários. A loja só pode receber pagamentos online depois que essa conta estiver ativa; até lá, aceita apenas pagamento na entrega.
6. Após aprovado, a loja só fica visível quando tiver: ao menos 1 categoria com 1 produto ativo, horário de funcionamento configurado e área de entrega definida.

### 4.2 Categorias de loja
Restaurante, lanchonete, pizzaria, açaí/sorveteria, padaria, mercado/mercearia, farmácia, bebidas/adega, pet shop, outros. Uma loja pode ter várias.

### 4.3 Funcionamento
- Horário por dia da semana, com múltiplos turnos (ex.: 11h–14h e 18h–23h).
- Exceções: feriados e fechamentos pontuais.
- **Pausa manual**: loja ou atendente pode pausar o recebimento de pedidos a qualquer momento (com motivo opcional e tempo previsto).
- **Fechamento automático**: se a loja deixar **3 pedidos seguidos expirarem sem aceite**, é pausada automaticamente e o dono é notificado **[SUGESTÃO]**.

### 4.4 Cardápio
- Estrutura: **Categoria → Produto → Grupo de complementos → Complemento**.
  - Ex.: Pizzas → Pizza Grande → "Escolha até 2 sabores" (mín. 1, máx. 2) → Calabresa, Frango…
- Produto tem: nome, descrição, foto, preço, preço promocional (opcional), disponibilidade (ativo/esgotado), tempo de preparo opcional, tags (vegano, sem glúten, +18).
- Produtos **+18** (bebidas alcoólicas, tabaco): exigem confirmação de maioridade do cliente no checkout e **conferência de documento na entrega**.
- Regra de preço de pizza meio-a-meio configurável: **maior valor** ou **média** dos sabores.
- Alterações de preço não afetam pedidos já realizados (o pedido guarda snapshot do preço).

### 4.5 Entrega
- A loja escolhe o modelo:
  - **Entrega própria**: usa seus entregadores; AVIA só intermedia.
  - **Logística AVIA**: entregadores parceiros. Disponível apenas em cidades com frota ativa.
  - **Híbrido**: tenta entregador próprio; se ninguém aceitar em X minutos, oferece à frota AVIA.
- **Retirada no local** pode ser habilitada (sem taxa de entrega).
- **Área de entrega**: raio em km a partir da loja **ou** lista de bairros. Taxa pode ser fixa, por faixa de distância ou por bairro.
- **Pedido mínimo** configurável pela loja.
- **Frete grátis** acima de valor X (opcional).

---

## 5. Cliente

- Navega por lojas da cidade; filtros por categoria, aberto agora, taxa de entrega, avaliação, tempo estimado.
- Carrinho é **de uma única loja por vez**. Adicionar item de outra loja pede confirmação para limpar o carrinho.
- Pode favoritar lojas.
- Pode **repetir pedido** anterior (itens indisponíveis são sinalizados).
- **[SUGESTÃO]** Agendar pedido para mais tarde no mesmo dia (se a loja permitir).

### 5.1 Navegação no app (v1.5)

Regra geral: o cliente **nunca fica preso** numa tela; de qualquer lugar ele chega ao Início com um toque.

- O app **abre sempre no Início**, mesmo que tenha sido fechado na sacola, no pagamento ou em outra tela.
- A **barra de abas** (Início, Busca, Pedidos, Perfil) fica visível em toda a navegação de compra. Loja e produto abrem **dentro da aba** em que a pessoa estava, e tocar de novo na aba volta ao começo dela.
- Loja aberta direto (link, notificação, "adicionar mais itens") tem sempre o Início (ou a Busca) por baixo: o voltar nunca leva a lugar nenhum.
- **Sacola e pagamento** abrem numa folha sobre a tela atual, com **✕ Fechar** sempre visível; fechar devolve a pessoa exatamente onde ela estava.
- Depois de **fazer o pedido**, a folha fecha e o app vai para a aba **Pedidos** (com o Pix ou o acompanhamento por cima, conforme a forma de pagamento).
- O topo do Início mostra o **estado (UF) da sessão** ao lado do "Entregar em"; tocar nele abre a escolha de cidade.
- Carregamentos sempre terminam em conteúdo, esqueleto ou erro com **"Tentar de novo"**: a primeira abertura do Início carrega sozinha, e o indicador do "puxar para atualizar" some quando a atualização termina.

---

## 6. Pedido

### 6.1 Ciclo de vida (máquina de estados)

```
CRIADO ──(pagamento online aprovado ou pagamento na entrega)──► AGUARDANDO_ACEITE
AGUARDANDO_ACEITE ──aceite──► EM_PREPARO
AGUARDANDO_ACEITE ──recusa / expira──► CANCELADO
EM_PREPARO ──► PRONTO
PRONTO ──(retirada)──► AGUARDANDO_RETIRADA ──► ENTREGUE
PRONTO ──(delivery)──► AGUARDANDO_ENTREGADOR ──aceite do entregador──► ENTREGADOR_A_CAMINHO_LOJA
ENTREGADOR_A_CAMINHO_LOJA ──► SAIU_PARA_ENTREGA ──código confirmado──► ENTREGUE
Qualquer estado antes de SAIU_PARA_ENTREGA ──► CANCELADO (conforme regras 6.4)
SAIU_PARA_ENTREGA ──► PROBLEMA_NA_ENTREGA (cliente ausente, endereço errado…) ──► ENTREGUE | DEVOLVIDO
```

- Toda mudança de status gera **registro de histórico** (quem, quando, de qual para qual status).
- Todas as partes recebem **notificação push** em mudanças relevantes.

### 6.2 Prazos
| Etapa | Prazo padrão | Ação ao estourar |
|---|---|---|
| Aceite da loja | 5 min **[A DEFINIR]** | Pedido cancelado automaticamente, reembolso integral |
| Aceite do entregador (por oferta) | 45 s | Oferta passa ao próximo entregador |
| Busca de entregador total | 15 min | Loja e suporte notificados; loja pode entregar por conta própria ou cancelar |
| Pagamento Pix | 15 min | Pedido expira (`CANCELADO`, motivo "pagamento não realizado") |

### 6.3 Tempo estimado
`tempo estimado = tempo de preparo médio da loja + tempo de deslocamento estimado`. Exibido como faixa (ex.: 35–50 min).

### 6.4 Cancelamento
| Quem cancela | Quando | Resultado |
|---|---|---|
| Cliente | Antes do aceite da loja | Livre, reembolso integral |
| Cliente | Após aceite | Só via solicitação; a loja decide. Se aceita, reembolso integral; se o pedido já estiver pronto, a loja pode negar |
| Loja | A qualquer momento antes de sair para entrega | Motivo obrigatório; reembolso integral ao cliente; conta na **taxa de cancelamento da loja** |
| Suporte AVIA | A qualquer momento | Motivo obrigatório; define quem arca com o custo |

- Loja com taxa de cancelamento acima de **X% em 30 dias [A DEFINIR]** recebe alerta e pode ser rebaixada na ordenação/suspensa.

### 6.5 Confirmação de entrega
- Cada pedido delivery gera um **código de 4 dígitos** mostrado ao cliente. O entregador digita o código para finalizar.
- Fallback (cliente sem celular à mão): foto da entrega + geolocalização, sujeito a revisão.

### 6.6 Pedidos de balcão / telefone **[SUGESTÃO]**
Atendente pode lançar pedidos feitos por telefone/WhatsApp no painel, para usar a logística AVIA e centralizar o controle. Esses pedidos não pagam comissão de marketplace, apenas taxa de logística (se usada).

---

## 7. Pagamentos

### 7.0 API de pagamentos

Todo pagamento online é processado por uma **API de pagamentos de terceiros** (provedor **[A DEFINIR]**, ex.: Mercado Pago, Asaas, Pagar.me, Stripe). A AVIA não processa cartões diretamente.

Regras:
- **A AVIA nunca armazena dados de cartão.** O cartão é digitado no componente seguro do provedor, que devolve um token; só o token (e os 4 últimos dígitos e bandeira, para exibição) é guardado.
- **Pix** é gerado pela API (QR Code e copia-e-cola com validade de 15 min).
- **Split automático**: no momento do pagamento, a API já divide o valor entre a loja (subconta), a AVIA (comissão e taxas) e o entregador parceiro (taxa de entrega e gorjeta), conforme seção 8.
- **Confirmação só pela API**: um pedido só é considerado pago quando a API confirma (por webhook ou consulta). Uma confirmação enviada pelo app nunca é aceita.
- Webhooks são validados pela assinatura do provedor e processados **uma única vez** (o mesmo evento recebido de novo é ignorado).
- **Estornos e reembolsos** são feitos pela API, sempre ligados ao pagamento original.
- **Cobrança dos planos** (mensalidade e faturas de débito das lojas) também é feita pela API, por Pix, boleto ou cartão recorrente.
- Cartões salvos: o cliente pode salvar cartões para compras futuras (token guardado no provedor) e removê-los quando quiser.
- Requisitos para escolher o provedor: Pix, cartão de crédito e débito, split com subcontas (marketplace), repasse automático por Pix, webhooks, estorno parcial, assinatura recorrente e boas taxas para valores baixos.

### 7.1 Formas
| Forma | Momento | Observação |
|---|---|---|
| **Pix** (online) | No checkout | QR Code / copia-e-cola gerado pela API de pagamentos; confirmação automática por webhook |
| **Cartão de crédito/débito** (online) | No checkout | Via API de pagamentos; cartão tokenizado, nunca armazenado pela AVIA |
| **Dinheiro na entrega** | Na entrega | Cliente informa se precisa de troco e para quanto |
| **Cartão na entrega (maquininha)** | Na entrega | Só se a loja/entregador tiver maquininha |
| **Pix na entrega** | Na entrega | Pix direto para a loja (chave exibida) |

- Cada loja escolhe quais formas aceita.
- Pagamentos online (Pix e cartão no app) passam sempre pela API de pagamentos (seção 7.0).

### 7.2 Valores do pedido
```
subtotal (itens + complementos)
− desconto (cupom)
+ taxa de entrega
+ taxa de serviço (opcional, [A DEFINIR])
= total pago pelo cliente
```

### 7.3 Reembolso
- Pagamento online: estorno pela API de pagamentos (Pix devolvido, cartão estornado).
- Pagamento na entrega cancelado antes da entrega: nada a reembolsar.
- **[SUGESTÃO]** Crédito em carteira AVIA como opção mais rápida que estorno.

---

## 8. Financeiro e repasses

- **Comissão AVIA**: percentual sobre o subtotal dos pedidos online feitos pelo app (varia por plano).
- **Pedidos pagos na entrega** (dinheiro/maquininha): a loja recebe o valor cheio; a comissão AVIA é lançada como **débito** e cobrada no fechamento.
- **Repasse à loja**: a parte da loja nos pedidos online cai na subconta dela na API de pagamentos já com a comissão descontada (split), e é transferida para a conta bancária no prazo do provedor ou no ciclo configurado **[A DEFINIR]**.
- **Acerto semanal**: débitos que o split não cobre (comissão de pedidos pagos na entrega, taxas de logística) são descontados dos próximos repasses ou, se não houver saldo, cobrados por **fatura** (boleto/Pix gerado pela API) com vencimento em 5 dias. Atraso > 10 dias → loja suspensa.
- **Entregador parceiro**: recebe 100% da taxa de entrega (menos taxa de plataforma [A DEFINIR]) + gorjeta integral; também é cadastrado como recebedor na API de pagamentos, com repasse diário ou sob demanda via Pix (mínimo R$ [A DEFINIR]).
- **Prestação de contas do dinheiro em espécie**: quando o entregador parceiro recebe em dinheiro, o valor fica como "saldo a acertar" com a loja; o sistema mostra o acerto de cada dia.
- Toda movimentação vira lançamento em **extrato** (loja e entregador), imutável; correções são feitas com lançamentos de estorno.

---

## 9. Planos (estabelecimentos)

Exibidos na landing page. Valores sugeridos — **[A DEFINIR]**:

| Plano | Mensalidade | Comissão por pedido | Inclui |
|---|---|---|---|
| **Começo** | R$ 0 | 12% | Cardápio, pedidos pelo app, entrega própria, 1 atendente |
| **Bairro** | R$ 79/mês | 8% | Tudo do Começo + cupons, relatórios, até 5 atendentes, destaque em categoria |
| **Cidade** | R$ 149/mês | 5% | Tudo do Bairro + atendentes ilimitados, multi-loja, prioridade no suporte, campanhas patrocinadas |
| **Logística AVIA** (add-on) | — | + taxa por entrega | Frota de entregadores parceiros |

- **Período de teste**: 30 dias no plano Bairro para novas lojas **[SUGESTÃO]**.
- Troca de plano vale a partir do próximo ciclo de cobrança.
- Plano não pago em até 10 dias → rebaixa para "Começo".

---

## 10. Entregador — despacho

- Ao pedido ficar `PRONTO` (ou ao ser aceito, se a loja configurar "chamar entregador no aceite"), o sistema oferta a entrega.
- **Ordem de oferta** (logística AVIA): entregadores online, mais próximos da loja, com menor número de entregas em andamento; desempate por nota.
- Oferta mostra: loja, bairro de destino, distância total, valor a receber e forma de pagamento (para saber se precisa de troco).
- Um entregador pode levar **até 2 pedidos simultâneos** se forem da mesma loja e destinos próximos **[SUGESTÃO]**.
- Recusas excessivas (> X% no dia) reduzem prioridade temporariamente.
- Localização do entregador é enviada a cada ~10 s enquanto em entrega e exibida ao cliente no mapa.

---

## 11. Avaliações

- Após `ENTREGUE`, o cliente pode avaliar em até **7 dias**: loja (1–5 estrelas + comentário) e entregador (1–5 estrelas).
- A loja pode **responder** publicamente uma avaliação, uma vez.
- Avaliações com conteúdo ofensivo podem ser ocultadas pelo Suporte.
- Nota exibida = média dos últimos 90 dias (mín. 10 avaliações para exibir; antes disso aparece "Novo").
- **[SUGESTÃO]** Loja e entregador também avaliam o cliente (visível só internamente) para sinalizar fraudes/trotes.

---

## 12. Cupons e promoções

- Tipos: percentual, valor fixo, frete grátis.
- Origem: **loja** (custo da loja) ou **AVIA** (custo da AVIA, campanhas).
- Regras configuráveis: validade, valor mínimo do pedido, limite de usos total e por cliente, apenas primeiro pedido, lojas/categorias específicas.
- **Um cupom por pedido.**

---

## 13. Comunicação e notificações

- **Push** (app) para mudanças de status, ofertas de entrega, novos pedidos.
- **Alerta sonoro contínuo** no painel/app da loja enquanto houver pedido aguardando aceite.
- **Chat por pedido** entre cliente ↔ loja e cliente ↔ entregador, ativo enquanto o pedido estiver em andamento + 2 h. Telefones reais não são expostos **[SUGESTÃO]**.
- **[SUGESTÃO]** Integração com WhatsApp para notificar clientes sem o app aberto (ex.: "seu pedido saiu para entrega").

---

## 14. Suporte e disputas

- Cliente pode abrir **ocorrência** em até 48 h após a entrega: item faltando, item errado, pedido não entregue, problema de qualidade.
- Suporte analisa e decide: reembolso total/parcial, crédito em carteira, ou improcedente.
- Responsável pelo custo definido na decisão (loja, entregador ou AVIA).
- Toda ocorrência tem histórico e SLA de primeira resposta **[A DEFINIR]**.

---

## 15. Segurança, privacidade e LGPD

- Autenticação por **login com Google**, e-mail + código e e-mail + senha (painéis web), conforme seção 2.0. **2FA obrigatório para perfis Interno**.
- Dados de pagamento ficam com a API de pagamentos (seção 7.0); a AVIA guarda só tokens e identificadores.
- Senhas armazenadas com hash forte (BCrypt/Argon2).
- Dados pessoais minimizados: loja e entregador só veem nome, endereço de entrega e telefone mascarado do cliente, e apenas enquanto o pedido estiver ativo.
- Cliente pode **exportar e excluir** seus dados (exclusão = anonimização; pedidos permanecem para fins fiscais).
- Documentos (CNH, selfies, contratos) armazenados em bucket privado com URLs assinadas e expiração curta.
- Toda ação de perfis Interno e mudanças sensíveis (dados bancários, preços, status de loja) ficam em **log de auditoria**.
- Termos de Uso e Política de Privacidade aceitos e versionados (guarda-se qual versão cada usuário aceitou).

---

## 16. Antifraude (básico) **[SUGESTÃO]**

- Limite de pedidos com pagamento na entrega para contas novas (ex.: 2 pedidos em aberto).
- Bloqueio de cliente com N pedidos "cliente ausente" em 30 dias para pagamento na entrega.
- Um cupom de "primeiro pedido" por telefone/CPF/dispositivo.

---

## 17. Relatórios

| Quem | Relatórios |
|---|---|
| Estabelecimento | Vendas por período, ticket médio, produtos mais vendidos, horários de pico, cancelamentos, avaliações, extrato financeiro |
| Entregador | Entregas por período, ganhos, gorjetas, extrato |
| Interno | GMV por cidade, pedidos, lojas ativas, entregadores ativos, receita AVIA, churn de lojas, NPS |

---

## 18. Glossário

| Termo | Significado |
|---|---|
| **GMV** | Valor bruto total transacionado em pedidos |
| **Repasse** | Transferência do saldo devido à loja/entregador |
| **Split** | Divisão automática do pagamento online entre as partes |
| **Oferta** | Proposta de corrida enviada a um entregador |
| **Snapshot** | Cópia dos dados (preço, nome do produto) no momento do pedido |
