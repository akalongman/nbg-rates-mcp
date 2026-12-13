/**
 * Exact arithmetic on decimal numbers as reduced fractions of BigInt. A conversion is amount * rate / quantity,
 * whose exact value is a terminating decimal for a currency to GEL and a repeating one for a division by a rate;
 * both round half up correctly here, which a float product (1.5 * 2.6005 = 3.9007499999999995) does not.
 */
export interface Rational {
    readonly numerator: bigint;
    /** Always positive; the fraction is reduced. */
    readonly denominator: bigint;
}

/** The shortest representation of a finite double: optional sign, digits, optional fraction, optional exponent. */
const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i;

function gcd(a: bigint, b: bigint): bigint {
    let left = a < 0n ? -a : a;
    let right = b < 0n ? -b : b;
    while (right !== 0n) {
        [left, right] = [right, left % right];
    }
    return left;
}

function reduced(numerator: bigint, denominator: bigint): Rational {
    if (denominator === 0n) {
        throw new Error('division by zero');
    }
    const sign = denominator < 0n ? -1n : 1n;
    // Never 0: a gcd divides the denominator, which is not 0 here.
    const divisor = gcd(numerator, denominator);
    return { numerator: (sign * numerator) / divisor, denominator: (sign * denominator) / divisor };
}

function parts(value: number): { readonly sign: string; readonly digits: string; readonly scale: number } {
    if (!Number.isFinite(value)) {
        throw new Error(`not a finite number: ${value}`);
    }
    const match = DECIMAL.exec(String(value));
    if (match === null) {
        throw new Error(`unexpected number format: ${String(value)}`);
    }
    const [, sign = '', integer = '0', fraction = '', exponent = '0'] = match;
    // value = sign digits / 10^scale; a negative scale means trailing zeros.
    return { sign, digits: integer + fraction, scale: fraction.length - Number(exponent) };
}

export function decimalToRational(value: number): Rational {
    const { sign, digits, scale } = parts(value);
    const magnitude = BigInt(digits);
    const numerator = sign === '-' ? -magnitude : magnitude;
    return scale >= 0 ? reduced(numerator, 10n ** BigInt(scale)) : reduced(numerator * 10n ** BigInt(-scale), 1n);
}

export function fromInteger(value: number): Rational {
    if (!Number.isSafeInteger(value)) {
        throw new Error(`not a safe integer: ${value}`);
    }
    return { numerator: BigInt(value), denominator: 1n };
}

export function add(a: Rational, b: Rational): Rational {
    return reduced(a.numerator * b.denominator + b.numerator * a.denominator, a.denominator * b.denominator);
}

export function subtract(a: Rational, b: Rational): Rational {
    return reduced(a.numerator * b.denominator - b.numerator * a.denominator, a.denominator * b.denominator);
}

export function multiply(a: Rational, b: Rational): Rational {
    return reduced(a.numerator * b.numerator, a.denominator * b.denominator);
}

export function divide(a: Rational, b: Rational): Rational {
    return reduced(a.numerator * b.denominator, a.denominator * b.numerator);
}

/**
 * Half up, away from zero: 26.005 to 26.01 and -26.005 to -26.01. A value that rounds to nothing is 0, never -0.
 * The result is a number: up to 2^46 units (about 7e13 with two decimals) it is exactly the rounded decimal; above
 * that it is the nearest double.
 */
export function roundHalfUp(value: Rational, decimals: number): number {
    if (!Number.isInteger(decimals) || decimals < 0) {
        throw new Error(`decimals must be a non-negative integer, got ${decimals}`);
    }
    const scale = 10n ** BigInt(decimals);
    const negative = value.numerator < 0n;
    const magnitude = negative ? -value.numerator : value.numerator;
    const scaled = (magnitude * scale * 2n + value.denominator) / (2n * value.denominator);
    if (scaled === 0n) {
        return 0;
    }
    const digits = scaled.toString().padStart(decimals + 1, '0');
    const integer = digits.slice(0, digits.length - decimals);
    const fraction = digits.slice(digits.length - decimals);
    const text = decimals === 0 ? integer : `${integer}.${fraction}`;
    return Number(negative ? `-${text}` : text);
}

/** A double holds 53 significant bits, and its lowest bit is never worth less than 2^-1074. */
const MANTISSA_BITS = 53;
const LOWEST_EXPONENT = -1074;

function bitLength(value: bigint): number {
    return value.toString(2).length;
}

/** magnitude / (denominator * 2^exponent), rounded to an integer, a tie to the even one. */
function scaledQuotient(magnitude: bigint, denominator: bigint, exponent: number): bigint {
    const dividend = exponent < 0 ? magnitude << BigInt(-exponent) : magnitude;
    const divisor = exponent < 0 ? denominator : denominator << BigInt(exponent);
    const quotient = dividend / divisor;
    const twiceRemainder = 2n * (dividend % divisor);
    const roundsUp = twiceRemainder > divisor || (twiceRemainder === divisor && quotient % 2n === 1n);
    return roundsUp ? quotient + 1n : quotient;
}

/**
 * The double nearest to the value, a tie to the even one: the number its exact decimal would be read as, so 13021/10
 * is 1302.1 where the float product 500 * 2.6042 is 1302.1000000000001. Beyond the largest double it is Infinity
 * with the value's sign; a value that rounds to nothing is 0, never -0.
 */
export function toNumber(value: Rational): number {
    const negative = value.numerator < 0n;
    const magnitude = negative ? -value.numerator : value.numerator;
    // The value is mantissa * 2^exponent. This first exponent leaves the mantissa 53 or 54 bits.
    let exponent = Math.max(bitLength(magnitude) - bitLength(value.denominator) - MANTISSA_BITS, LOWEST_EXPONENT);
    let mantissa = scaledQuotient(magnitude, value.denominator, exponent);
    if (mantissa > 2n ** BigInt(MANTISSA_BITS)) {
        exponent += 1;
        mantissa = scaledQuotient(magnitude, value.denominator, exponent);
    }
    if (mantissa === 0n) {
        return 0;
    }
    // Both factors are exact doubles, and so is their product unless it is beyond the largest double.
    const result = Number(mantissa) * 2 ** exponent;
    return negative ? -result : result;
}
