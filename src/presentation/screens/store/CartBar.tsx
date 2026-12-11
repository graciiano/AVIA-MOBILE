import { Link } from 'expo-router';
import { View } from 'react-native';

import { selectCart, useAppSelector } from '@/application/store';
import { itemCount, subtotal } from '@/domain/entities/Cart';
import { formatMoney } from '@/domain/entities/Store';
import { Button } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './StoreScreens.styles';

/** "Ver sacola · 2 itens · R$ 62,90" no pé da tela, quando há sacola. */
export function CartBar({ storeId }: { storeId?: string }) {
  const styles = useThemedStyles(makeStyles);
  const cart = useAppSelector(selectCart);
  if (!cart || (storeId && cart.storeId !== storeId)) return null;
  const count = itemCount(cart);
  return (
    <View style={styles.footer}>
      <Link href="/sacola" asChild>
        <Button
          style={styles.grow}
          title={`Ver sacola · ${count} ${count === 1 ? 'item' : 'itens'} · ${formatMoney(subtotal(cart))}`}
        />
      </Link>
    </View>
  );
}
