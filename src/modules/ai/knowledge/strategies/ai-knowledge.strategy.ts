import { Injectable } from '@nestjs/common';
import { AI_KNOWLEDGE_CONFIG } from '../config/ai-knowledge.config.js';
import type { AIKnowledgePolicy } from '../config/ai-knowledge.types.js';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';

/** Selects a static knowledge policy using only the trusted request actor. */
@Injectable()
export class AIKnowledgeStrategy {
  resolve(context: AIRequestContext): AIKnowledgePolicy {
    switch (context.actor.type) {
      case 'guest':
        return AI_KNOWLEDGE_CONFIG.guest;
      case 'customer':
        return AI_KNOWLEDGE_CONFIG.customer;
      case 'staff':
        return AI_KNOWLEDGE_CONFIG.staff[context.actor.role];
    }
  }
}
