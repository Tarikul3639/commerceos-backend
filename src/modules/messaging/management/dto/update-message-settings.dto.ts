import { IsBoolean, IsOptional } from 'class-validator';

/** Partial channel-level delivery switches. */
export class UpdateMessageSettingsDto {
  @IsOptional()
  @IsBoolean()
  system?: boolean;

  @IsOptional()
  @IsBoolean()
  email?: boolean;

  @IsOptional()
  @IsBoolean()
  whatsapp?: boolean;

  @IsOptional()
  @IsBoolean()
  sms?: boolean;

  @IsOptional()
  @IsBoolean()
  telegram?: boolean;
}
