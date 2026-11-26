import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsBoolean, IsNotEmpty, IsString } from 'class-validator';

export class DeleteAccountDto {
  @ApiProperty({
    example: 'CurrentPassword@123',
    description: 'Current password required to confirm account deletion',
  })
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiProperty({
    example: true,
    description:
      'Explicit confirmation that the customer accepted the account deletion terms',
  })
  @IsBoolean()
  @Equals(true)
  acceptedTerms!: boolean;
}
