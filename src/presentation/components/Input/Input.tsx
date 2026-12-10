import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme, useThemedStyles } from '../../theme';
import { AppText } from '../AppText/AppText';
import { makeStyles } from './Input.styles';

export type InputProps = TextInputProps & {
  label: string;
  error?: string | null;
};

export function Input({ label, error, style, ...props }: InputProps) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="labelLg" color="onSurfaceVariant">
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.colors.outline}
        style={[styles.input, error ? styles.inputError : null, style]}
        {...props}
      />
      {error ? (
        <AppText variant="bodyMd" color="error" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
