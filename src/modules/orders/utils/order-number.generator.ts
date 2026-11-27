import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';

/**
 * Generates the human-readable order number using the PostgreSQL sequence.
 * Prisma does not expose PostgreSQL sequences through its model API.
 */
export async function generateOrderNumber(
  tx: Prisma.TransactionClient,
): Promise<string> {
  const [result] = await tx.$queryRaw<{ value: bigint }[]>`
    SELECT nextval('order_number_seq') AS value
  `;

  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return 'ORD-' + date + '-' + String(result.value).padStart(6, '0');
}
