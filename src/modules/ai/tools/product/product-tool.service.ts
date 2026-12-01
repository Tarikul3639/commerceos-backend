import { Injectable } from '@nestjs/common';
import { GetStoreProductDetailsService } from '../../../catalog/products/services/store/get-store-product-details.service.js';
import { GetStoreProductsService } from '../../../catalog/products/services/store/get-store-products.service.js';
import { ProductQueryDto } from '../../../catalog/products/dto/requests/product-query.dto.js';

@Injectable()
export class ProductToolService {
  constructor(
    private readonly getProducts: GetStoreProductsService,
    private readonly getProductDetails: GetStoreProductDetailsService,
  ) {}

  search(query: ProductQueryDto) {
    return this.getProducts.execute(query);
  }

  getDetails(productId: string) {
    return this.getProductDetails.execute(productId);
  }
}
