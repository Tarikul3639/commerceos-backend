import { describe, expect, it } from 'vitest';
import { DocumentType } from '../../../infrastructure/database/generated/prisma/enums.js';
import { renderDocumentTemplate } from './document-template.js';

const snapshot = {
  documentNumber: 'DOC-20261129-ABC12345',
  orderNumber: 'ORD-20261129-000001',
  createdAt: '2026-11-29T10:00:00.000Z',
  customer: {
    name: 'Sample Customer',
    email: 'customer@example.com',
    phone: '+8801700000000',
  },
  shipping: {
    recipientName: 'Sample Customer',
    phone: '+8801700000000',
    address: 'Dhaka',
    country: 'Bangladesh',
  },
  items: [
    {
      name: 'Cotton Shirt',
      sku: 'SHIRT-001',
      variant: 'Blue / M',
      quantity: 2,
      unitPrice: '500.00',
      subtotal: '1000.00',
    },
  ],
  totals: {
    subtotal: '1000.00',
    discount: '0.00',
    promoDiscount: '0.00',
    shippingFee: '60.00',
    tax: '0.00',
    total: '1060.00',
  },
  payment: null,
  returnInfo: null,
};

describe('renderDocumentTemplate', () => {
  it('renders invoice prices and order totals', async () => {
    const html = await renderDocumentTemplate(DocumentType.INVOICE, snapshot);

    expect(html).toContain('Invoice');
    expect(html).toContain('৳1,000.00');
    expect(html).toContain('৳1,060.00');
    expect(html).toContain('Shipping');
  });

  it('renders each dedicated document template', async () => {
    expect(
      await renderDocumentTemplate(DocumentType.SHIPPING_LABEL, snapshot),
    ).toContain('Ship to');
    expect(
      await renderDocumentTemplate(DocumentType.DELIVERY_SLIP, snapshot),
    ).toContain('Delivery Slip');
    expect(
      await renderDocumentTemplate(DocumentType.PAYMENT_RECEIPT, {
        ...snapshot,
        payment: {
          amount: '1060.00',
          currency: 'BDT',
          method: 'CARD',
          provider: 'STRIPE',
          transactionId: 'txn_123',
          createdAt: snapshot.createdAt,
          type: 'PAYMENT',
        },
      }),
    ).toContain('Transaction details');
    expect(
      await renderDocumentTemplate(DocumentType.REFUND_RECEIPT, {
        ...snapshot,
        payment: {
          amount: '100.00',
          currency: 'BDT',
          method: 'CARD',
          provider: 'STRIPE',
          transactionId: 're_123',
          createdAt: snapshot.createdAt,
          type: 'REFUND',
        },
      }),
    ).toContain('Refund Receipt');
    expect(
      await renderDocumentTemplate(DocumentType.RETURN_SLIP, {
        ...snapshot,
        returnInfo: {
          returnNo: 'RET-001',
          reason: 'Wrong size',
          items: [{ name: 'Cotton Shirt', quantity: 1 }],
        },
      }),
    ).toContain('RET-001');
  });

  it('keeps prices out of packing slips', async () => {
    const html = await renderDocumentTemplate(
      DocumentType.PACKING_SLIP,
      snapshot,
    );

    expect(html).toContain('Packing Slip');
    expect(html).toContain('Cotton Shirt');
    expect(html).not.toContain('Unit price');
    expect(html).not.toContain('৳');
  });

  it('escapes customer-controlled text before inserting it into HTML', async () => {
    const html = await renderDocumentTemplate(DocumentType.INVOICE, {
      ...snapshot,
      customer: {
        ...snapshot.customer,
        name: '<script>alert("x")</script>',
      },
    });

    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>alert');
  });
});
