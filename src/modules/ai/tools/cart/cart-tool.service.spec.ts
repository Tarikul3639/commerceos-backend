import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CartToolService } from './cart-tool.service.js';

describe('CartToolService', () => {
  const createService = () => {
    const cart = {
      items: [{ id: 'cart-item-1', stock: 4 }],
    };
    const getCart = { execute: vi.fn().mockResolvedValue(cart) };
    const addCartItem = { execute: vi.fn().mockResolvedValue({ items: [] }) };
    const updateCartItem = {
      execute: vi.fn().mockResolvedValue({ items: [] }),
    };
    const removeCartItem = {
      execute: vi.fn().mockResolvedValue({ items: [] }),
    };
    const getProductDetails = {
      execute: vi.fn().mockResolvedValue({ id: 'product-1' }),
    };
    const clearCart = { execute: vi.fn().mockResolvedValue(undefined) };

    return {
      service: new CartToolService(
        getCart as never,
        addCartItem as never,
        updateCartItem as never,
        removeCartItem as never,
        getProductDetails as never,
        clearCart as never,
      ),
      getCart,
      addCartItem,
      updateCartItem,
      getProductDetails,
      clearCart,
    };
  };

  it('validates the product through the published storefront use case before adding it', async () => {
    const { service, addCartItem, getProductDetails } = createService();
    const input = { productId: 'product-1', quantity: 2 };

    await service.add('customer-1', input);

    expect(getProductDetails.execute).toHaveBeenCalledWith('product-1');
    expect(addCartItem.execute).toHaveBeenCalledWith('customer-1', input);
  });

  it('does not add a product that is unavailable on the storefront', async () => {
    const { service, addCartItem, getProductDetails } = createService();
    getProductDetails.execute.mockRejectedValue(new NotFoundException());

    await expect(
      service.add('customer-1', { productId: 'draft-product', quantity: 1 }),
    ).rejects.toThrow(NotFoundException);
    expect(addCartItem.execute).not.toHaveBeenCalled();
  });

  it('rejects cart quantity updates above the current stock', async () => {
    const { service, updateCartItem } = createService();

    await expect(
      service.update('customer-1', 'cart-item-1', { quantity: 5 }),
    ).rejects.toThrow(BadRequestException);
    expect(updateCartItem.execute).not.toHaveBeenCalled();
  });

  it('rejects updates for cart items outside the customer cart', async () => {
    const { service, updateCartItem } = createService();

    await expect(
      service.update('customer-1', 'foreign-item', { quantity: 1 }),
    ).rejects.toThrow(NotFoundException);
    expect(updateCartItem.execute).not.toHaveBeenCalled();
  });
});
