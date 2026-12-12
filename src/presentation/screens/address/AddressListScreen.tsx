import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';

import {
  deleteAddress,
  loadAddresses,
  makeDefaultAddress,
} from '@/application/address/addressSlice';
import { selectAddresses, useAppDispatch, useAppSelector } from '@/application/store';
import { addressLine } from '@/domain/entities/Address';
import { AppText, Button, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './AddressListScreen.styles';
import { addressIcon } from './addressIcon';

/** Endereço de entrega (Figma "Cliente · Endereços"): escolhe o padrão, adiciona e exclui. */
export function AddressListScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const { items, status, error, lastCreatedId } = useAppSelector(selectAddresses);
  const [chosen, setChosen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Endereço recém-criado vem marcado: antes ficava o padrão antigo e parecia que o novo
  // tinha virado outro endereço.
  const created = items.some((item) => item.id === lastCreatedId) ? lastCreatedId : null;
  const selected = chosen ?? created ?? items.find((item) => item.isDefault)?.id ?? null;

  useEffect(() => {
    dispatch(loadAddresses());
  }, [dispatch]);

  function confirmDelete(id: string, title: string) {
    Alert.alert(`Excluir ${title}?`, 'O endereço sai da sua lista.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => dispatch(deleteAddress(id)) },
    ]);
  }

  async function useSelected() {
    if (!selected) return;
    setSaving(true);
    await dispatch(makeDefaultAddress(selected));
    setSaving(false);
    if (router.canGoBack()) router.back();
  }

  return (
    <Screen>
      <FlatList
        showsVerticalScrollIndicator={false}
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          status === 'ready' ? (
            <AppText variant="bodyLg" color="onSurfaceVariant" style={styles.empty}>
              Você ainda não tem endereços. Adicione um para ver as lojas que entregam aí.
            </AppText>
          ) : undefined
        }
        renderItem={({ item }) => {
          const isSelected = item.id === selected;
          const title = item.label ?? item.street;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={`${title}, ${addressLine(item)}`}
              onPress={() => setChosen(item.id)}
              style={[styles.row, isSelected && styles.rowSelected]}
            >
              <Ionicons name={addressIcon(item.label)} size={24} color={theme.colors.onSurface} />
              <View style={styles.rowText}>
                <AppText variant="titleMd">{title}</AppText>
                <AppText variant="bodyMd" color="onSurfaceVariant">
                  {addressLine(item)}
                </AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Editar ${title}`}
                hitSlop={8}
                onPress={() =>
                  router.push({ pathname: '/enderecos/[id]', params: { id: item.id } })
                }
              >
                <Ionicons name="create-outline" size={20} color={theme.colors.onSurfaceVariant} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Excluir ${title}`}
                hitSlop={8}
                onPress={() => confirmDelete(item.id, title)}
              >
                <Ionicons name="trash-outline" size={20} color={theme.colors.onSurfaceVariant} />
              </Pressable>
              <View style={[styles.radio, isSelected && styles.radioSelected]}>
                {isSelected && <View style={styles.radioDot} />}
              </View>
            </Pressable>
          );
        }}
        ListFooterComponent={
          <Link href="/enderecos/novo" asChild>
            <Button title="+ Adicionar endereço" variant="ghost" />
          </Link>
        }
      />
      {error ? (
        <AppText color="error" accessibilityRole="alert">
          {error.message}
        </AppText>
      ) : null}
      <View style={styles.footer}>
        <Button
          title="Usar este endereço"
          disabled={!selected}
          loading={saving}
          onPress={useSelected}
        />
      </View>
    </Screen>
  );
}
