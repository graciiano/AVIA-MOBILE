# ADR 0001 — Estado do app com Redux Toolkit

**Status:** aceito · **Data:** 2026-12-10 · **Card:** [MOB] Infra 4/8

## Contexto

O app precisa de estado global para a sessão (usuário, modo ativo) e, adiante, carrinho, pedido em andamento e entregas. O AVIA-FRONTEND já usa Redux Toolkit, com casos de uso como thunks que recebem as dependências (portas do domínio) pelo `extraArgument`.

## Decisão

Usar **Redux Toolkit + react-redux** no mobile, com o mesmo desenho do web:

- slices e thunks em `src/application`;
- as portas (`TokenStore`, `PreferenceStore`, `SessionRepository`…) entram pelo `extraArgument` do thunk, montadas em `src/infra/container.ts`;
- as telas usam `useAppSelector` e `useAppDispatch`, e nunca importam a infra.

## Consequências

- O domínio e os casos de uso ficam parecidos nos dois clientes, o que facilita revisão e reaproveitamento.
- Os testes trocam a infra por fakes em memória (`src/application/testing/fakes.ts`), sem mockar módulos.
- Cache de dados do servidor (listas, cardápios) pode usar RTK Query depois, sem trocar de biblioteca.
- Custo: mais código de estrutura que um `useState`/Context para casos simples. Estado local de tela continua em `useState`.
