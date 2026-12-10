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
) {
  const store = makeStore(deps);
  const result = await render(
    <Provider store={store}>
      <ThemeProvider>{ui}</ThemeProvider>
    </Provider>,
  );
  return { ...result, store, deps };
}
