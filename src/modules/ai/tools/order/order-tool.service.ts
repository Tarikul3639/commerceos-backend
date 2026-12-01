import { Injectable } from '@nestjs/common';
import { GetCustomerOrdersService } from '../../../orders/services/get-customer-orders.service.js';
import { CustomerOrderQueryDto } from '../../../orders/dto/requests/customer-order-query.dto.js';

@Injectable()
export class OrderToolService {
  constructor(private readonly getCustomerOrders: GetCustomerOrdersService) {}

  list(customerId: string, query: CustomerOrderQueryDto) {
    return this.getCustomerOrders.findAll(customerId, query);
  }

  getDetails(customerId: string, orderId: string) {
    return this.getCustomerOrders.findOne(customerId, orderId);
  }
}
