import type { ChatMessage, ChatPeer, ChatThread } from '@/domain/entities/Tracking';
import type { ChatRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

type MessageDto = ChatMessage & { senderId?: string; readAt?: string | null };
type ThreadDto = Omit<ChatThread, 'messages'> & { messages: MessageDto[] };

/** Só o primeiro nome de quem mandou chega da API (RN 15); o telefone nunca aparece. */
const toMessage = (dto: MessageDto): ChatMessage => ({
  id: dto.id,
  channel: dto.channel,
  from: dto.from,
  senderName: dto.senderName,
  body: dto.body,
  createdAt: dto.createdAt,
});

const path = (orderId: string, peer: ChatPeer) => `/customer/orders/${orderId}/chat/${peer}`;

export class HttpChatRepository implements ChatRepository {
  constructor(private readonly http: HttpClient) {}

  async history(orderId: string, peer: ChatPeer): Promise<ChatThread> {
    const dto = await this.http.get<ThreadDto>(path(orderId, peer));
    return {
      open: dto.open,
      available: dto.available,
      closesAt: dto.closesAt,
      messages: dto.messages.map(toMessage),
    };
  }

  async send(orderId: string, peer: ChatPeer, body: string): Promise<ChatMessage> {
    return toMessage(await this.http.post<MessageDto>(path(orderId, peer), { body }));
  }
}
