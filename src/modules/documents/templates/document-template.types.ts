export type TemplateSnapshot = {
  documentNumber: string;
  orderNumber: string;
  createdAt: string;
  customer: { name: string; email: string; phone: string | null };
  shipping: {
    recipientName: string | null;
    phone: string | null;
    address: string;
    country: string | null;
  };
  items: Array<{
    name: string;
    sku: string | null;
    variant: string | null;
    quantity: number;
    unitPrice: string;
    subtotal: string;
  }>;
  totals: {
    subtotal: string;
    discount: string;
    promoDiscount: string;
    shippingFee: string;
    tax: string;
    total: string;
  };
  payment?: {
    amount: string;
    currency: string;
    method: string;
    provider: string;
    transactionId: string | null;
    createdAt: string;
    type: string;
  } | null;
  returnInfo?: {
    returnNo: string;
    reason: string | null;
    items: Array<{ name: string; quantity: number }>;
  } | null;
};
