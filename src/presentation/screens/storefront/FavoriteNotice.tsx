import { useEffect } from 'react';
import { View } from 'react-native';

import { noticeDismissed } from '@/application/storefront/storefrontSlice';
import { selectStorefront, useAppDispatch, useAppSelector } from '@/application/store';
import { AppText } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './StoreScreens.styles';

/** Aviso curto quando o favorito otimista volta atrás. */
export function FavoriteNotice() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const { notice } = useAppSelector(selectStorefront);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => dispatch(noticeDismissed()), 4000);
    return () => clearTimeout(timer);
  }, [dispatch, notice]);
  if (!notice) return null;
  return (
    <View style={styles.notice}>
      <AppText accessibilityRole="alert" variant="bodyMd">
        {notice}
      </AppText>
    </View>
  );
}
