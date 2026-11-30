import { ApiProperty } from '@nestjs/swagger';
import type { AIProviderId } from '../../contracts/ai-provider.interface.js';

/** Safe provider metadata; never includes credentials or secret values. */
export class AIProviderResponseDto {
  @ApiProperty({ enum: ['openai', 'google', 'anthropic', 'meta'] })
  id!: AIProviderId;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, example: 'gpt-4.1' })
  modelId!: string | null;

  @ApiProperty({ example: true })
  configured!: boolean;
}
