import { afterAll, describe, expect, it } from 'vitest';
import { DocumentType } from '../../infrastructure/database/generated/prisma/enums.js';
import { renderDocumentTemplate } from './templates/document-template.js';
import { PuppeteerPdfRendererService } from './services/puppeteer-pdf-renderer.service.js';

describe('Puppeteer document rendering smoke test', () => {
  const renderer = new PuppeteerPdfRendererService();

  afterAll(async () => {
    await renderer.onModuleDestroy();
  });

  it('renders a Handlebars document template into a PDF', async () => {
    const snapshot = {
      documentNumber: 'DOC-SMOKE-001',
      orderNumber: 'ORD-SMOKE-001',
      createdAt: '2026-11-29T10:00:00.000Z',
      customer: {
        name: 'PDF Smoke Test',
        email: 'smoke@example.com',
        phone: '+8801700000000',
      },
      shipping: {
        recipientName: 'PDF Smoke Test',
        phone: '+8801700000000',
        address: 'Dhaka',
        country: 'Bangladesh',
      },
      items: [
        {
          name: 'Sample Product',
          sku: 'SKU-001',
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
    const html = await renderDocumentTemplate(DocumentType.INVOICE, snapshot);
    const pdf = await renderer.render(html);

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1000);
  });
});
