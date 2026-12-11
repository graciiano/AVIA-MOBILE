import type { User } from '@/domain/entities/User';
import type { SessionRepository, TokenStore } from '@/domain/ports';

import type { MeDto } from '../http/dto';
import type { HttpClient } from '../http/HttpClient';

export const toUser = (dto: MeDto): User => ({
  id: dto.id,
  name: dto.name,
  email: dto.email,
  phone: dto.phone,
  avatarUrl: dto.avatarUrl,
  emailVerified: dto.emailVerified,
  phoneVerified: dto.phoneVerified,
  canPlaceOrders: dto.canPlaceOrders,
  roles: dto.roles,
});

export class HttpSessionRepository implements SessionRepository {
  constructor(
    private readonly http: HttpClient,
    private readonly tokens: TokenStore,
  ) {}

  async me(): Promise<User> {
    return toUser(await this.http.get<MeDto>('/me'));
  }

  async updatePhone(phone: string): Promise<User> {
    return toUser(await this.http.put<MeDto>('/me/phone', { phone }));
  }

  async logout(): Promise<void> {
    const stored = await this.tokens.load();
    if (!stored) return;
    await this.http.post('/auth/logout', { refreshToken: stored.refreshToken }, { auth: false });
  }
}
