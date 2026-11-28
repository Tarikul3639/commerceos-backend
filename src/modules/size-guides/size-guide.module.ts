import { Module } from '@nestjs/common';

import { DatabaseModule } from '../../infrastructure/database/database.module.js';

import { AdminSizeGuidesController } from './controllers/admin-size-guides.controller.js';

import { CreateSizeGuideService } from './services/create-size-guide.service.js';
import { GetSizeGuidesService } from './services/get-size-guides.service.js';
import { GetSizeGuideDetailsService } from './services/get-size-guide-details.service.js';
import { UpdateSizeGuideService } from './services/update-size-guide.service.js';
import { DeleteSizeGuideService } from './services/delete-size-guide.service.js';
import { GetSizeGuidesSummaryService } from './services/get-size-guides-summary.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [AdminSizeGuidesController],
  providers: [
    CreateSizeGuideService,
    GetSizeGuidesService,
    GetSizeGuideDetailsService,
    UpdateSizeGuideService,
    DeleteSizeGuideService,
    GetSizeGuidesSummaryService,
  ],
  exports: [GetSizeGuidesService, GetSizeGuideDetailsService],
})
export class SizeGuideModule {}
