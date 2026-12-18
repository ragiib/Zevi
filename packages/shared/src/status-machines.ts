import { DeliveryJobStatus, SubOrderStatus } from './enums';

/**
 * Allowed transitions for sub-orders (ARCHITECTURE.md §7, BR-A, BR-C, BR-D).
 */
export const SUB_ORDER_TRANSITIONS: Readonly<Record<SubOrderStatus, readonly SubOrderStatus[]>> = {
  [SubOrderStatus.PENDING_SHOP_ACCEPTANCE]: [
    SubOrderStatus.ACCEPTED,
    SubOrderStatus.REJECTED,
    SubOrderStatus.TIMED_OUT,
    SubOrderStatus.CANCELLED_BY_CUSTOMER,
    SubOrderStatus.CANCELLED_BY_ADMIN,
    SubOrderStatus.UNFULFILLABLE,
  ],
  [SubOrderStatus.ACCEPTED]: [
    SubOrderStatus.PREPARING,
    SubOrderStatus.CANCELLED_BY_CUSTOMER,
    SubOrderStatus.CANCELLED_BY_SHOP,
    SubOrderStatus.CANCELLED_BY_ADMIN,
  ],
  [SubOrderStatus.PREPARING]: [
    SubOrderStatus.READY,
    SubOrderStatus.CANCELLED_BY_CUSTOMER,
    SubOrderStatus.CANCELLED_BY_SHOP,
    SubOrderStatus.CANCELLED_BY_ADMIN,
  ],
  [SubOrderStatus.READY]: [
    SubOrderStatus.AWAITING_RIDER,
    SubOrderStatus.OUT_FOR_DELIVERY,
    SubOrderStatus.CANCELLED_BY_CUSTOMER,
    SubOrderStatus.CANCELLED_BY_SHOP,
    SubOrderStatus.CANCELLED_BY_ADMIN,
  ],
  [SubOrderStatus.AWAITING_RIDER]: [
    SubOrderStatus.RIDER_ASSIGNED,
    SubOrderStatus.OUT_FOR_DELIVERY,
    SubOrderStatus.CANCELLED_BY_CUSTOMER,
    SubOrderStatus.CANCELLED_BY_SHOP,
    SubOrderStatus.CANCELLED_BY_ADMIN,
  ],
  [SubOrderStatus.RIDER_ASSIGNED]: [
    SubOrderStatus.OUT_FOR_DELIVERY,
    SubOrderStatus.CANCELLED_BY_CUSTOMER,
    SubOrderStatus.CANCELLED_BY_SHOP,
    SubOrderStatus.CANCELLED_BY_ADMIN,
  ],
  [SubOrderStatus.OUT_FOR_DELIVERY]: [
    SubOrderStatus.DELIVERED,
    SubOrderStatus.DELIVERY_FAILED,
    SubOrderStatus.CANCELLED_BY_ADMIN,
  ],
  [SubOrderStatus.DELIVERED]: [],
  [SubOrderStatus.REJECTED]: [],
  [SubOrderStatus.TIMED_OUT]: [],
  [SubOrderStatus.CANCELLED_BY_CUSTOMER]: [],
  [SubOrderStatus.CANCELLED_BY_SHOP]: [],
  [SubOrderStatus.CANCELLED_BY_ADMIN]: [],
  [SubOrderStatus.DELIVERY_FAILED]: [],
  [SubOrderStatus.UNFULFILLABLE]: [],
};

/**
 * Allowed transitions for delivery jobs (ARCHITECTURE.md §7, BR-D3 to BR-D7).
 */
export const DELIVERY_JOB_TRANSITIONS: Readonly<
  Record<DeliveryJobStatus, readonly DeliveryJobStatus[]>
> = {
  [DeliveryJobStatus.OPEN]: [DeliveryJobStatus.ASSIGNED, DeliveryJobStatus.CANCELLED],
  [DeliveryJobStatus.ASSIGNED]: [DeliveryJobStatus.PICKED_UP, DeliveryJobStatus.CANCELLED],
  [DeliveryJobStatus.PICKED_UP]: [
    DeliveryJobStatus.DELIVERED,
    DeliveryJobStatus.FAILED,
    DeliveryJobStatus.CANCELLED,
  ],
  [DeliveryJobStatus.DELIVERED]: [],
  [DeliveryJobStatus.FAILED]: [DeliveryJobStatus.RETURNED],
  [DeliveryJobStatus.RETURNED]: [],
  [DeliveryJobStatus.CANCELLED]: [],
};

export class InvalidStatusTransitionError extends Error {
  public readonly entity: string;
  public readonly from: string;
  public readonly to: string;

  constructor(entity: string, from: string, to: string) {
    super(`Invalid ${entity} transition from ${from} to ${to}`);
    this.name = 'InvalidStatusTransitionError';
    this.entity = entity;
    this.from = from;
    this.to = to;
  }
}

export function canTransition<S extends string>(
  table: Readonly<Record<S, readonly S[]>>,
  from: S,
  to: S,
): boolean {
  const allowed = table[from];
  return allowed.includes(to);
}

export function assertTransition<S extends string>(
  table: Readonly<Record<S, readonly S[]>>,
  from: S,
  to: S,
  entity = 'entity',
): void {
  if (!canTransition(table, from, to)) {
    throw new InvalidStatusTransitionError(entity, from, to);
  }
}

export function canTransitionSubOrder(from: SubOrderStatus, to: SubOrderStatus): boolean {
  return canTransition(SUB_ORDER_TRANSITIONS, from, to);
}

export function assertSubOrderTransition(from: SubOrderStatus, to: SubOrderStatus): void {
  assertTransition(SUB_ORDER_TRANSITIONS, from, to, 'sub_order');
}

export function canTransitionDeliveryJob(from: DeliveryJobStatus, to: DeliveryJobStatus): boolean {
  return canTransition(DELIVERY_JOB_TRANSITIONS, from, to);
}

export function assertDeliveryJobTransition(from: DeliveryJobStatus, to: DeliveryJobStatus): void {
  assertTransition(DELIVERY_JOB_TRANSITIONS, from, to, 'delivery_job');
}
