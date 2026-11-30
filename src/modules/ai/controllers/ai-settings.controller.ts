import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Permissions } from '../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../infrastructure/database/generated/prisma/enums.js';
import { AISettingsResponseDto } from '../dto/responses/ai-settings.response.dto.js';
import { UpdateAISettingsRequestDto } from '../dto/requests/update-ai-settings.request.dto.js';
import { AISettingsService } from '../services/ai-settings.service.js';

@ApiTags('AI Settings')
@ApiBearerAuth()
@Controller('settings/ai')
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
export class AISettingsController {
  constructor(private readonly settings: AISettingsService) {}

  @Get()
  @Permissions(Permission.SETTING_READ)
  @ApiOperation({ summary: 'Get AI provider and model settings' })
  @ApiOkResponse({ type: AISettingsResponseDto })
  get() {
    return this.settings.get();
  }

  @Patch()
  @Permissions(Permission.SETTING_UPDATE)
  @ApiOperation({ summary: 'Update active AI provider and model IDs' })
  @ApiOkResponse({ type: AISettingsResponseDto })
  update(@Body() dto: UpdateAISettingsRequestDto) {
    return this.settings.update(dto);
  }
}
