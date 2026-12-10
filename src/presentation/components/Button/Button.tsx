import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';

import { useThemedStyles } from '../../theme';
import { AppText } from '../AppText/AppText';
import { makeStyles, type ButtonVariant } from './Button.styles';

export type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  variant?: ButtonVariant;
  loading?: boolean;
};

export function Button({
  title,
  variant = 'primary',
  loading = false,
  disabled,
  style,
  ...props
}: ButtonProps) {
  const { styles, variants } = useThemedStyles(makeStyles);
  const colors = variants[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      disabled={inactive}
      style={(state) => [
        styles.base,
        { backgroundColor: colors.background, borderColor: colors.border },
        state.pressed && styles.pressed,
        inactive && styles.disabled,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...props}
    >
      {loading && <ActivityIndicator color={colors.label} />}
      <AppText variant="labelLg" style={{ color: colors.label }}>
        {title}
      </AppText>
    </Pressable>
  );
}
