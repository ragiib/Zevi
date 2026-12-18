import { describe, expect, it } from 'vitest';
import { DeliveryJobStatus, SubOrderStatus } from '@zevi/shared';
import { bnMessages, DEFAULT_LOCALE, enMessages, t, type TranslationKey } from './index';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const key of Object.keys(obj).sort()) {
    const value = obj[key];
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys;
}

describe('i18n package', () => {
  it('has exact key parity between bn.json and en.json', () => {
    const bnKeys = collectLeafKeys(bnMessages as Record<string, unknown>);
    const enKeys = collectLeafKeys(enMessages as Record<string, unknown>);
    expect(bnKeys).toEqual(enKeys);
  });

  it('includes all required namespaces, statuses, error codes, and online-payment notice', () => {
    const requiredNamespaces = [
      'common',
      'auth',
      'errors',
      'order-status',
      'delivery-status',
      'shop',
      'rider',
      'admin',
      'notifications',
    ];
    for (const ns of requiredNamespaces) {
      expect(Object.keys(bnMessages)).toContain(ns);
      expect(Object.keys(enMessages)).toContain(ns);
    }

    for (const status of Object.values(SubOrderStatus)) {
      expect(Object.keys(bnMessages['order-status'])).toContain(status);
      expect(Object.keys(enMessages['order-status'])).toContain(status);
    }

    for (const status of Object.values(DeliveryJobStatus)) {
      expect(Object.keys(bnMessages['delivery-status'])).toContain(status);
      expect(Object.keys(enMessages['delivery-status'])).toContain(status);
    }

    expect(t('common.onlinePaymentComingSoon', undefined, 'en')).toContain('coming soon');
    expect(t('common.onlinePaymentComingSoon', undefined, 'bn')).toBe(
      bnMessages.common.onlinePaymentComingSoon,
    );
  });

  it('defaults to Bengali (bn) and supports switching to English (en) with ICU plurals', () => {
    expect(DEFAULT_LOCALE).toBe('bn');

    expect(t('order-status.DELIVERED')).toBe(bnMessages['order-status'].DELIVERED);
    expect(t('order-status.DELIVERED', undefined, 'en')).toBe('Delivered');

    expect(t('common.itemCount', { count: 0 }, 'en')).toBe('No items');
    expect(t('common.itemCount', { count: 1 }, 'en')).toBe('1 item');
    expect(t('common.itemCount', { count: 3 }, 'en')).toBe('3 items');

    expect(t('common.itemCount', { count: 0 }, 'bn')).toBe('কোনো পণ্য নেই');
    expect(t('common.itemCount', { count: 3 }, 'bn')).toBe('3টি পণ্য');
  });

  it('throws on unknown keys at runtime', () => {
    expect(() => t('errors.DOES_NOT_EXIST' as TranslationKey)).toThrow();
  });
});
