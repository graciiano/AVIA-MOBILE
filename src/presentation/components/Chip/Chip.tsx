import { Pressable } from 'react-native';

import { useThemedStyles } from '../../theme';
import { AppText } from '../AppText/AppText';
import { makeStyles } from './Chip.styles';

/** Filtro ou opção em pílula (Design System "Chip"); marcado fica laranja com ✓. */
export function Chip({
  label,
  selected,
  onPress,
  role = 'checkbox',
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'checkbox' | 'radio';
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.chip, selected && styles.selected]}
    >
      <AppText variant="labelMd" color={selected ? 'onPrimary' : 'onSurface'}>
        {selected ? '✓ ' : ''}
        {label}
      </AppText>
    </Pressable>
  );
}
