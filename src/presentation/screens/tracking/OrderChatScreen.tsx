import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { selectTracking, useAppDispatch, useAppSelector } from '@/application/store';
import {
  chatKey,
  loadChat,
  loadOrderDetail,
  sendMessage,
  watchOrder,
} from '@/application/tracking/trackingSlice';
import { clockTime, MAX_MESSAGE_LENGTH, type ChatPeer } from '@/domain/entities/Tracking';
import { AppText, Button, Input, Screen } from '@/presentation/components';
import { useTheme, useThemedStyles } from '@/presentation/theme';

import { makeStyles } from './TrackingScreens.styles';

const PEER_NAMES: Record<ChatPeer, string> = { store: 'a loja', courier: 'o entregador' };

/**
 * Chat do pedido (RN 13) com a loja ou com o entregador. Ninguém vê o telefone de ninguém:
 * a conversa é pelo app (RN 15). Mensagens novas chegam pelo WebSocket.
 */
export function OrderChatScreen() {
  const { id, with: withParam } = useLocalSearchParams<{ id: string; with?: string }>();
  const peer: ChatPeer = withParam === 'courier' ? 'courier' : 'store';
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const chat = useAppSelector(selectTracking).chats[chatKey(id, peer)];
  const thread = chat?.thread ?? null;
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dispatch(loadChat({ orderId: id, peer }));
    dispatch(loadOrderDetail(id));
    return dispatch(watchOrder(id));
  }, [dispatch, id, peer]);

  const send = async () => {
    setSending(true);
    setError(null);
    const result = await dispatch(sendMessage({ orderId: id, peer, body: draft }));
    setSending(false);
    if (sendMessage.rejected.match(result)) {
      setError(result.payload?.message ?? 'Não deu para enviar.');
      return;
    }
    setDraft('');
  };

  if (!thread) {
    return (
      <Screen centered>
        {chat?.status === 'error' ? (
          <>
            <AppText variant="bodyLg">Não deu para abrir a conversa.</AppText>
            <Button
              title="Tentar de novo"
              onPress={() => dispatch(loadChat({ orderId: id, peer }))}
            />
          </>
        ) : (
          <ActivityIndicator
            color={theme.colors.primary}
            accessibilityLabel="Carregando conversa"
          />
        )}
      </Screen>
    );
  }

  const canSend = thread.open && thread.available;

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.messages}>
          {thread.messages.length === 0 ? (
            <AppText variant="bodyMd" color="onSurfaceVariant">
              Mande uma mensagem para {PEER_NAMES[peer]}. Seu telefone não aparece para ninguém.
            </AppText>
          ) : null}
          {thread.messages.map((message) => {
            const mine = message.from === 'CUSTOMER';
            return (
              <View key={message.id} style={[styles.bubble, mine && styles.mine]}>
                {!mine && message.senderName ? (
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    {message.senderName}
                  </AppText>
                ) : null}
                <AppText variant="bodyMd">{message.body}</AppText>
                <AppText variant="labelSm" color="onSurfaceVariant">
                  {clockTime(message.createdAt)}
                </AppText>
              </View>
            );
          })}
        </ScrollView>
        {canSend ? (
          <View style={styles.composer}>
            <View style={styles.grow}>
              <Input
                label="Mensagem"
                value={draft}
                onChangeText={setDraft}
                maxLength={MAX_MESSAGE_LENGTH}
                multiline
                error={error}
              />
            </View>
            <Button
              title="Enviar"
              loading={sending}
              disabled={!draft.trim() || sending}
              onPress={send}
            />
          </View>
        ) : (
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {thread.available
              ? 'A conversa deste pedido foi encerrada.'
              : `Ainda não há ${PEER_NAMES[peer]} neste pedido.`}
          </AppText>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}
