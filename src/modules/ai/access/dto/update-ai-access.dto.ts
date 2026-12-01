import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, ValidateIf } from 'class-validator';
import {
  AIAccessActorType,
  Role,
} from '../../../../infrastructure/database/generated/prisma/enums.js';

export class UpdateAIAccessPolicyDto {
  @ApiProperty({ enum: AIAccessActorType })
  @IsEnum(AIAccessActorType)
  actorType!: AIAccessActorType;

  @ApiPropertyOptional({
    enum: Role,
    description: 'Required when actorType is STAFF.',
  })
  @ValidateIf(
    (dto: UpdateAIAccessPolicyDto) => dto.actorType === AIAccessActorType.STAFF,
  )
  @IsEnum(Role)
  role?: Role;

  @ApiProperty({ example: true })
  @IsBoolean()
  enabled!: boolean;
}
