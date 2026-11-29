import { IsBoolean } from 'class-validator';

export class UpdateMessageTemplateDto {
  @IsBoolean()
  enabled!: boolean;
}
