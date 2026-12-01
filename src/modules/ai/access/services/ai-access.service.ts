import { Injectable } from '@nestjs/common';
import { AIAccessPolicyService } from './ai-access-policy.service.js';
import type { UpdateAIAccessPolicyDto } from '../dto/update-ai-access.dto.js';

/** Admin-facing use cases for viewing and changing AI access policies. */
@Injectable()
export class AIAccessService {
  constructor(private readonly policies: AIAccessPolicyService) {}

  list() {
    return this.policies.list();
  }

  update(dto: UpdateAIAccessPolicyDto) {
    return this.policies.update(dto);
  }
}
