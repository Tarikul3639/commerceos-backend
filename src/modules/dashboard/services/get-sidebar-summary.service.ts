import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

export interface SidebarSummary {
  users: number;
  employees: number;
  permissions: number;
  customers: number;
  products: number;
  categories: number;
  brands: number;
  sizeGuides: number;
  stock: number;
  stockReservations: number;
  purchases: number;
  purchaseReturns: number;
  suppliers: number;
  orders: number;
  returns: number;
  payments: number;
  carts: number;
  wishlists: number;
  banners: number;
  discounts: number;
  activityLogs: number;
  notifications: number;
  messages: number;
}

@Injectable()
export class GetSidebarSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string): Promise<SidebarSummary> {
    const now = new Date();
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Keep sidebar badges in one lightweight request instead of firing a query per menu item.
    const [
      users,
      employees,
      permissions,
      customers,
      products,
      categories,
      brands,
      sizeGuides,
      outOfStockProducts,
      activeReservations,
      pendingPurchases,
      pendingPurchaseReturns,
      suppliers,
      pendingOrders,
      pendingReturns,
      pendingPayments,
      activeCarts,
      wishlists,
      activeBanners,
      activeDiscounts,
      recentActivityLogs,
      unreadNotifications,
      failedMessages,
    ] = await Promise.all([
      this.prisma.user.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      this.prisma.user.count({
        where: { role: 'EMPLOYEE', status: 'ACTIVE', deletedAt: null },
      }),
      this.prisma.rolePermission.count(),
      this.prisma.customer.count({
        where: { status: 'ACTIVE', deletedAt: null },
      }),
      this.prisma.product.count({ where: { deletedAt: null } }),
      this.prisma.category.count({
        where: { isActive: true, deletedAt: null },
      }),
      this.prisma.brand.count({ where: { isActive: true, deletedAt: null } }),
      this.prisma.sizeGuide.count(),
      this.prisma.product
        .count({
          where: {
            deletedAt: null,
            variants: { none: { deletedAt: null } },
            stock: { lte: 0 },
          },
        })
        .then(async (variantlessOutOfStock) => {
          const variantOutOfStock = await this.prisma.productVariant.count({
            where: {
              deletedAt: null,
              isActive: true,
              stock: { lte: 0 },
              product: { deletedAt: null },
            },
          });
          return variantlessOutOfStock + variantOutOfStock;
        }),
      this.prisma.stockReservation.count({
        where: { status: 'ACTIVE', expiresAt: { gt: now } },
      }),
      this.prisma.purchase.count({ where: { status: 'PENDING' } }),
      this.prisma.purchaseReturn.count({ where: { status: 'PENDING' } }),
      this.prisma.supplier.count({
        where: { isActive: true, deletedAt: null },
      }),
      this.prisma.order.count({ where: { status: 'PENDING' } }),
      this.prisma.orderReturn.count({ where: { status: 'PENDING' } }),
      this.prisma.payment.count({
        where: { status: 'PENDING', type: 'PAYMENT' },
      }),
      this.prisma.cart.count({ where: { items: { some: {} } } }),
      this.prisma.wishlist.count({ where: { items: { some: {} } } }),
      this.prisma.banner.count({
        where: {
          isActive: true,
          OR: [{ startAt: null }, { startAt: { lte: now } }],
          AND: [{ OR: [{ endAt: null }, { endAt: { gte: now } }] }],
        },
      }),
      this.prisma.discount.count({
        where: {
          isActive: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
          ],
        },
      }),
      this.prisma.activityLog.count({
        where: { createdAt: { gte: last24Hours } },
      }),
      this.prisma.message.count({
        where: {
          channel: 'SYSTEM',
          recipientType: 'USER',
          recipientId: userId,
          deletedAt: null,
          status: { not: 'READ' },
        },
      }),
      this.prisma.message.count({
        where: { status: 'FAILED' },
      }),
    ]);

    return {
      users,
      employees,
      permissions,
      customers,
      products,
      categories,
      brands,
      sizeGuides,
      stock: outOfStockProducts,
      stockReservations: activeReservations,
      purchases: pendingPurchases,
      purchaseReturns: pendingPurchaseReturns,
      suppliers,
      orders: pendingOrders,
      returns: pendingReturns,
      payments: pendingPayments,
      carts: activeCarts,
      wishlists,
      banners: activeBanners,
      discounts: activeDiscounts,
      activityLogs: recentActivityLogs,
      notifications: unreadNotifications,
      messages: failedMessages,
    };
  }
}
