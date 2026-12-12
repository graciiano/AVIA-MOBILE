import { CLIENT_ERROR_CODES, DomainError } from '@/domain/errors/DomainError';
import type { TokenStore } from '@/domain/ports';

import { ApiError, toDomainError } from './ApiError';
import type { AuthDto } from './dto';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type RequestOptions = {
  body?: unknown;
  /** Manda o `Authorization: Bearer`. Padrão: sim. */
  auth?: boolean;
  /** Headers extras (ex.: `Idempotency-Key`). */
  headers?: Record<string, string>;
};

export type HttpClientOptions = {
  /** Ex.: http://192.168.0.10:8080. O cliente acrescenta `/api/v1`. */
  baseUrl: string;
  tokens: TokenStore;
  deviceId: () => Promise<string>;
  fetch?: typeof fetch;
  /** Chamado quando o refresh é recusado: a sessão acabou. */
  onSessionExpired?: () => void;
  /** Tempo máximo de uma chamada (padrão 30 s; fotos, 90 s). */
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 90_000;

/**
 * Cliente da API com Bearer e refresh automático.
 *
 * O refresh token é rotativo e reusar um já trocado derruba todas as sessões da conta (back,
 * `POST /auth/refresh`). Por isso o refresh roda numa fila única: vários 401 ao mesmo tempo
 * esperam a mesma troca. E se o token já mudou desde que a chamada saiu, ela só repete.
 *
 * Nunca escreve token em log (RN 15).
 */
export class HttpClient {
  private refreshing: Promise<boolean> | null = null;
  private readonly fetchFn: typeof fetch;
  onSessionExpired?: () => void;
  /** Chamado quando a API responde TERMS_VERSION_OUTDATED numa chamada logada. */
  onTermsOutdated?: () => void;

  constructor(private readonly options: HttpClientOptions) {
    this.fetchFn = options.fetch ?? ((...args) => fetch(...args));
    this.onSessionExpired = options.onSessionExpired;
  }

  get<T>(path: string, options?: Omit<RequestOptions, 'body'>) {
    return this.request<T>('GET', path, options);
  }

  post<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) {
    return this.request<T>('POST', path, { ...options, body });
  }

  put<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) {
    return this.request<T>('PUT', path, { ...options, body });
  }

  delete<T>(path: string, options?: Omit<RequestOptions, 'body'>) {
    return this.request<T>('DELETE', path, options);
  }

  /** Faz a chamada e devolve o corpo; erros saem como `DomainError`. */
  async request<T>(
    method: Method,
    path: string,
    { body, auth = true, headers }: RequestOptions = {},
  ) {
    try {
      return await this.send<T>(method, path, body, auth, headers);
    } catch (error) {
      throw toDomainError(error);
    }
  }

  private async send<T>(
    method: Method,
    path: string,
    body: unknown,
    auth: boolean,
    extra?: Record<string, string>,
  ): Promise<T> {
    const usedToken = auth ? ((await this.options.tokens.load())?.accessToken ?? null) : null;
    let response = await this.call(method, path, body, usedToken, extra);

    if (response.status === 401 && usedToken) {
      const current = (await this.options.tokens.load())?.accessToken ?? null;
      const renewed = current && current !== usedToken ? true : await this.refresh();
      if (renewed) {
        const fresh = (await this.options.tokens.load())?.accessToken ?? null;
        response = await this.call(method, path, body, fresh, extra);
      }
    }

    if (!response.ok) {
      const error = ApiError.fromProblem(
        response.status,
        await readJson(response),
        response.headers.get('Retry-After'),
      );
      // Termos novos (RN 15): o app abre o novo aceite, venha de qual chamada vier.
      if (auth && error.code === 'TERMS_VERSION_OUTDATED') this.onTermsOutdated?.();
      throw error;
    }
    if (response.status === 204) return undefined as T;
    return (await readJson(response)) as T;
  }

  /**
   * Sem tempo limite, uma chamada sem resposta (rede ruim, servidor acordando) deixava a tela
   * carregando para sempre, sem erro nem como tentar de novo.
   */
  private async call(
    method: Method,
    path: string,
    body: unknown,
    accessToken: string | null,
    extra?: Record<string, string>,
  ): Promise<Response> {
    const headers: Record<string, string> = { ...extra, Accept: 'application/json' };
    // FormData (fotos): o fetch monta o multipart e o boundary sozinho.
    const form = typeof FormData !== 'undefined' && body instanceof FormData;
    if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const controller = new AbortController();
    const limit = form ? UPLOAD_TIMEOUT_MS : (this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const timer = setTimeout(() => controller.abort(), limit);
    try {
      return await this.fetchFn(`${this.options.baseUrl}/api/v1${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new DomainError(
          CLIENT_ERROR_CODES.network,
          'O servidor demorou para responder. Tente de novo.',
        );
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Troca o refresh token. Uma troca por vez; quem chega durante a troca espera a mesma. */
  refresh(): Promise<boolean> {
    if (!this.refreshing) {
      this.refreshing = this.doRefresh().finally(() => {
        this.refreshing = null;
      });
    }
    return this.refreshing;
  }

  private async doRefresh(): Promise<boolean> {
    const stored = await this.options.tokens.load();
    if (!stored) return false;
    let response: Response;
    try {
      response = await this.call(
        'POST',
        '/auth/refresh',
        { refreshToken: stored.refreshToken, deviceId: await this.options.deviceId() },
        null,
      );
    } catch {
      // Sem rede: mantém os tokens para tentar depois.
      return false;
    }
    if (!response.ok) {
      if (response.status === 401) {
        await this.options.tokens.clear();
        this.onSessionExpired?.();
      }
      return false;
    }
    const auth = (await readJson(response)) as AuthDto;
    await this.options.tokens.save({
      accessToken: auth.accessToken,
      refreshToken: auth.refreshToken,
    });
    return true;
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
