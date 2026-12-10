import { Text, type TextProps } from 'react-native';

import { useTheme, type ColorToken, type TypographyToken } from '../../theme';

export type AppTextProps = TextProps & {
  variant?: TypographyToken;
  color?: ColorToken;
};

/** Texto com a tipografia e a cor dos tokens. */
export function AppText({
  variant = 'bodyMd',
  color = 'onSurface',
  style,
  ...props
}: AppTextProps) {
  const theme = useTheme();
  return (
    <Text style={[theme.typography[variant], { color: theme.colors[color] }, style]} {...props} />
  );
}
