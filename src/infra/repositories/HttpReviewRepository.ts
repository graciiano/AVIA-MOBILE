import type { Review, ReviewDraft } from '@/domain/entities/Aftercare';
import { CLIENT_ERROR_CODES, isDomainError } from '@/domain/errors/DomainError';
import type { ReviewRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

type ReviewDto = Review & { id: string; orderId: string; hidden?: boolean };

const toReview = (dto: ReviewDto): Review => ({
  storeRating: dto.storeRating,
  courierRating: dto.courierRating,
  comment: dto.comment,
  storeReply: dto.storeReply,
  createdAt: dto.createdAt,
});

const path = (orderId: string) => `/customer/orders/${orderId}/review`;

const notFound = (error: unknown) =>
  isDomainError(error) &&
  (error.code === CLIENT_ERROR_CODES.notFound || error.code.endsWith('NOT_FOUND'));

export class HttpReviewRepository implements ReviewRepository {
  constructor(private readonly http: HttpClient) {}

  async mine(orderId: string): Promise<Review | null> {
    try {
      return toReview(await this.http.get<ReviewDto>(path(orderId)));
    } catch (error) {
      if (notFound(error)) return null;
      throw error;
    }
  }

  async create(orderId: string, draft: ReviewDraft): Promise<Review> {
    return toReview(await this.http.post<ReviewDto>(path(orderId), draft));
  }
}
