import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { selectConnectivity, useAppSelector } from '@/application/store';

import { useThemedStyles } from '../../theme';
import { AppText } from '../AppText/AppText';
import { makeStyles } from './OfflineBanner.styles';

/** Banner global "Sem internet" (Figma F5). Some sozinho quando a conexão volta. */
export function OfflineBanner() {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { online } = useAppSelector(selectConnectivity);
  if (online) return null;
  return (
    <View
      style={[styles.banner, { paddingTop: insets.top + 4 }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
    >
      <AppText variant="labelLg" color="onError">
        Sem internet. Quando a conexão voltar, a tela se atualiza.
      </AppText>
    </View>
  );
}
