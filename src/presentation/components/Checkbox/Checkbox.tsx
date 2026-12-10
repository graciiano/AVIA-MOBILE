import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useThemedStyles } from '../../theme';
import { AppText } from '../AppText/AppText';
import { makeStyles } from './Checkbox.styles';

export type CheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Nome acessível. */
  label: string;
  /** Conteúdo visível no lugar do `label` (por exemplo, com link). */
  children?: ReactNode;
};

export function Checkbox({ checked, onChange, label, children }: CheckboxProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.row}
    >
      <View style={[styles.box, checked && styles.checked]}>
        {checked ? (
          <AppText variant="labelLg" color="onPrimary">
            ✓
          </AppText>
        ) : null}
      </View>
      <View style={styles.label}>{children ?? <AppText>{label}</AppText>}</View>
    </Pressable>
  );
}
