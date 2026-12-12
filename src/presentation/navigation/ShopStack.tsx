import { Stack } from 'expo-router';

import { useTheme } from '@/presentation/theme';

import { headerOptions } from './headerOptions';

/**
 * Primeira tela de cada aba. Sem isto, abrir uma loja direto (notificação, link, "adicionar mais
 * itens" da sacola) criava a pilha só com a loja, e voltar não tinha para onde ir. Só por grupo:
 * um `initialRouteName` geral esconde do roteador qual grupo é o Início (veja routes.ts).
 */
export const unstable_settings = {
  inicio: { initialRouteName: 'index' },
  pesquisa: { initialRouteName: 'busca' },
};

/**
 * Pilha das abas Início e Busca (navegação v1.5): loja e produto abrem dentro da aba, então a
 * barra de abas continua visível e tocar na aba de novo volta ao começo. A mesma pasta serve as
 * duas abas (`(inicio,pesquisa)`); `segment` diz qual delas está montando a pilha.
 */
export function ShopStack({ segment = '(inicio)' }: { segment?: string }) {
  const theme = useTheme();
  const first = segment === '(pesquisa)' ? 'busca' : 'index';
  return (
    <Stack screenOptions={{ ...headerOptions(theme), headerShown: false }}>
      <Stack.Screen name={first} />
      <Stack.Screen name="lojas/[id]/index" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="lojas/[id]/produto/[productId]" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
