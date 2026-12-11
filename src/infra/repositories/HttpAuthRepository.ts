import type { AuthRepository, AuthResult, EmailCodeSent, SignupData } from '@/domain/ports';

import type { AuthDto } from '../http/dto';
import type { HttpClient } from '../http/HttpClient';
import { toUser } from './HttpSessionRepository';

export const toAuthResult = (dto: AuthDto): AuthResult => ({
  tokens: { accessToken: dto.accessToken, refreshToken: dto.refreshToken },
  user: toUser(dto.user),
  newUser: dto.newUser,
});

export class HttpAuthRepository implements AuthRepository {
  constructor(
    private readonly http: HttpClient,
    private readonly deviceId: () => Promise<string>,
  ) {}

  requestEmailCode(email: string): Promise<EmailCodeSent> {
    return this.http.post<EmailCodeSent>('/auth/email/code', { email }, { auth: false });
  }

  async verifyEmailCode(input: {
    email: string;
    code: string;
    signup?: SignupData;
  }): Promise<AuthResult> {
    const dto = await this.http.post<AuthDto>(
      '/auth/email/verify',
      { email: input.email, code: input.code, deviceId: await this.deviceId(), ...input.signup },
      { auth: false },
    );
    return toAuthResult(dto);
  }

  async loginWithGoogle(input: { idToken: string; termsVersion?: string }): Promise<AuthResult> {
    const dto = await this.http.post<AuthDto>(
      '/auth/google',
      { idToken: input.idToken, termsVersion: input.termsVersion, deviceId: await this.deviceId() },
      { auth: false },
    );
    return toAuthResult(dto);
  }
}
