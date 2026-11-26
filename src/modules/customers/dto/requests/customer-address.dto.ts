import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export enum CustomerAddressLabelDto {
  HOME = 'HOME',
  WORK = 'WORK',
  OTHER = 'OTHER',
}

export class CustomerAddressDto {
  @ApiProperty({ enum: CustomerAddressLabelDto, example: 'HOME' })
  @IsEnum(CustomerAddressLabelDto)
  label!: CustomerAddressLabelDto;

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  recipientName!: string;

  @ApiProperty({ example: '+8801712345678' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  phone!: string;

  @ApiProperty({ example: 'House 12, Road 5, Block B' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  addressLine!: string;

  @ApiPropertyOptional({ example: 'Dhanmondi', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  area?: string | null;

  @ApiProperty({ example: 'Dhaka' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  districtCity!: string;

  @ApiPropertyOptional({ example: '1209', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string | null;

  @ApiPropertyOptional({ example: 'Bangladesh', default: 'Bangladesh' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @ApiPropertyOptional({ example: true, default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
