import { z } from 'zod';

/**
 * Platform user roles (PRD §3, ARCHITECTURE.md §6).
 */
export const Role = {
  CUSTOMER: 'CUSTOMER',
  SHOP_OWNER: 'SHOP_OWNER',
  SHOP_STAFF: 'SHOP_STAFF',
  RIDER: 'RIDER',
  ADMIN: 'ADMIN',
} as const;
export type Role = (typeof Role)[keyof typeof Role];
export const RoleSchema = z.enum([
  Role.CUSTOMER,
  Role.SHOP_OWNER,
  Role.SHOP_STAFF,
  Role.RIDER,
  Role.ADMIN,
]);

/**
 * Admin sub-roles (PRD §3).
 */
export const AdminRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  CATALOG_PRICE_MANAGER: 'CATALOG_PRICE_MANAGER',
  ONBOARDING_VERIFICATION: 'ONBOARDING_VERIFICATION',
  CASH_FINANCE: 'CASH_FINANCE',
  SUPPORT: 'SUPPORT',
} as const;
export type AdminRole = (typeof AdminRole)[keyof typeof AdminRole];
export const AdminRoleSchema = z.enum([
  AdminRole.SUPER_ADMIN,
  AdminRole.CATALOG_PRICE_MANAGER,
  AdminRole.ONBOARDING_VERIFICATION,
  AdminRole.CASH_FINANCE,
  AdminRole.SUPPORT,
]);

/**
 * Sub-order lifecycle statuses (ARCHITECTURE.md §7).
 */
export const SubOrderStatus = {
  PENDING_SHOP_ACCEPTANCE: 'PENDING_SHOP_ACCEPTANCE',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  AWAITING_RIDER: 'AWAITING_RIDER',
  RIDER_ASSIGNED: 'RIDER_ASSIGNED',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  REJECTED: 'REJECTED',
  TIMED_OUT: 'TIMED_OUT',
  CANCELLED_BY_CUSTOMER: 'CANCELLED_BY_CUSTOMER',
  CANCELLED_BY_SHOP: 'CANCELLED_BY_SHOP',
  CANCELLED_BY_ADMIN: 'CANCELLED_BY_ADMIN',
  DELIVERY_FAILED: 'DELIVERY_FAILED',
  UNFULFILLABLE: 'UNFULFILLABLE',
} as const;
export type SubOrderStatus = (typeof SubOrderStatus)[keyof typeof SubOrderStatus];
export const SubOrderStatusSchema = z.enum([
  SubOrderStatus.PENDING_SHOP_ACCEPTANCE,
  SubOrderStatus.ACCEPTED,
  SubOrderStatus.PREPARING,
  SubOrderStatus.READY,
  SubOrderStatus.AWAITING_RIDER,
  SubOrderStatus.RIDER_ASSIGNED,
  SubOrderStatus.OUT_FOR_DELIVERY,
  SubOrderStatus.DELIVERED,
  SubOrderStatus.REJECTED,
  SubOrderStatus.TIMED_OUT,
  SubOrderStatus.CANCELLED_BY_CUSTOMER,
  SubOrderStatus.CANCELLED_BY_SHOP,
  SubOrderStatus.CANCELLED_BY_ADMIN,
  SubOrderStatus.DELIVERY_FAILED,
  SubOrderStatus.UNFULFILLABLE,
]);

/**
 * Delivery job lifecycle statuses (ARCHITECTURE.md §7).
 */
export const DeliveryJobStatus = {
  OPEN: 'OPEN',
  ASSIGNED: 'ASSIGNED',
  PICKED_UP: 'PICKED_UP',
  DELIVERED: 'DELIVERED',
  FAILED: 'FAILED',
  RETURNED: 'RETURNED',
  CANCELLED: 'CANCELLED',
} as const;
export type DeliveryJobStatus = (typeof DeliveryJobStatus)[keyof typeof DeliveryJobStatus];
export const DeliveryJobStatusSchema = z.enum([
  DeliveryJobStatus.OPEN,
  DeliveryJobStatus.ASSIGNED,
  DeliveryJobStatus.PICKED_UP,
  DeliveryJobStatus.DELIVERED,
  DeliveryJobStatus.FAILED,
  DeliveryJobStatus.RETURNED,
  DeliveryJobStatus.CANCELLED,
]);

/**
 * Shop listing states (BR-P1, PRD CAT-4).
 */
export const ListingStatus = {
  DRAFT: 'DRAFT',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  LIVE: 'LIVE',
  SUSPENDED: 'SUSPENDED',
  ARCHIVED: 'ARCHIVED',
} as const;
export type ListingStatus = (typeof ListingStatus)[keyof typeof ListingStatus];
export const ListingStatusSchema = z.enum([
  ListingStatus.DRAFT,
  ListingStatus.PENDING_APPROVAL,
  ListingStatus.LIVE,
  ListingStatus.SUSPENDED,
  ListingStatus.ARCHIVED,
]);

/**
 * Payment methods (PRD §4, AGENTS.md §9: COD only in v1; ONLINE disabled).
 */
export const PaymentMethod = {
  COD: 'COD',
  ONLINE: 'ONLINE',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];
export const PaymentMethodSchema = z.enum([PaymentMethod.COD, PaymentMethod.ONLINE]);

export const PAYMENT_METHOD_METADATA: Readonly<
  Record<PaymentMethod, { enabled: boolean; disabledReasonKey?: string }>
> = {
  [PaymentMethod.COD]: { enabled: true },
  [PaymentMethod.ONLINE]: {
    enabled: false,
    disabledReasonKey: 'common.onlinePaymentComingSoon',
  },
};

/**
 * Append-only ledger entry types (BR-M5).
 */
export const LedgerEntryType = {
  ITEM_SALE: 'ITEM_SALE',
  COMMISSION: 'COMMISSION',
  DELIVERY_FEE_RIDER: 'DELIVERY_FEE_RIDER',
  DELIVERY_FEE_SHOP: 'DELIVERY_FEE_SHOP',
  PLATFORM_ABSORBED_COST: 'PLATFORM_ABSORBED_COST',
  CASH_COLLECTED: 'CASH_COLLECTED',
  RIDER_DEPOSIT: 'RIDER_DEPOSIT',
  PAYOUT: 'PAYOUT',
  ADJUSTMENT: 'ADJUSTMENT',
  SHOP_DUE: 'SHOP_DUE',
} as const;
export type LedgerEntryType = (typeof LedgerEntryType)[keyof typeof LedgerEntryType];
export const LedgerEntryTypeSchema = z.enum([
  LedgerEntryType.ITEM_SALE,
  LedgerEntryType.COMMISSION,
  LedgerEntryType.DELIVERY_FEE_RIDER,
  LedgerEntryType.DELIVERY_FEE_SHOP,
  LedgerEntryType.PLATFORM_ABSORBED_COST,
  LedgerEntryType.CASH_COLLECTED,
  LedgerEntryType.RIDER_DEPOSIT,
  LedgerEntryType.PAYOUT,
  LedgerEntryType.ADJUSTMENT,
  LedgerEntryType.SHOP_DUE,
]);

/**
 * Resolved delivery mode for a sub-order (BR-D1).
 */
export const DeliveryMode = {
  SELF: 'SELF',
  PLATFORM: 'PLATFORM',
} as const;
export type DeliveryMode = (typeof DeliveryMode)[keyof typeof DeliveryMode];
export const DeliveryModeSchema = z.enum([DeliveryMode.SELF, DeliveryMode.PLATFORM]);

/**
 * Shop-configured delivery preference (BR-D1).
 */
export const ShopDeliveryPreference = {
  SELF: 'SELF',
  PLATFORM: 'PLATFORM',
  EITHER: 'EITHER',
} as const;
export type ShopDeliveryPreference =
  (typeof ShopDeliveryPreference)[keyof typeof ShopDeliveryPreference];
export const ShopDeliveryPreferenceSchema = z.enum([
  ShopDeliveryPreference.SELF,
  ShopDeliveryPreference.PLATFORM,
  ShopDeliveryPreference.EITHER,
]);

/**
 * Settings scope types.
 */
export const SettingScopeType = {
  GLOBAL: 'GLOBAL',
  CATEGORY: 'CATEGORY',
  SHOP: 'SHOP',
  SERVICE_AREA: 'SERVICE_AREA',
} as const;
export type SettingScopeType = (typeof SettingScopeType)[keyof typeof SettingScopeType];
export const SettingScopeTypeSchema = z.enum([
  SettingScopeType.GLOBAL,
  SettingScopeType.CATEGORY,
  SettingScopeType.SHOP,
  SettingScopeType.SERVICE_AREA,
]);

/**
 * Failed delivery reason codes (BR-D7).
 */
export const FailedDeliveryReason = {
  CUSTOMER_UNREACHABLE: 'CUSTOMER_UNREACHABLE',
  CUSTOMER_REFUSED: 'CUSTOMER_REFUSED',
  OUT_OF_AREA_OR_WRONG_ADDRESS: 'OUT_OF_AREA_OR_WRONG_ADDRESS',
  OTHER: 'OTHER',
} as const;
export type FailedDeliveryReason = (typeof FailedDeliveryReason)[keyof typeof FailedDeliveryReason];
export const FailedDeliveryReasonSchema = z.enum([
  FailedDeliveryReason.CUSTOMER_UNREACHABLE,
  FailedDeliveryReason.CUSTOMER_REFUSED,
  FailedDeliveryReason.OUT_OF_AREA_OR_WRONG_ADDRESS,
  FailedDeliveryReason.OTHER,
]);

/**
 * Shop rejection reason codes (BR-A5).
 * TODO(owner-decision): Confirm final list of shop rejection reason codes.
 */
export const ShopRejectionReason = {
  OUT_OF_STOCK: 'OUT_OF_STOCK',
  SHOP_CLOSING_SOON: 'SHOP_CLOSING_SOON',
  TOO_BUSY: 'TOO_BUSY',
  OTHER: 'OTHER',
} as const;
export type ShopRejectionReason = (typeof ShopRejectionReason)[keyof typeof ShopRejectionReason];
export const ShopRejectionReasonSchema = z.enum([
  ShopRejectionReason.OUT_OF_STOCK,
  ShopRejectionReason.SHOP_CLOSING_SOON,
  ShopRejectionReason.TOO_BUSY,
  ShopRejectionReason.OTHER,
]);

/**
 * Order/sub-order cancellation reason codes (BR-C).
 * TODO(owner-decision): Confirm final list of customer/shop/admin cancellation reason codes.
 */
export const CancellationReason = {
  CHANGED_MIND: 'CHANGED_MIND',
  ORDERED_BY_MISTAKE: 'ORDERED_BY_MISTAKE',
  DELIVERY_DELAYED: 'DELIVERY_DELAYED',
  SHOP_UNABLE_TO_FULFILL: 'SHOP_UNABLE_TO_FULFILL',
  RIDER_UNAVAILABLE: 'RIDER_UNAVAILABLE',
  ADMIN_INTERVENTION: 'ADMIN_INTERVENTION',
  OTHER: 'OTHER',
} as const;
export type CancellationReason = (typeof CancellationReason)[keyof typeof CancellationReason];
export const CancellationReasonSchema = z.enum([
  CancellationReason.CHANGED_MIND,
  CancellationReason.ORDERED_BY_MISTAKE,
  CancellationReason.DELIVERY_DELAYED,
  CancellationReason.SHOP_UNABLE_TO_FULFILL,
  CancellationReason.RIDER_UNAVAILABLE,
  CancellationReason.ADMIN_INTERVENTION,
  CancellationReason.OTHER,
]);

/**
 * Problem report types (BR-G).
 */
export const ProblemReportType = {
  WRONG_ITEM: 'WRONG_ITEM',
  MISSING_ITEM: 'MISSING_ITEM',
  DAMAGED_ITEM: 'DAMAGED_ITEM',
  OTHER: 'OTHER',
} as const;
export type ProblemReportType = (typeof ProblemReportType)[keyof typeof ProblemReportType];
export const ProblemReportTypeSchema = z.enum([
  ProblemReportType.WRONG_ITEM,
  ProblemReportType.MISSING_ITEM,
  ProblemReportType.DAMAGED_ITEM,
  ProblemReportType.OTHER,
]);

/**
 * Ledger adjustment reason codes (BR-M12).
 * TODO(owner-decision): Confirm final list of finance adjustment reason codes.
 */
export const AdjustmentReasonCode = {
  PROBLEM_REPORT_CREDIT: 'PROBLEM_REPORT_CREDIT',
  SHOP_COMPENSATION: 'SHOP_COMPENSATION',
  PENALTY_OR_FEE: 'PENALTY_OR_FEE',
  RECONCILIATION_CORRECTION: 'RECONCILIATION_CORRECTION',
  OTHER: 'OTHER',
} as const;
export type AdjustmentReasonCode = (typeof AdjustmentReasonCode)[keyof typeof AdjustmentReasonCode];
export const AdjustmentReasonCodeSchema = z.enum([
  AdjustmentReasonCode.PROBLEM_REPORT_CREDIT,
  AdjustmentReasonCode.SHOP_COMPENSATION,
  AdjustmentReasonCode.PENALTY_OR_FEE,
  AdjustmentReasonCode.RECONCILIATION_CORRECTION,
  AdjustmentReasonCode.OTHER,
]);
