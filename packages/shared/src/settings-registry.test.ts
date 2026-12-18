import { describe, expect, it } from 'vitest';
import {
  isSettingKey,
  SETTING_KEYS,
  SETTINGS_REGISTRY,
  validateSettingValue,
  type SettingKey,
} from './settings-registry';

/**
 * Exhaustive list of settings and defaults from BUSINESS_RULES.md section 14.
 */
const EXPECTED_SECTION_14_DEFAULTS: Record<SettingKey, unknown> = {
  service_radius_km: 5.0,
  fee_bands: [
    { maxKm: 2.0, feePaise: 1500 },
    { maxKm: 4.0, feePaise: 2500 },
    { maxKm: 5.0, feePaise: 3500 },
  ],
  max_shops_per_quote: 2,
  max_shops_after_reassign: 3,
  min_split_saving_paise: 0,
  min_cart_value_paise: 10000,
  max_qty_per_item: 10,
  quote_valid_seconds: 600,
  travel_time_buffer: 1.5,
  platform_hours: { open: '07:00', close: '22:00', timezone: 'Asia/Kolkata' },
  shop_response_seconds: 300,
  alert_repeat_seconds: 30,
  shop_reminder_seconds: 120,
  heartbeat_stale_seconds: 90,
  push_ack_timeout_seconds: 60,
  absorb_cap_per_order_paise: 3000,
  customer_approval_seconds: 600,
  max_reassign_attempts: 3,
  rider_offer_radius_km: 6,
  rider_offer_rebroadcast_seconds: 120,
  rider_accept_timeout_seconds: 600,
  shop_fallback_seconds: 300,
  rider_max_active_jobs: 2,
  rider_cash_limit_paise: 300000,
  rider_cash_max_age_hours: 24,
  rider_fee_share_percent: 100,
  shop_fee_share_percent: 100,
  commission_bps_by_category: { defaultBps: 0, byCategory: {} },
  payout_min_paise: 10000,
  payout_second_approval_paise: 1000000,
  shop_due_alert_paise: 50000,
  adjustment_second_approval_paise: 50000,
  price_change_warning_percent: 25,
  price_request_sla_hours: 2,
  trust_levels: [
    { level: 0, minDeliveredOrders: 0, maxCartValuePaise: 50000, maxOpenOrders: 1 },
    { level: 1, minDeliveredOrders: 3, maxCartValuePaise: 100000, maxOpenOrders: 2 },
    { level: 2, minDeliveredOrders: 8, maxCartValuePaise: 200000, maxOpenOrders: 2 },
    { level: 3, minDeliveredOrders: 15, maxCartValuePaise: 500000, maxOpenOrders: 3 },
  ],
  late_cancel_hold_count: 3,
  late_cancel_hold_window_days: 30,
  failed_delivery_hold_count: 2,
  failed_delivery_hold_window_days: 30,
  rating_window_hours: 48,
  problem_report_window_hours: 24,
  phone_visibility_after_hours: 2,
  require_delivery_code: true,
  rider_cancel_compensation_paise: 0,
};

describe('settings registry (BUSINESS_RULES.md §14)', () => {
  it('contains every key from section 14 with its exact stated default', () => {
    const expectedKeys = Object.keys(EXPECTED_SECTION_14_DEFAULTS).sort();
    expect([...SETTING_KEYS].sort()).toEqual(expectedKeys);

    for (const key of expectedKeys as SettingKey[]) {
      const definition = SETTINGS_REGISTRY[key];
      expect(definition.key).toBe(key);
      expect(definition.defaultValue).toEqual(EXPECTED_SECTION_14_DEFAULTS[key]);
      expect(definition.description.length).toBeGreaterThan(0);
      expect(definition.unit.length).toBeGreaterThan(0);
      expect(validateSettingValue(key, definition.defaultValue)).toEqual(definition.defaultValue);
    }
  });

  it('rejects unknown keys and invalid setting values', () => {
    expect(isSettingKey('unknown_key')).toBe(false);
    expect(isSettingKey('service_radius_km')).toBe(true);

    expect(() => validateSettingValue('service_radius_km', -1)).toThrow();
    expect(() => validateSettingValue('min_cart_value_paise', 10.5)).toThrow();
    expect(() =>
      validateSettingValue('fee_bands', [
        { maxKm: 4, feePaise: 2500 },
        { maxKm: 2, feePaise: 1500 },
      ]),
    ).toThrow();
    expect(() =>
      validateSettingValue('platform_hours', {
        open: '22:00',
        close: '07:00',
        timezone: 'Asia/Kolkata',
      }),
    ).toThrow();
    expect(() =>
      validateSettingValue('trust_levels', [
        { level: 1, minDeliveredOrders: 0, maxCartValuePaise: 50000, maxOpenOrders: 1 },
      ]),
    ).toThrow();
    expect(() => validateSettingValue('require_delivery_code', 'true')).toThrow();
  });
});
