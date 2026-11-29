import { IsUUID } from 'class-validator';

/** Explicit retry request for a previously failed message. */
export class RetryMessageDto {
  @IsUUID()
  messageId: string;
}
