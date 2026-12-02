import { Module } from '@nestjs/common';
import { MessagingModule } from '../../messaging/messaging.module.js';

import { StockController } from './controllers/stock.controller.js';

// Services
import { AdjustStockService } from './services/adjust-stock.service.js';
import { GetStockService } from './services/get-stock.service.js';
import { GetStocksService } from './services/get-stocks.service.js';
import { GetStockSummaryService } from './services/get-stock-summary.service.js';

@Module({
  imports: [MessagingModule],
  controllers: [StockController],

  providers: [
    AdjustStockService,
    GetStockService,
    GetStocksService,
    GetStockSummaryService,
  ],

  exports: [],
})
export class StockModule {}
