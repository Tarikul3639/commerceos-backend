import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GetStoreProductDetailsService } from '../../../catalog/products/services/store/get-store-product-details.service.js';
import { AddCartItemService } from '../../../carts/services/add-cart-item.service.js';
import { ClearCartService } from '../../../carts/services/clear-cart.service.js';
import { GetCartService } from '../../../carts/services/get-cart.service.js';
import { RemoveCartItemService } from '../../../carts/services/remove-cart-item.service.js';
import { UpdateCartItemService } from '../../../carts/services/update-cart-item.service.js';
import { AddCartItemDto } from '../../../carts/dto/requests/add-cart-item.dto.js';
import { UpdateCartItemDto } from '../../../carts/dto/requests/update-cart-item.dto.js';

@Injectable()
export class CartToolService {
  constructor(
    private readonly getCart: GetCartService,
    private readonly addCartItem: AddCartItemService,
    private readonly updateCartItem: UpdateCartItemService,
    private readonly removeCartItem: RemoveCartItemService,
    private readonly getProductDetails: GetStoreProductDetailsService,
    private readonly clearCart: ClearCartService,
  ) {}

  get(customerId: string) {
    return this.getCart.execute(customerId);
  }

  async add(customerId: string, input: AddCartItemDto) {
    // Resolve through the published storefront read use case before allowing
    // an AI-supplied product ID to reach the cart mutation service.
    await this.getProductDetails.execute(input.productId);
    return this.addCartItem.execute(customerId, input);
  }

  async update(
    customerId: string,
    cartItemId: string,
    input: UpdateCartItemDto,
  ) {
    const cart = await this.getCart.execute(customerId);
    const item = cart.items.find((cartItem) => cartItem.id === cartItemId);

    if (!item) throw new NotFoundException('Cart item not found');
    if (input.quantity > item.stock) {
      throw new BadRequestException(
        `Only ${item.stock} item(s) are currently available`,
      );
    }

    return this.updateCartItem.execute(customerId, cartItemId, input);
  }

  remove(customerId: string, cartItemId: string) {
    return this.removeCartItem.execute(customerId, cartItemId);
  }

  clear(customerId: string) {
    return this.clearCart.execute(customerId);
  }
}
