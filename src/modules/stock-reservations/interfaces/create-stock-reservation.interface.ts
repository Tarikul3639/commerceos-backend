export interface CreateStockReservationInput {
  customerId: string;
  items: Array<{
    productId: string;
    variantId?: string | null;
    quantity: number;
  }>;
  expiresInMinutes?: number;
}
