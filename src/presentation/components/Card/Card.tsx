import { View, type ViewProps } from 'react-native';

import { useThemedStyles } from '../../theme';
import { makeStyles } from './Card.styles';

export function Card({ style, ...props }: ViewProps) {
  const styles = useThemedStyles(makeStyles);
  return <View style={[styles.card, style]} {...props} />;
}
