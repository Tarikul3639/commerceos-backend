import { Inject, Injectable } from '@nestjs/common';
import { MESSAGING_STRATEGIES } from '../core/constants/messaging.tokens.js';
import { StrategyNotFoundError } from '../core/errors/messaging.errors.js';
import type { MessageChannel } from '../core/enums/message-channel.enum.js';
import type { MessagingStrategy } from '../core/interfaces/messaging-strategy.interface.js';

@Injectable()
export class MessagingStrategyFactory {
  private readonly strategies: ReadonlyMap<MessageChannel, MessagingStrategy>;

  constructor(
    @Inject(MESSAGING_STRATEGIES) strategies: readonly MessagingStrategy[],
  ) {
    this.strategies = new Map(
      strategies.map((strategy) => [strategy.channel, strategy]),
    );
  }

  get(channel: MessageChannel): MessagingStrategy {
    const strategy = this.strategies.get(channel);
    if (!strategy) throw new StrategyNotFoundError(channel);
    return strategy;
  }

  supports(channel: MessageChannel): boolean {
    return this.strategies.has(channel);
  }
}
