import { ApiProperty } from '@nestjs/swagger';
import type { AIProviderId } from '../../contracts/ai-provider.interface.js';

export class AISettingsResponseDto {
  @ApiProperty({ enum: ['openai', 'google', 'anthropic', 'meta'] })
  activeProvider!: AIProviderId;

  @ApiProperty()
  openaiModel!: string;

  @ApiProperty()
  googleModel!: string;

  @ApiProperty()
  anthropicModel!: string;

  @ApiProperty()
  metaModel!: string;

  @ApiProperty({
    description:
      'Whether the selected provider has a server-side API key configured.',
  })
  activeProviderConfigured!: boolean;

  @ApiProperty()
  updatedAt!: Date;
}
