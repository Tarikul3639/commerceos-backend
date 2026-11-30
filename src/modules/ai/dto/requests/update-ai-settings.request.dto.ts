import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { AIProviderId } from '../../contracts/ai-provider.interface.js';

export class UpdateAISettingsRequestDto {
  @ApiProperty({ enum: ['openai', 'google', 'anthropic', 'meta'] })
  @IsIn(['openai', 'google', 'anthropic', 'meta'])
  activeProvider!: AIProviderId;

  @ApiPropertyOptional({ example: 'gpt-4.1-mini' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  openaiModel?: string;

  @ApiPropertyOptional({ example: 'gemini-2.5-flash' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  googleModel?: string;

  @ApiPropertyOptional({ example: 'claude-sonnet-4-20250514' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  anthropicModel?: string;

  @ApiPropertyOptional({ example: 'muse-spark-1.3' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  metaModel?: string;
}
