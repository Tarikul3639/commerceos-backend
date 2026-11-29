import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsObject,
  IsOptional,
  IsPhoneNumber,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { MessageChannel } from '../core/enums/message-channel.enum.js';
import { MessagePriority } from '../core/enums/message-priority.enum.js';
import { MessageType } from '../core/enums/message-type.enum.js';
import { RecipientType } from '../core/enums/recipient-type.enum.js';

export class SendMessageRecipientDto {
  @IsEnum(RecipientType)
  type: RecipientType;

  @IsOptional()
  @IsString()
  @MaxLength(191)
  id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(191)
  name?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  email?: string;

  @IsOptional()
  @IsPhoneNumber()
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(191)
  externalId?: string;
}

/** Public API input for creating a provider-neutral outbound message. */
export class SendMessageDto {
  @IsEnum(MessageChannel)
  channel: MessageChannel;

  @IsEnum(MessageType)
  type: MessageType;

  @ValidateNested()
  @Type(() => SendMessageRecipientDto)
  recipient: SendMessageRecipientDto;

  @IsOptional()
  @IsEnum(MessagePriority)
  priority?: MessagePriority;

  @IsOptional()
  @IsString()
  @MaxLength(191)
  templateKey?: string;

  @IsOptional()
  @IsObject()
  templateVariables?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(998)
  subject?: string;

  @IsOptional()
  @IsString()
  text?: string;

  @IsOptional()
  @IsString()
  html?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  idempotencyKey?: string;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsObject()
  context?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
