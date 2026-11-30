import { ArrayUnique, IsArray, IsEnum } from 'class-validator';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';

/** Selected customer delivery channels for one notification event. */
export class UpdateNotificationEventSettingsDto {
  @IsArray()
  @ArrayUnique()
  @IsEnum(MessageChannel, { each: true })
  channels!: MessageChannel[];
}
