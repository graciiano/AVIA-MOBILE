import { useState } from 'react';
import { View } from 'react-native';

import { enablePush } from '@/application/push/pushSlice';
import { selectPush, useAppDispatch, useAppSelector } from '@/application/store';
import { AppText, Button, Card } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './PushPrimerCard.styles';

/**
 * Explicação antes do pedido do sistema (RN 15). Só aparece enquanto a pessoa não decidiu;
 * "Agora não" esconde até a próxima abertura, e recusar não trava nada.
 */
export function PushPrimerCard() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { permission } = useAppSelector(selectPush);
  const [dismissed, setDismissed] = useState(false);
  if (permission !== 'undetermined' || dismissed) return null;

  return (
    <Card accessibilityRole="summary">
      <AppText variant="titleMd">Ative as notificações</AppText>
      <AppText variant="bodyMd" color="onSurfaceVariant">
        Avisamos quando o pedido muda de status, quando chega mensagem e quando aparece uma corrida,
        mesmo com o app fechado.
      </AppText>
      <View style={styles.actions}>
        <Button title="Ativar" onPress={() => dispatch(enablePush({ ask: true }))} />
        <Button title="Agora não" variant="ghost" onPress={() => setDismissed(true)} />
      </View>
    </Card>
  );
}
