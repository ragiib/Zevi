import { describe, expect, it } from 'vitest';
import { DeliveryJobStatus, SubOrderStatus } from './enums';
import {
  assertDeliveryJobTransition,
  assertSubOrderTransition,
  canTransitionDeliveryJob,
  canTransitionSubOrder,
  DELIVERY_JOB_TRANSITIONS,
  InvalidStatusTransitionError,
  SUB_ORDER_TRANSITIONS,
} from './status-machines';

describe('status machines (ARCHITECTURE.md §7)', () => {
  it('validates the full sub-order allowed and forbidden transition matrix', () => {
    const allStatuses = Object.values(SubOrderStatus);
    const expectedAllowed: Record<SubOrderStatus, Set<SubOrderStatus>> = {
      PENDING_SHOP_ACCEPTANCE: new Set([
        SubOrderStatus.ACCEPTED,
        SubOrderStatus.REJECTED,
        SubOrderStatus.TIMED_OUT,
        SubOrderStatus.CANCELLED_BY_CUSTOMER,
        SubOrderStatus.CANCELLED_BY_ADMIN,
        SubOrderStatus.UNFULFILLABLE,
      ]),
      ACCEPTED: new Set([
        SubOrderStatus.PREPARING,
        SubOrderStatus.CANCELLED_BY_CUSTOMER,
        SubOrderStatus.CANCELLED_BY_SHOP,
        SubOrderStatus.CANCELLED_BY_ADMIN,
      ]),
      PREPARING: new Set([
        SubOrderStatus.READY,
        SubOrderStatus.CANCELLED_BY_CUSTOMER,
        SubOrderStatus.CANCELLED_BY_SHOP,
        SubOrderStatus.CANCELLED_BY_ADMIN,
      ]),
      READY: new Set([
        SubOrderStatus.AWAITING_RIDER,
        SubOrderStatus.OUT_FOR_DELIVERY,
        SubOrderStatus.CANCELLED_BY_CUSTOMER,
        SubOrderStatus.CANCELLED_BY_SHOP,
        SubOrderStatus.CANCELLED_BY_ADMIN,
      ]),
      AWAITING_RIDER: new Set([
        SubOrderStatus.RIDER_ASSIGNED,
        SubOrderStatus.OUT_FOR_DELIVERY,
        SubOrderStatus.CANCELLED_BY_CUSTOMER,
        SubOrderStatus.CANCELLED_BY_SHOP,
        SubOrderStatus.CANCELLED_BY_ADMIN,
      ]),
      RIDER_ASSIGNED: new Set([
        SubOrderStatus.OUT_FOR_DELIVERY,
        SubOrderStatus.CANCELLED_BY_CUSTOMER,
        SubOrderStatus.CANCELLED_BY_SHOP,
        SubOrderStatus.CANCELLED_BY_ADMIN,
      ]),
      OUT_FOR_DELIVERY: new Set([
        SubOrderStatus.DELIVERED,
        SubOrderStatus.DELIVERY_FAILED,
        SubOrderStatus.CANCELLED_BY_ADMIN,
      ]),
      DELIVERED: new Set(),
      REJECTED: new Set(),
      TIMED_OUT: new Set(),
      CANCELLED_BY_CUSTOMER: new Set(),
      CANCELLED_BY_SHOP: new Set(),
      CANCELLED_BY_ADMIN: new Set(),
      DELIVERY_FAILED: new Set(),
      UNFULFILLABLE: new Set(),
    };

    expect(Object.keys(SUB_ORDER_TRANSITIONS).sort()).toEqual([...allStatuses].sort());

    for (const from of allStatuses) {
      for (const to of allStatuses) {
        const isAllowed = expectedAllowed[from].has(to);
        expect(canTransitionSubOrder(from, to)).toBe(isAllowed);
        if (isAllowed) {
          expect(() => assertSubOrderTransition(from, to)).not.toThrow();
        } else {
          expect(() => assertSubOrderTransition(from, to)).toThrow(InvalidStatusTransitionError);
        }
      }
    }
  });

  it('validates the full delivery job allowed and forbidden transition matrix', () => {
    const allStatuses = Object.values(DeliveryJobStatus);
    const expectedAllowed: Record<DeliveryJobStatus, Set<DeliveryJobStatus>> = {
      OPEN: new Set([DeliveryJobStatus.ASSIGNED, DeliveryJobStatus.CANCELLED]),
      ASSIGNED: new Set([DeliveryJobStatus.PICKED_UP, DeliveryJobStatus.CANCELLED]),
      PICKED_UP: new Set([
        DeliveryJobStatus.DELIVERED,
        DeliveryJobStatus.FAILED,
        DeliveryJobStatus.CANCELLED,
      ]),
      DELIVERED: new Set(),
      FAILED: new Set([DeliveryJobStatus.RETURNED]),
      RETURNED: new Set(),
      CANCELLED: new Set(),
    };

    expect(Object.keys(DELIVERY_JOB_TRANSITIONS).sort()).toEqual([...allStatuses].sort());

    for (const from of allStatuses) {
      for (const to of allStatuses) {
        const isAllowed = expectedAllowed[from].has(to);
        expect(canTransitionDeliveryJob(from, to)).toBe(isAllowed);
        if (isAllowed) {
          expect(() => assertDeliveryJobTransition(from, to)).not.toThrow();
        } else {
          expect(() => assertDeliveryJobTransition(from, to)).toThrow(InvalidStatusTransitionError);
        }
      }
    }
  });
});
