/**
 * Integer-paise money utilities (BR-M1).
 *
 * All monetary amounts in TypeScript are represented as safe integer paise
 * (`1 INR = 100 paise`) and persisted in PostgreSQL as `BIGINT` (`_paise`).
 * Floating-point numbers and unsafe integers are rejected everywhere.
 */

const RUPEE_DECIMAL_PATTERN = /^([+-])?(\d+)(?:\.(\d{1,2}))?$/;

/**
 * Asserts that `value` is a finite safe integer paise amount.
 */
export function assertSafeIntegerPaise(value: number, label = 'amountPaise'): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`${label} must be a finite number`);
  }
  if (!Number.isInteger(value)) {
    throw new RangeError(`${label} must be an integer paise value (received float: ${value})`);
  }
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} exceeds safe integer bounds: ${value}`);
  }
  return value;
}

/**
 * Converts a rupee value (number or string with at most 2 decimal places) to integer paise.
 * Parses decimal digits directly to avoid IEEE-754 floating-point drift (e.g. 19.99 * 100).
 */
export function rupeesToPaise(rupees: number | string): number {
  let raw: string;
  if (typeof rupees === 'number') {
    if (!Number.isFinite(rupees)) {
      throw new RangeError(`rupees must be a finite number (received ${rupees})`);
    }
    raw = Object.is(rupees, -0) ? '0' : String(rupees);
  } else if (typeof rupees === 'string') {
    raw = rupees.trim();
  } else {
    throw new TypeError('rupees must be a number or string');
  }

  const match = RUPEE_DECIMAL_PATTERN.exec(raw);
  if (!match) {
    throw new RangeError(
      `Invalid rupee amount "${raw}": expected decimal with at most 2 decimal places`,
    );
  }

  const sign = match[1] === '-' ? -1n : 1n;
  const wholePart = BigInt(match[2] ?? '0');
  const fracRaw = match[3] ?? '';
  const fracPadded = fracRaw.padEnd(2, '0');
  const fracPart = BigInt(fracPadded);
  const paiseBigInt = sign * (wholePart * 100n + fracPart);

  if (
    paiseBigInt < BigInt(Number.MIN_SAFE_INTEGER) ||
    paiseBigInt > BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    throw new RangeError(`rupeesToPaise result exceeds safe integer bounds: ${raw}`);
  }

  const result = Number(paiseBigInt);
  return Object.is(result, -0) ? 0 : result;
}

/**
 * Formats integer paise in INR with Indian digit grouping (e.g. `12345650` -> `₹1,23,456.50`).
 */
export function paiseToDisplay(paise: number): string {
  assertSafeIntegerPaise(paise, 'paise');

  const isNegative = paise < 0;
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');

  const wholeStr = String(whole);
  let grouped: string;
  if (wholeStr.length <= 3) {
    grouped = wholeStr;
  } else {
    const lastThree = wholeStr.slice(-3);
    const rest = wholeStr.slice(0, -3);
    const restGrouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    grouped = `${restGrouped},${lastThree}`;
  }

  return `${isNegative ? '-' : ''}₹${grouped}.${frac}`;
}

/**
 * Sums integer paise amounts safely using BigInt internally to prevent intermediate overflow.
 */
export function addPaise(...amounts: number[]): number {
  let sum = 0n;
  for (let i = 0; i < amounts.length; i += 1) {
    const amount = amounts[i];
    if (amount === undefined) {
      continue;
    }
    assertSafeIntegerPaise(amount, `amounts[${i}]`);
    sum += BigInt(amount);
  }

  if (sum < BigInt(Number.MIN_SAFE_INTEGER) || sum > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`addPaise sum exceeds safe integer bounds: ${sum.toString()}`);
  }

  return Number(sum);
}

/**
 * Subtracts integer paise `b` from `a` safely.
 */
export function subtractPaise(a: number, b: number): number {
  assertSafeIntegerPaise(a, 'a');
  assertSafeIntegerPaise(b, 'b');
  return addPaise(a, -b);
}

/**
 * Multiplies integer paise by integer basis points (`1 bps = 0.01% = 1/10000`)
 * using round-half-up (half away from zero so reversing entries remain symmetric, BR-M1 / BR-M5).
 */
export function mulBps(amountPaise: number, bps: number): number {
  assertSafeIntegerPaise(amountPaise, 'amountPaise');
  assertSafeIntegerPaise(bps, 'bps');

  const product = BigInt(amountPaise) * BigInt(bps);
  if (product === 0n) {
    return 0;
  }

  const isNegative = product < 0n;
  const absProduct = isNegative ? -product : product;
  const roundedAbs = (absProduct + 5000n) / 10000n;
  const signed = isNegative ? -roundedAbs : roundedAbs;

  if (signed < BigInt(Number.MIN_SAFE_INTEGER) || signed > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`mulBps result exceeds safe integer bounds: ${signed.toString()}`);
  }

  const result = Number(signed);
  return Object.is(result, -0) ? 0 : result;
}
