import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Matches } from 'class-validator';
import { CheckoutStatus } from '../../../../infrastructure/database/generated/prisma/enums.js';

export class CheckoutQueryDto {
  @ApiPropertyOptional({ example: '1' })
  @IsOptional()
  @IsString()
  @Matches(/^[1-9]\d*$/)
  page?: string;

  @ApiPropertyOptional({ example: '20' })
  @IsOptional()
  @IsString()
  @Matches(/^[1-9]\d*$/)
  limit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: CheckoutStatus })
  @IsOptional()
  @IsEnum(CheckoutStatus)
  status?: CheckoutStatus;
}
