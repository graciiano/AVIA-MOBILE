import type { DevicePlatform, DeviceRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

export class HttpDeviceRepository implements DeviceRepository {
  constructor(private readonly http: HttpClient) {}

  async register(token: string, platform: DevicePlatform): Promise<void> {
    await this.http.put('/me/device-token', { fcmToken: token, platform });
  }

  async unregister(token: string): Promise<void> {
    await this.http.request('DELETE', '/me/device-token', { body: { fcmToken: token } });
  }
}
