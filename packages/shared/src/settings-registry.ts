import { z } from 'zod';

/**
 * Typed Settings Registry containing every business setting and default
 * from BUSINESS_RULES.md section 14.
 */

export const FeeBandSchema = z.object({
  maxKm: z.number().positive(),
  feePaise: z.number().int().nonnegative(),
});
export type FeeBand = z.infer<typeof FeeBandSchema>;

export const FeeBandsSchema = z
  .array(FeeBandSchema)
  .min(1)
  .refine(
    (bands) => {
      for (let i = 1; i < bands.length; i += 1) {
        const prev = bands[i - 1];
        const curr = bands[i];
        if (prev && curr && curr.maxKm <= prev.maxKm) {
          return false;
        }
      }
      return true;
    },
    { message: 'fee_bands must be sorted by strictly ascending maxKm' },
  );

const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const PlatformHoursSchema = z
  .object({
    open: z.string().regex(TIME_HH_MM_REGEX, 'open must be HH:MM (24h)'),
    close: z.string().regex(TIME_HH_MM_REGEX, 'close must be HH:MM (24h)'),
    timezone: z.string().min(1),
  })
  .refine((val) => val.open < val.close, {
    message: 'platform_hours open must be earlier than close',
  });
export type PlatformHours = z.infer<typeof PlatformHoursSchema>;

export const CommissionBpsByCategorySchema = z.object({
  defaultBps: z.number().int().min(0).max(10000),
  byCategory: z.record(z.string().min(1), z.number().int().min(0).max(10000)),
});
export type CommissionBpsByCategory = z.infer<typeof CommissionBpsByCategorySchema>;

export const TrustLevelRuleSchema = z.object({
  level: z.number().int().min(0),
  minDeliveredOrders: z.number().int().min(0),
  maxCartValuePaise: z.number().int().nonnegative(),
  maxOpenOrders: z.number().int().min(1),
});
export type TrustLevelRule = z.infer<typeof TrustLevelRuleSchema>;

export const TrustLevelsSchema = z
  .array(TrustLevelRuleSchema)
  .min(1)
  .refine(
    (levels) => {
      for (let i = 0; i < levels.length; i += 1) {
        const entry = levels[i];
        if (!entry || entry.level !== i) {
          return false;
        }
        if (i > 0) {
          const prev = levels[i - 1];
          if (prev && entry.minDeliveredOrders <= prev.minDeliveredOrders) {
            return false;
          }
        }
      }
      return true;
    },
    { message: 'trust_levels must have sequential levels starting at 0 with ascending thresholds' },
  );

export interface SettingDefinition<S extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly key: string;
  readonly schema: S;
  readonly defaultValue: z.infer<S>;
  readonly unit: string;
  readonly min?: number;
  readonly max?: number;
  readonly description: string;
}

function defineSetting<S extends z.ZodTypeAny>(def: SettingDefinition<S>): SettingDefinition<S> {
  // Validate default value at module load time so registry drift fails immediately.
  def.schema.parse(def.defaultValue);
  return def;
}

export const SETTINGS_REGISTRY = {
  service_radius_km: defineSetting({
    key: 'service_radius_km',
    schema: z.number().min(0.5).max(50),
    defaultValue: 5.0,
    unit: 'km',
    min: 0.5,
    max: 50,
    description: 'Maximum road distance in km for shop eligibility (BR-Q1).',
  }),
  fee_bands: defineSetting({
    key: 'fee_bands',
    schema: FeeBandsSchema,
    defaultValue: [
      { maxKm: 2.0, feePaise: 1500 },
      { maxKm: 4.0, feePaise: 2500 },
      { maxKm: 5.0, feePaise: 3500 },
    ],
    unit: 'km:paise[]',
    description: 'Distance-based delivery fee bands in km and integer paise (BR-Q4).',
  }),
  max_shops_per_quote: defineSetting({
    key: 'max_shops_per_quote',
    schema: z.number().int().min(1).max(10),
    defaultValue: 2,
    unit: 'shops',
    min: 1,
    max: 10,
    description: 'Maximum number of shops in a single quote (BR-Q5).',
  }),
  max_shops_after_reassign: defineSetting({
    key: 'max_shops_after_reassign',
    schema: z.number().int().min(1).max(10),
    defaultValue: 3,
    unit: 'shops',
    min: 1,
    max: 10,
    description: 'Maximum active shops per order after reassignment (BR-R1).',
  }),
  min_split_saving_paise: defineSetting({
    key: 'min_split_saving_paise',
    schema: z.number().int().min(0).max(100000),
    defaultValue: 0,
    unit: 'paise',
    min: 0,
    max: 100000,
    description: 'Minimum total saving in paise required to prefer a split order (BR-Q6).',
  }),
  min_cart_value_paise: defineSetting({
    key: 'min_cart_value_paise',
    schema: z.number().int().min(0).max(1000000),
    defaultValue: 10000,
    unit: 'paise',
    min: 0,
    max: 1000000,
    description: 'Minimum cart item subtotal in paise (BR-Q9).',
  }),
  max_qty_per_item: defineSetting({
    key: 'max_qty_per_item',
    schema: z.number().int().min(1).max(100),
    defaultValue: 10,
    unit: 'units',
    min: 1,
    max: 100,
    description: 'Default maximum quantity per item per order (BR-Q2).',
  }),
  quote_valid_seconds: defineSetting({
    key: 'quote_valid_seconds',
    schema: z.number().int().min(30).max(3600),
    defaultValue: 600,
    unit: 'seconds',
    min: 30,
    max: 3600,
    description: 'Price-lock validity duration for a quote in seconds (BR-Q10).',
  }),
  travel_time_buffer: defineSetting({
    key: 'travel_time_buffer',
    schema: z.number().min(1.0).max(5.0),
    defaultValue: 1.5,
    unit: 'multiplier',
    min: 1.0,
    max: 5.0,
    description: 'Multiplier applied to map road travel time for delivery estimates (BR-Q11).',
  }),
  platform_hours: defineSetting({
    key: 'platform_hours',
    schema: PlatformHoursSchema,
    defaultValue: {
      open: '07:00',
      close: '22:00',
      timezone: 'Asia/Kolkata',
    },
    unit: 'hours',
    description: 'Platform daily operating window in local timezone (BR-Q1, PRD §5).',
  }),
  shop_response_seconds: defineSetting({
    key: 'shop_response_seconds',
    schema: z.number().int().min(30).max(1800),
    defaultValue: 300,
    unit: 'seconds',
    min: 30,
    max: 1800,
    description: 'Seconds a shop has to accept or reject a sub-order (BR-A1).',
  }),
  alert_repeat_seconds: defineSetting({
    key: 'alert_repeat_seconds',
    schema: z.number().int().min(5).max(300),
    defaultValue: 30,
    unit: 'seconds',
    min: 5,
    max: 300,
    description: 'Interval between repeating order push alerts to shops (BR-A1).',
  }),
  shop_reminder_seconds: defineSetting({
    key: 'shop_reminder_seconds',
    schema: z.number().int().min(10).max(600),
    defaultValue: 120,
    unit: 'seconds',
    min: 10,
    max: 600,
    description: 'Elapsed seconds before sending a stronger shop reminder (BR-A1).',
  }),
  heartbeat_stale_seconds: defineSetting({
    key: 'heartbeat_stale_seconds',
    schema: z.number().int().min(15).max(600),
    defaultValue: 90,
    unit: 'seconds',
    min: 15,
    max: 600,
    description: 'Seconds after last heartbeat before a shop is considered offline (BR-Q1).',
  }),
  push_ack_timeout_seconds: defineSetting({
    key: 'push_ack_timeout_seconds',
    schema: z.number().int().min(10).max(300),
    defaultValue: 60,
    unit: 'seconds',
    min: 10,
    max: 300,
    description: 'Seconds before unacknowledged order push flags a shop unreachable (BR-A6).',
  }),
  absorb_cap_per_order_paise: defineSetting({
    key: 'absorb_cap_per_order_paise',
    schema: z.number().int().min(0).max(500000),
    defaultValue: 3000,
    unit: 'paise',
    min: 0,
    max: 500000,
    description: 'Maximum cumulative price increase absorbed by platform per order (BR-R3).',
  }),
  customer_approval_seconds: defineSetting({
    key: 'customer_approval_seconds',
    schema: z.number().int().min(30).max(3600),
    defaultValue: 600,
    unit: 'seconds',
    min: 30,
    max: 3600,
    description: 'Seconds a customer has to approve a reassignment delta above cap (BR-R4).',
  }),
  max_reassign_attempts: defineSetting({
    key: 'max_reassign_attempts',
    schema: z.number().int().min(0).max(10),
    defaultValue: 3,
    unit: 'attempts',
    min: 0,
    max: 10,
    description: 'Maximum reassignment attempts per item group (BR-R5).',
  }),
  rider_offer_radius_km: defineSetting({
    key: 'rider_offer_radius_km',
    schema: z.number().min(0.5).max(50),
    defaultValue: 6,
    unit: 'km',
    min: 0.5,
    max: 50,
    description: 'Straight-line radius in km for broadcasting delivery jobs to riders (BR-D3).',
  }),
  rider_offer_rebroadcast_seconds: defineSetting({
    key: 'rider_offer_rebroadcast_seconds',
    schema: z.number().int().min(15).max(600),
    defaultValue: 120,
    unit: 'seconds',
    min: 15,
    max: 600,
    description: 'Interval between rider job offer rebroadcasts (BR-D3).',
  }),
  rider_accept_timeout_seconds: defineSetting({
    key: 'rider_accept_timeout_seconds',
    schema: z.number().int().min(30).max(3600),
    defaultValue: 600,
    unit: 'seconds',
    min: 30,
    max: 3600,
    description: 'Seconds before an unanswered rider job falls back to shop delivery (BR-D4).',
  }),
  shop_fallback_seconds: defineSetting({
    key: 'shop_fallback_seconds',
    schema: z.number().int().min(30).max(1800),
    defaultValue: 300,
    unit: 'seconds',
    min: 30,
    max: 1800,
    description: 'Seconds a shop has to answer a self-delivery fallback offer (BR-D4).',
  }),
  rider_max_active_jobs: defineSetting({
    key: 'rider_max_active_jobs',
    schema: z.number().int().min(1).max(10),
    defaultValue: 2,
    unit: 'jobs',
    min: 1,
    max: 10,
    description: 'Maximum concurrent active delivery jobs per rider (BR-D3).',
  }),
  rider_cash_limit_paise: defineSetting({
    key: 'rider_cash_limit_paise',
    schema: z.number().int().min(0).max(10000000),
    defaultValue: 300000,
    unit: 'paise',
    min: 0,
    max: 10000000,
    description: 'Outstanding COD cash limit in paise before blocking new COD offers (BR-M7).',
  }),
  rider_cash_max_age_hours: defineSetting({
    key: 'rider_cash_max_age_hours',
    schema: z.number().int().min(1).max(168),
    defaultValue: 24,
    unit: 'hours',
    min: 1,
    max: 168,
    description: 'Maximum age in hours for unconfirmed rider cash collections (BR-M7).',
  }),
  rider_fee_share_percent: defineSetting({
    key: 'rider_fee_share_percent',
    schema: z.number().int().min(0).max(100),
    defaultValue: 100,
    unit: 'percent',
    min: 0,
    max: 100,
    description: 'Percentage of delivery fee kept by the rider on platform deliveries (BR-M4).',
  }),
  shop_fee_share_percent: defineSetting({
    key: 'shop_fee_share_percent',
    schema: z.number().int().min(0).max(100),
    defaultValue: 100,
    unit: 'percent',
    min: 0,
    max: 100,
    description: 'Percentage of delivery fee kept by the shop on self-deliveries (BR-M4).',
  }),
  commission_bps_by_category: defineSetting({
    key: 'commission_bps_by_category',
    schema: CommissionBpsByCategorySchema,
    defaultValue: {
      defaultBps: 0,
      byCategory: {},
    },
    unit: 'bps',
    description: 'Default and per-category commission rate in basis points (BR-M3).',
  }),
  payout_min_paise: defineSetting({
    key: 'payout_min_paise',
    schema: z.number().int().min(0).max(1000000),
    defaultValue: 10000,
    unit: 'paise',
    min: 0,
    max: 1000000,
    description: 'Minimum net payable in paise to generate a daily shop payout (BR-M11).',
  }),
  payout_second_approval_paise: defineSetting({
    key: 'payout_second_approval_paise',
    schema: z.number().int().min(0).max(100000000),
    defaultValue: 1000000,
    unit: 'paise',
    min: 0,
    max: 100000000,
    description: 'Payout threshold in paise requiring a second finance approver (BR-M11).',
  }),
  shop_due_alert_paise: defineSetting({
    key: 'shop_due_alert_paise',
    schema: z.number().int().min(0).max(10000000),
    defaultValue: 50000,
    unit: 'paise',
    min: 0,
    max: 10000000,
    description: 'Unsettled shop dues threshold in paise that triggers an admin alert (BR-M10).',
  }),
  adjustment_second_approval_paise: defineSetting({
    key: 'adjustment_second_approval_paise',
    schema: z.number().int().min(0).max(10000000),
    defaultValue: 50000,
    unit: 'paise',
    min: 0,
    max: 10000000,
    description: 'Adjustment magnitude in paise requiring a second approver (BR-M12).',
  }),
  price_change_warning_percent: defineSetting({
    key: 'price_change_warning_percent',
    schema: z.number().int().min(0).max(500),
    defaultValue: 25,
    unit: 'percent',
    min: 0,
    max: 500,
    description: 'Percentage price change threshold that shows a warning to approvers (BR-P3).',
  }),
  price_request_sla_hours: defineSetting({
    key: 'price_request_sla_hours',
    schema: z.number().min(0.25).max(72),
    defaultValue: 2,
    unit: 'hours',
    min: 0.25,
    max: 72,
    description: 'SLA turnaround target in hours for price approval requests (BR-P4).',
  }),
  trust_levels: defineSetting({
    key: 'trust_levels',
    schema: TrustLevelsSchema,
    defaultValue: [
      { level: 0, minDeliveredOrders: 0, maxCartValuePaise: 50000, maxOpenOrders: 1 },
      { level: 1, minDeliveredOrders: 3, maxCartValuePaise: 100000, maxOpenOrders: 2 },
      { level: 2, minDeliveredOrders: 8, maxCartValuePaise: 200000, maxOpenOrders: 2 },
      { level: 3, minDeliveredOrders: 15, maxCartValuePaise: 500000, maxOpenOrders: 3 },
    ],
    unit: 'trust_tier[]',
    description: 'Customer COD trust level thresholds and order caps (BR-F).',
  }),
  late_cancel_hold_count: defineSetting({
    key: 'late_cancel_hold_count',
    schema: z.number().int().min(1).max(50),
    defaultValue: 3,
    unit: 'cancellations',
    min: 1,
    max: 50,
    description:
      'Late cancellations within the rolling window that trigger an account hold (BR-C).',
  }),
  late_cancel_hold_window_days: defineSetting({
    key: 'late_cancel_hold_window_days',
    schema: z.number().int().min(1).max(365),
    defaultValue: 30,
    unit: 'days',
    min: 1,
    max: 365,
    description: 'Rolling window in days for counting late cancellations (BR-C).',
  }),
  failed_delivery_hold_count: defineSetting({
    key: 'failed_delivery_hold_count',
    schema: z.number().int().min(1).max(50),
    defaultValue: 2,
    unit: 'failures',
    min: 1,
    max: 50,
    description: 'Failed deliveries within the rolling window that trigger an account hold (BR-F).',
  }),
  failed_delivery_hold_window_days: defineSetting({
    key: 'failed_delivery_hold_window_days',
    schema: z.number().int().min(1).max(365),
    defaultValue: 30,
    unit: 'days',
    min: 1,
    max: 365,
    description: 'Rolling window in days for counting failed deliveries (BR-F).',
  }),
  rating_window_hours: defineSetting({
    key: 'rating_window_hours',
    schema: z.number().int().min(1).max(720),
    defaultValue: 48,
    unit: 'hours',
    min: 1,
    max: 720,
    description: 'Hours after delivery during which a customer can submit a rating (BR-G).',
  }),
  problem_report_window_hours: defineSetting({
    key: 'problem_report_window_hours',
    schema: z.number().int().min(1).max(720),
    defaultValue: 24,
    unit: 'hours',
    min: 1,
    max: 720,
    description: 'Hours after delivery during which a customer can report a problem (BR-G).',
  }),
  phone_visibility_after_hours: defineSetting({
    key: 'phone_visibility_after_hours',
    schema: z.number().int().min(0).max(168),
    defaultValue: 2,
    unit: 'hours',
    min: 0,
    max: 168,
    description:
      'Hours after order completion that customer phone remains visible for disputes (BR-N).',
  }),
  require_delivery_code: defineSetting({
    key: 'require_delivery_code',
    schema: z.boolean(),
    defaultValue: true,
    unit: 'boolean',
    description: 'Whether a 4-digit delivery confirmation code is required at handover (BR-D6).',
  }),
  rider_cancel_compensation_paise: defineSetting({
    key: 'rider_cancel_compensation_paise',
    schema: z.number().int().min(0).max(100000),
    defaultValue: 0,
    unit: 'paise',
    min: 0,
    max: 100000,
    description:
      'Compensation in paise paid to rider on late customer cancellation after assignment (BR-C).',
  }),
} as const;

export type SettingsRegistry = typeof SETTINGS_REGISTRY;
export type SettingKey = keyof SettingsRegistry;
export type SettingValue<K extends SettingKey> = z.infer<SettingsRegistry[K]['schema']>;

export const SETTING_KEYS = Object.keys(SETTINGS_REGISTRY) as SettingKey[];

export function isSettingKey(key: string): key is SettingKey {
  return Object.prototype.hasOwnProperty.call(SETTINGS_REGISTRY, key);
}

export function validateSettingValue<K extends SettingKey>(
  key: K,
  value: unknown,
): SettingValue<K> {
  const entry = SETTINGS_REGISTRY[key];
  return entry.schema.parse(value) as SettingValue<K>;
}
