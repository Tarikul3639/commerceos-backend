import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class ResendVerificationEmailDto {
  @ApiProperty({
    example: 'customer@example.com',
    description: 'Email address associated with the customer account',
  })
  @IsString()
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}
