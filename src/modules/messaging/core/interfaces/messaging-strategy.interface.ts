import type { MessageChannel } from '../enums/message-channel.enum.js';
import type { MessagePayload } from './message-payload.interface.js';
import type { MessageResult } from './message-result.interface.js';

/** Application port implemented by a channel strategy. */
export interface MessagingStrategy {
  readonly channel: MessageChannel;
  /** Dispatch one already validated and rendered message through the channel. */
  send(payload: MessagePayload): Promise<MessageResult>;
}
