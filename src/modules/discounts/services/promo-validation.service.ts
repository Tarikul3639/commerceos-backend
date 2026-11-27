import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { getEffectiveProductPrice } from '../../catalog/products/utils/effective-product-price.util.js';

@Injectable()
export class PromoValidationService {
  constructor(private readonly prisma: PrismaService) {}

  async validate(customerId: string, rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    const now = new Date();

    const [customer, cart] = await Promise.all([
      this.prisma.customer.findFirst({
        where: { id: customerId, status: 'ACTIVE', deletedAt: null },
        select: { id: true },
      }),
      this.prisma.cart.findUnique({
        where: { customerId },
        include: {
          items: {
            include: {
              product: {
                include: { productDiscount: true },
              },
            },
          },
        },
      }),
    ]);

    if (!customer) throw new NotFoundException('Customer not found');
    if (!cart?.items.length)
      throw new BadRequestException('Your cart is empty');

    const discount = await this.prisma.discount.findUnique({
      where: { code },
      include: { eligibleCustomers: { select: { customerId: true } } },
    });

    if (!discount || !discount.isActive) {
      throw new BadRequestException('This promo code is invalid or inactive');
    }
    if (discount.startsAt && discount.startsAt > now) {
      throw new BadRequestException('This promo code is not active yet');
    }
    if (discount.endsAt && discount.endsAt < now) {
      throw new BadRequestException('This promo code has expired');
    }

    if (
      discount.eligibleCustomers.length > 0 &&
      !discount.eligibleCustomers.some(
        (entry) => entry.customerId === customerId,
      )
    ) {
      throw new BadRequestException(
        'This promo code is not available for your account',
      );
    }

    const [globalUsage, customerUsage] = await Promise.all([
      this.prisma.discountUsage.count({ where: { discountId: discount.id } }),
      this.prisma.discountUsage.count({
        where: { discountId: discount.id, customerId },
      }),
    ]);

    if (discount.usageLimit !== null && globalUsage >= discount.usageLimit) {
      throw new BadRequestException(
        'This promo code usage limit has been reached',
      );
    }
    if (customerUsage > 0) {
      throw new BadRequestException('You have already used this promo code');
    }

    let subtotal = new Prisma.Decimal(0);
    const lines = cart.items.map((item) => {
      if (item.product.deletedAt || item.product.status !== 'PUBLISHED') {
        throw new BadRequestException(
          'Your cart contains an unavailable product',
        );
      }

      const unitPrice = getEffectiveProductPrice(
        item.product.sellingPrice,
        item.product.productDiscount,
        now,
      );
      const lineTotal = unitPrice.mul(item.quantity);
      subtotal = subtotal.plus(lineTotal);
      return {
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: unitPrice.toFixed(2),
        subtotal: lineTotal.toFixed(2),
      };
    });

    if (subtotal.lessThan(discount.minOrderAmount)) {
      throw new BadRequestException(
        `Minimum order amount is ${discount.minOrderAmount.toFixed(2)}`,
      );
    }

    let promoAmount =
      discount.type === 'PERCENTAGE'
        ? subtotal.mul(discount.value).div(100)
        : discount.value;

    if (
      discount.maxDiscountAmount &&
      promoAmount.greaterThan(discount.maxDiscountAmount)
    ) {
      promoAmount = discount.maxDiscountAmount;
    }
    if (promoAmount.greaterThan(subtotal)) promoAmount = subtotal;

    return {
      valid: true,
      code: discount.code,
      description: discount.description,
      type: discount.type,
      value: discount.value.toString(),
      subtotal: subtotal.toFixed(2),
      productDiscountedSubtotal: subtotal.toFixed(2),
      promoDiscount: promoAmount.toFixed(2),
      total: subtotal.minus(promoAmount).toFixed(2),
      currency: 'BDT',
      items: lines,
      message: 'Promo code applied successfully',
    };
  }
}
