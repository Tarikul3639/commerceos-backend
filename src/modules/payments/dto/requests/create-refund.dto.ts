import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumberString,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateRefundDto {
  @ApiProperty({ example: '1000.00' })
  @IsNumberString()
  amount!: string;

  @ApiProperty({
    example: 'Customer requested cancellation',
    maxLength: 500,
  })
  @IsString()
  @MaxLength(500)
  cancellationReason!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
