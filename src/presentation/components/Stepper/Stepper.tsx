import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { useTheme, useThemedStyles } from '../../theme';
import { AppText } from '../AppText/AppText';
import { makeStyles } from './Stepper.styles';

/** Contador − n + (quantidade e complementos com máximo maior que 1). */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 50,
  label,
  small = false,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Nome do que se conta, para o leitor de tela ("Diminuir Bacon extra"). */
  label: string;
  small?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const size = small ? 18 : 22;
  return (
    <View style={[styles.stepper, small && styles.small]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Diminuir ${label}`}
        accessibilityState={{ disabled: value <= min }}
        disabled={value <= min}
        hitSlop={6}
        onPress={() => onChange(value - 1)}
      >
        <Ionicons
          name="remove"
          size={size}
          color={value <= min ? theme.colors.outline : theme.colors.onSurface}
        />
      </Pressable>
      <AppText variant="labelLg">{value}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Aumentar ${label}`}
        accessibilityState={{ disabled: value >= max }}
        disabled={value >= max}
        hitSlop={6}
        onPress={() => onChange(value + 1)}
      >
        <Ionicons
          name="add"
          size={size}
          color={value >= max ? theme.colors.outline : theme.colors.onSurface}
        />
      </Pressable>
    </View>
  );
}
