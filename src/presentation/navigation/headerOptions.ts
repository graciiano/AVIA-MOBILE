import type { useTheme } from '@/presentation/theme';

type Theme = ReturnType<typeof useTheme>;

/**
 * Cabeçalho nativo nas cores do tema, igual em todas as pilhas. Sem cor, o iOS 26 deixa o
 * cabeçalho de vidro, o título sai na cor do sistema (preto no tema escuro) e o conteúdo passa
 * por baixo. Voltar mostra só a seta: o nome da tela anterior podia sair como a rota.
 */
export const headerOptions = (theme: Theme) => ({
  contentStyle: { backgroundColor: theme.colors.surface },
  headerStyle: { backgroundColor: theme.colors.surface },
  headerTintColor: theme.colors.onSurface,
  headerTitleStyle: { color: theme.colors.onSurface },
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal' as const,
});
