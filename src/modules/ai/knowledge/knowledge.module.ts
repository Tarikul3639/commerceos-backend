import { Module } from '@nestjs/common';
import { AIKnowledgeResolverService } from './services/ai-knowledge-resolver.service.js';
import { AIKnowledgeStrategy } from './strategies/ai-knowledge.strategy.js';

@Module({
  providers: [AIKnowledgeStrategy, AIKnowledgeResolverService],
  exports: [AIKnowledgeResolverService],
})
export class AIKnowledgeModule {}
