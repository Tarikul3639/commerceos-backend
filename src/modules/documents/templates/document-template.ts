import { readFile } from 'node:fs/promises';
import Handlebars from 'handlebars';
import { DocumentType } from '../../../infrastructure/database/generated/prisma/enums.js';
import type { TemplateSnapshot } from './document-template.types.js';

const templateFiles: Record<DocumentType, string> = {
  [DocumentType.INVOICE]: 'invoice.template.hbs',
  [DocumentType.PACKING_SLIP]: 'packing-slip.template.hbs',
  [DocumentType.SHIPPING_LABEL]: 'shipping-label.template.hbs',
  [DocumentType.DELIVERY_SLIP]: 'delivery-slip.template.hbs',
  [DocumentType.PAYMENT_RECEIPT]: 'payment-receipt.template.hbs',
  [DocumentType.REFUND_RECEIPT]: 'refund-receipt.template.hbs',
  [DocumentType.RETURN_SLIP]: 'return-slip.template.hbs',
};

const compiledTemplates = new Map<
  DocumentType,
  Promise<Handlebars.TemplateDelegate>
>();

Handlebars.registerHelper('money', (value: string | number) => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return '৳0.00';

  return `৳${amount.toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
});

async function getTemplate(
  type: DocumentType,
): Promise<Handlebars.TemplateDelegate> {
  const existing = compiledTemplates.get(type);
  if (existing) return existing;

  const filename = templateFiles[type];
  if (!filename) throw new Error(`Unsupported document type: ${type}`);

  const templatePromise = readFile(
    new URL(`./${filename}`, import.meta.url),
    'utf8',
  )
    .then((source) => Handlebars.compile(source, { strict: false }))
    .catch((error: unknown) => {
      compiledTemplates.delete(type);
      throw error;
    });

  compiledTemplates.set(type, templatePromise);
  return templatePromise;
}

/**
 * Render a dedicated Handlebars document template.
 * Handlebars escapes interpolated values by default to prevent HTML injection.
 */
export async function renderDocumentTemplate(
  type: DocumentType,
  snapshot: TemplateSnapshot,
): Promise<string> {
  const template = await getTemplate(type);
  return template(snapshot);
}
