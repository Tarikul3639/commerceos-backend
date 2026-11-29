import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CheckoutStatus,
  Prisma,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateMessageService } from '../../messaging/services/create-message.service.js';
import { MessageChannel } from '../../messaging/core/enums/message-channel.enum.js';
import { MessageType } from '../../messaging/core/enums/message-type.enum.js';
import { RecipientType } from '../../messaging/core/enums/recipient-type.enum.js';
import { CheckoutQueryDto } from '../dto/requests/checkout-query.dto.js';

@Injectable()
export class AdminCheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createMessage: CreateMessageService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Returns all-time operational metrics for abandoned checkout attempts.
   * Amounts are aggregated separately from real Orders and use the store currency.
   */
  async getSummary() {
    const abandonedWhere: Prisma.CheckoutWhereInput = {
      status: { in: [CheckoutStatus.EXPIRED, CheckoutStatus.CANCELLED] },
    };

    const [
      total,
      expired,
      cancelled,
      recoverySent,
      recoveryPending,
      abandonedValue,
    ] = await Promise.all([
      this.prisma.checkout.count({ where: abandonedWhere }),
      this.prisma.checkout.count({
        where: { status: CheckoutStatus.EXPIRED },
      }),
      this.prisma.checkout.count({
        where: { status: CheckoutStatus.CANCELLED },
      }),
      this.prisma.checkout.count({
        where: {
          ...abandonedWhere,
          recoveryEmailSentAt: { not: null },
        },
      }),
      this.prisma.checkout.count({
        where: {
          ...abandonedWhere,
          recoveryEmailSentAt: null,
        },
      }),
      this.prisma.checkout.aggregate({
        where: abandonedWhere,
        _sum: { total: true },
      }),
    ]);

    return {
      total,
      expired,
      cancelled,
      recoverySent,
      recoveryPending,
      abandonedValue: abandonedValue._sum.total?.toString() ?? '0',
      currency: 'BDT',
    };
  }

  /** Lists abandoned attempts separately from the real Orders collection. */
  async getAll(query: CheckoutQueryDto) {
    const page = Math.max(Number(query.page ?? 1), 1);
    const limit = Math.min(Math.max(Number(query.limit ?? 20), 1), 100);
    const search = query.search?.trim();

    const where: Prisma.CheckoutWhereInput = {
      status: query.status ?? {
        in: [CheckoutStatus.EXPIRED, CheckoutStatus.CANCELLED],
      },
      ...(search && {
        OR: [
          { id: { contains: search, mode: 'insensitive' } },
          { sessionId: { contains: search, mode: 'insensitive' } },
          { discountCode: { contains: search, mode: 'insensitive' } },
          { customer: { name: { contains: search, mode: 'insensitive' } } },
          { customer: { email: { contains: search, mode: 'insensitive' } } },
        ],
      }),
    };

    const [checkouts, total] = await Promise.all([
      this.prisma.checkout.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: { id: true, name: true, email: true, phone: true },
          },
          order: { select: { id: true, orderNumber: true } },
        },
      }),
      this.prisma.checkout.count({ where }),
    ]);

    return {
      data: checkouts.map((checkout) => ({
        ...checkout,
        subtotal: checkout.subtotal.toString(),
        promoDiscount: checkout.promoDiscount.toString(),
        discount: checkout.discount.toString(),
        shippingFee: checkout.shippingFee.toString(),
        tax: checkout.tax.toString(),
        total: checkout.total.toString(),
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Sends one recovery message for an abandoned checkout. The cart is retained,
   * so the link returns the customer to the storefront checkout flow.
   */
  async sendRecoveryEmail(id: string) {
    const checkout = await this.prisma.checkout.findFirst({
      where: {
        id,
        status: { in: [CheckoutStatus.EXPIRED, CheckoutStatus.CANCELLED] },
      },
      select: {
        id: true,
        recoveryEmailSentAt: true,
        customer: { select: { name: true, email: true } },
      },
    });
    if (!checkout) throw new NotFoundException('Abandoned checkout not found');
    if (checkout.recoveryEmailSentAt) {
      throw new ConflictException('A recovery email has already been sent');
    }

    const storefrontUrl = this.configService.get<string>('app.storefrontUrl');
    if (!storefrontUrl) {
      throw new ServiceUnavailableException('Storefront URL is not configured');
    }

    const claimedAt = new Date();
    const claimed = await this.prisma.checkout.updateMany({
      where: {
        id,
        status: { in: [CheckoutStatus.EXPIRED, CheckoutStatus.CANCELLED] },
        recoveryEmailSentAt: null,
      },
      data: { recoveryEmailSentAt: claimedAt },
    });
    if (!claimed.count) {
      throw new ConflictException('A recovery email is already being sent');
    }

    try {
      const recoveryUrl = new URL('/checkout', storefrontUrl);
      recoveryUrl.searchParams.set('recovery', checkout.id);
      const message = await this.createMessage.execute({
        channel: MessageChannel.EMAIL,
        type: MessageType.TRANSACTIONAL,
        recipient: {
          type: RecipientType.EXTERNAL,
          name: checkout.customer.name,
          email: checkout.customer.email,
        },
        templateKey: 'email.checkout.abandoned',
        templateVariables: {
          appName: this.configService.getOrThrow<string>('app.name'),
          year: new Date().getFullYear(),
          customerName: checkout.customer.name,
          recoveryUrl: recoveryUrl.toString(),
          checkoutId: checkout.id,
        },
        context: { entityType: 'CHECKOUT', entityId: checkout.id },
        idempotencyKey: `checkout-recovery:${checkout.id}`,
      });
      return { queued: true, messageId: message.id, queuedAt: claimedAt };
    } catch (error) {
      await this.prisma.checkout.updateMany({
        where: { id, recoveryEmailSentAt: claimedAt },
        data: { recoveryEmailSentAt: null },
      });
      throw error;
    }
  }

  async getById(id: string) {
    const checkout = await this.prisma.checkout.findUnique({
      where: { id },
      include: {
        customer: {
          select: { id: true, name: true, email: true, phone: true },
        },
        reservation: { include: { items: true } },
        order: { select: { id: true, orderNumber: true, status: true } },
        discountUsage: true,
      },
    });
    if (!checkout) throw new NotFoundException('Checkout not found');

    return {
      ...checkout,
      subtotal: checkout.subtotal.toString(),
      promoDiscount: checkout.promoDiscount.toString(),
      discount: checkout.discount.toString(),
      shippingFee: checkout.shippingFee.toString(),
      tax: checkout.tax.toString(),
      total: checkout.total.toString(),
      reservation: {
        ...checkout.reservation,
        items: checkout.reservation.items.map((item) => ({
          ...item,
          unitPrice: item.unitPrice.toString(),
        })),
      },
      discountUsage: checkout.discountUsage
        ? {
            ...checkout.discountUsage,
            amount: checkout.discountUsage.amount.toString(),
          }
        : null,
    };
  }
}
