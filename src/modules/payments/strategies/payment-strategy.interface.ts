/** Immutable line-item display and price snapshot passed to a payment provider. */
export interface CheckoutLineItem {
  name: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: string;
}
