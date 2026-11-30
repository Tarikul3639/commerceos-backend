import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsPhoneNumber,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class UpdateCustomerProfileDto {
  @Transform(({ value }) => {
    const input: unknown = value;
    return typeof input === 'string' ? input.trim() : input;
  })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  @ApiPropertyOptional({ example: 'Jane Doe', minLength: 2, maxLength: 100 })
  name?: string;

  @Transform(({ value }) => {
    const input: unknown = value;
    return typeof input === 'string' ? input.trim() : input;
  })
  @ValidateIf((_, value: unknown) => value !== undefined && value !== null)
  @IsPhoneNumber('BD')
  @ApiPropertyOptional({ example: '+8801712345678', nullable: true })
  phone?: string | null;

  @ValidateIf((_, value: unknown) => value !== undefined && value !== null)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/demo/image/upload/avatar.jpg',
    nullable: true,
  })
  avatarUrl?: string | null;

  @ValidateIf((_, value: unknown) => value !== undefined && value !== null)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @ApiPropertyOptional({
    example: 'commerceos/customers/customer-id/avatar',
    nullable: true,
  })
  publicId?: string | null;
}
