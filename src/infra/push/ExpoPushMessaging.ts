import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { DevicePlatform, PushData, PushMessaging, PushPermission } from '@/domain/ports';

/** Canal do Android para pedido e oferta de corrida: alta prioridade e som (RN 13). */
export const ORDERS_CHANNEL = 'pedidos';

/**
 * Push pelo `expo-notifications` com o token **nativo** do aparelho (FCM no Android), que o
 * back manda direto pelo FCM, sem o serviço de push da Expo (docs/adr/0002-push.md).
 */
export class ExpoPushMessaging implements PushMessaging {
  private ready: Promise<void> | null = null;

  /** Mostra a notificação com o app aberto e cria o canal do Android. */
  private setup() {
    this.ready ??= (async () => {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(ORDERS_CHANNEL, {
          name: 'Pedidos',
          importance: AndroidImportance.MAX,
          sound: 'default',
          vibrationPattern: [0, 250, 250, 250],
        });
      }
    })();
    return this.ready;
  }

  async permission(): Promise<PushPermission> {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
  }

  async requestPermission(): Promise<boolean> {
    await this.setup();
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  }

  async deviceToken(): Promise<{ token: string; platform: DevicePlatform } | null> {
    if (!Device.isDevice || (Platform.OS !== 'android' && Platform.OS !== 'ios')) return null;
    await this.setup();
    const { data } = await Notifications.getDevicePushTokenAsync();
    return typeof data === 'string'
      ? { token: data, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID' }
      : null;
  }

  onTokenChange(listener: (token: string) => void): () => void {
    const subscription = Notifications.addPushTokenListener(({ data }) => {
      if (typeof data === 'string') listener(data);
    });
    return () => subscription.remove();
  }

  onOpened(listener: (data: PushData) => void): () => void {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
      listener(response.notification.request.content.data ?? {}),
    );
    return () => subscription.remove();
  }

  async initialOpened(): Promise<PushData | null> {
    const response = await Notifications.getLastNotificationResponseAsync();
    return response?.notification.request.content.data ?? null;
  }
}
