import type { User } from '@/domain/entities/User';
import type { SessionRepository, TermsStatus, TokenStore } from '@/domain/ports';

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
  hasPassword: dto.hasPassword,
  googleLinked: dto.googleLinked ?? null,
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

  async termsStatus(): Promise<TermsStatus> {
    const dto = await this.http.get<TermsStatus>('/me/terms');
    return { currentVersion: dto.currentVersion, upToDate: dto.upToDate };
  }

  async acceptTerms(version: string): Promise<TermsStatus> {
    const dto = await this.http.post<TermsStatus>('/me/terms', { version });
    return { currentVersion: dto.currentVersion, upToDate: dto.upToDate };
  }

  async linkGoogle(idToken: string): Promise<void> {
    await this.http.post('/me/identities/google', { idToken });
  }

  async unlinkGoogle(): Promise<void> {
    await this.http.delete('/me/identities/google');
  }

  async exportData(): Promise<string> {
    return JSON.stringify(await this.http.get<unknown>('/me/data-export'), null, 2);
  }

  async deleteAccount(): Promise<void> {
    await this.http.post('/me/account-deletion', { confirmation: 'EXCLUIR' });
  }
}
