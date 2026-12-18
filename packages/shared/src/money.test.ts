import { describe, expect, it } from 'vitest';
import {
  addPaise,
  assertSafeIntegerPaise,
  mulBps,
  paiseToDisplay,
  rupeesToPaise,
  subtractPaise,
} from './money';

describe('money helpers (BR-M1)', () => {
  describe('assertSafeIntegerPaise', () => {
    it('accepts safe integers including zero and negatives', () => {
      expect(assertSafeIntegerPaise(0)).toBe(0);
      expect(assertSafeIntegerPaise(1500)).toBe(1500);
      expect(assertSafeIntegerPaise(-250)).toBe(-250);
    });

    it('rejects floats, NaN, Infinity, and unsafe integers', () => {
      expect(() => assertSafeIntegerPaise(10.5)).toThrow(RangeError);
      expect(() => assertSafeIntegerPaise(0.1)).toThrow(RangeError);
      expect(() => assertSafeIntegerPaise(Number.NaN)).toThrow(RangeError);
      expect(() => assertSafeIntegerPaise(Number.POSITIVE_INFINITY)).toThrow(RangeError);
      expect(() => assertSafeIntegerPaise(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
      expect(() => assertSafeIntegerPaise(Number.MIN_SAFE_INTEGER - 1)).toThrow(RangeError);
    });
  });

  describe('rupeesToPaise', () => {
    it('converts integer and decimal rupee amounts accurately without float drift', () => {
      expect(rupeesToPaise(0)).toBe(0);
      expect(rupeesToPaise(-0)).toBe(0);
      expect(rupeesToPaise(15)).toBe(1500);
      expect(rupeesToPaise(19.99)).toBe(1999);
      expect(rupeesToPaise(19.9)).toBe(1990);
      expect(rupeesToPaise('123.45')).toBe(12345);
      expect(rupeesToPaise('  100.5 ')).toBe(10050);
      expect(rupeesToPaise('-42.05')).toBe(-4205);
    });

    it('rejects >2 decimal places, invalid strings, and non-finite numbers', () => {
      expect(() => rupeesToPaise(10.123)).toThrow(RangeError);
      expect(() => rupeesToPaise('10.123')).toThrow(RangeError);
      expect(() => rupeesToPaise('abc')).toThrow(RangeError);
      expect(() => rupeesToPaise('')).toThrow(RangeError);
      expect(() => rupeesToPaise(Number.NaN)).toThrow(RangeError);
      expect(() => rupeesToPaise(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    });
  });

  describe('paiseToDisplay', () => {
    it('formats paise with rupee symbol and Indian digit grouping', () => {
      expect(paiseToDisplay(0)).toBe('₹0.00');
      expect(paiseToDisplay(5)).toBe('₹0.05');
      expect(paiseToDisplay(50)).toBe('₹0.50');
      expect(paiseToDisplay(1500)).toBe('₹15.00');
      expect(paiseToDisplay(12345)).toBe('₹123.45');
      expect(paiseToDisplay(123450)).toBe('₹1,234.50');
      expect(paiseToDisplay(12345650)).toBe('₹1,23,456.50');
      expect(paiseToDisplay(100000000)).toBe('₹10,00,000.00');
      expect(paiseToDisplay(-12345650)).toBe('-₹1,23,456.50');
    });

    it('rejects floats and unsafe integers', () => {
      expect(() => paiseToDisplay(12.3)).toThrow(RangeError);
      expect(() => paiseToDisplay(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
    });
  });

  describe('addPaise and subtractPaise', () => {
    it('adds and subtracts integer paise safely', () => {
      expect(addPaise()).toBe(0);
      expect(addPaise(1500, 2500, 3500)).toBe(7500);
      expect(addPaise(1000, -250)).toBe(750);
      expect(subtractPaise(43500, 43000)).toBe(500);
    });

    it('rejects floats and overflow past MAX_SAFE_INTEGER', () => {
      expect(() => addPaise(100, 0.5)).toThrow(RangeError);
      expect(() => addPaise(Number.MAX_SAFE_INTEGER, 1)).toThrow(RangeError);
      expect(() => subtractPaise(Number.MIN_SAFE_INTEGER, 1)).toThrow(RangeError);
    });
  });

  describe('mulBps (round-half-up)', () => {
    it('computes basis-point percentages accurately', () => {
      expect(mulBps(10000, 0)).toBe(0);
      expect(mulBps(0, 250)).toBe(0);
      expect(mulBps(10000, 10000)).toBe(10000);
      expect(mulBps(10000, 250)).toBe(250);
      expect(mulBps(20000, 150)).toBe(300);
    });

    it('applies exact round-half-up boundary rounding', () => {
      // 1 * 5000 / 10000 = 0.5 -> rounds up to 1
      expect(mulBps(1, 5000)).toBe(1);
      // 1 * 4999 / 10000 = 0.4999 -> rounds down to 0
      expect(mulBps(1, 4999)).toBe(0);
      // 3 * 5000 / 10000 = 1.5 -> rounds up to 2
      expect(mulBps(3, 5000)).toBe(2);
      // 3 * 4999 / 10000 = 1.4997 -> rounds down to 1
      expect(mulBps(3, 4999)).toBe(1);
      // 101 * 50 / 10000 = 0.505 -> 1
      expect(mulBps(101, 50)).toBe(1);
      // 99 * 50 / 10000 = 0.495 -> 0
      expect(mulBps(99, 50)).toBe(0);
    });

    it('handles negative reversing entries symmetrically and avoids intermediate overflow', () => {
      expect(mulBps(-1, 5000)).toBe(-1);
      expect(mulBps(-3, 5000)).toBe(-2);
      expect(mulBps(-1, 4999)).toBe(0);
      // Intermediate product > MAX_SAFE_INTEGER, final result within safe range
      expect(mulBps(1_000_000_000_000, 5000)).toBe(500_000_000_000);
    });

    it('rejects floats and unsafe integers', () => {
      expect(() => mulBps(100.5, 500)).toThrow(RangeError);
      expect(() => mulBps(100, 5.5)).toThrow(RangeError);
      expect(() => mulBps(Number.MAX_SAFE_INTEGER + 1, 1)).toThrow(RangeError);
    });
  });
});
