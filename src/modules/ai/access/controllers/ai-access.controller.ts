import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Permissions } from '../../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../../infrastructure/database/generated/prisma/enums.js';
import { UpdateAIAccessPolicyDto } from '../dto/update-ai-access.dto.js';
import { AIAccessService } from '../services/ai-access.service.js';

@ApiTags('AI Access')
@ApiBearerAuth()
@Controller('settings/ai/access')
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
export class AIAccessController {
  constructor(private readonly access: AIAccessService) {}

  @Get()
  @Permissions(Permission.SETTING_READ)
  @ApiOperation({
    summary: 'Get AI access policies by actor type and staff role',
  })
  @ApiOkResponse()
  list() {
    return this.access.list();
  }

  @Patch()
  @Permissions(Permission.SETTING_UPDATE)
  @ApiOperation({ summary: 'Update AI access for an actor type or staff role' })
  @ApiOkResponse()
  update(@Body() dto: UpdateAIAccessPolicyDto) {
    return this.access.update(dto);
  }
}
