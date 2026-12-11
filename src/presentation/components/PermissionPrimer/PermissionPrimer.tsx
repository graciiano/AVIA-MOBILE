import { View } from 'react-native';

import { useThemedStyles } from '../../theme';
import { AppText } from '../AppText/AppText';
import { Button } from '../Button/Button';
import { Card } from '../Card/Card';
import { makeStyles } from './PermissionPrimer.styles';

type Props = {
  title: string;
  /** Para que a AVIA usa a permissão, em linguagem simples. */
  reason: string;
  allowLabel?: string;
  onAllow: () => void;
  /** "Agora não": recusar não trava o app, só a função (RN 15). */
  onSkip?: () => void;
  /** Já recusada no sistema: o botão leva aos ajustes. */
  blocked?: boolean;
  onOpenSettings?: () => void;
};

/** Explicação antes do pedido de permissão do sistema (RN 15). */
export function PermissionPrimer({
  title,
  reason,
  allowLabel = 'Permitir',
  onAllow,
  onSkip,
  blocked = false,
  onOpenSettings,
}: Props) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Card accessibilityRole="summary">
      <AppText variant="titleMd">{title}</AppText>
      <AppText variant="bodyMd" color="onSurfaceVariant">
        {reason}
      </AppText>
      <View style={styles.actions}>
        {blocked ? (
          <Button title="Abrir ajustes" onPress={onOpenSettings} />
        ) : (
          <Button title={allowLabel} onPress={onAllow} />
        )}
        {onSkip && <Button title="Agora não" variant="ghost" onPress={onSkip} />}
      </View>
    </Card>
  );
}
