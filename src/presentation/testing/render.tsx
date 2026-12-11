import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';

import { makeStore } from '@/application/store';
import { fakeDependencies } from '@/application/testing/fakes';

import { ThemeProvider } from '../theme';

/** Renderiza com store (dependências falsas) e tema. */
export async function renderWithProviders(
  ui: ReactElement,
  deps: ReturnType<typeof fakeDependencies> = fakeDependencies(),
  /** Prepara o store antes de montar a tela (sessão, sacola, pedido). */
  prepare?: (store: ReturnType<typeof makeStore>) => Promise<unknown>,
) {
  const store = makeStore(deps);
  if (prepare) await prepare(store);
  const result = await render(
    <Provider store={store}>
      <ThemeProvider>{ui}</ThemeProvider>
    </Provider>,
  );
  return { ...result, store, deps };
}
