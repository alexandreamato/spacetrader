// =============================================================================
// Space Trader - TypeScript Port
// Utility Functions
// Ported from the original Palm OS C source code
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

// -----------------------------------------------------------------------------
// PRNG (Pseudo Random Number Generator)
// Uses Math.random() by default; seedable PRNG can be swapped in for
// deterministic replays.
// -----------------------------------------------------------------------------

/**
 * GetRandom(max) - returns an integer from 0 to max-1
 */
export function getRandom(max: number): number {
  return Math.floor(randomSource() * max);
}

let randomSource: () => number = Math.random;

/** Small deterministic PRNG (mulberry32) returning floats in [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Replace the random source (tests, replays). Pass Math.random to reset. */
export function setRandomSource(fn: () => number): void {
  randomSource = fn;
}

/** Run fn with a deterministic random source, then restore the previous one. */
export function withSeededRandom<T>(seed: number, fn: () => T): T {
  const previous = randomSource;
  randomSource = seededRandom(seed);
  try {
    return fn();
  } finally {
    randomSource = previous;
  }
}

// -----------------------------------------------------------------------------
// Math Helpers
// -----------------------------------------------------------------------------

/**
 * Square of a number (SQR macro from original source)
 */
export function sqr(a: number): number {
  return a * a;
}

/**
 * Integer square root as in Math.c sqrt(): rounds to the NEAREST integer
 * (ties go up), not down. Returns 0 for non-positive inputs.
 */
export function intSqrt(n: number): number {
  if (n <= 0) return 0;
  // Smallest i with i*i >= n
  let i = Math.floor(Math.sqrt(n));
  while (i * i < n) i++;
  while (i > 0 && (i - 1) * (i - 1) >= n) i--;
  if (i > 0 && i * i - n > n - (i - 1) * (i - 1)) i--;
  return i;
}

/**
 * Squared distance between two points (avoids the sqrt for comparisons).
 */
export function sqrDistance(x1: number, y1: number, x2: number, y2: number): number {
  return sqr(x1 - x2) + sqr(y1 - y2);
}

/**
 * Real (integer) distance between two solar systems.
 */
export function realDistance(x1: number, y1: number, x2: number, y2: number): number {
  return intSqrt(sqrDistance(x1, y1, x2, y2));
}

// -----------------------------------------------------------------------------
// Formatting
// -----------------------------------------------------------------------------

/**
 * Format a credit amount with locale-aware commas and the 'cr.' suffix.
 */
export function formatCredits(amount: number): string {
  return amount.toLocaleString() + ' cr.';
}

/**
 * Format a number with locale-aware commas.
 */
export function formatNumber(n: number): string {
  return n.toLocaleString();
}

// -----------------------------------------------------------------------------
// General Purpose
// -----------------------------------------------------------------------------

/**
 * Clamp a value between min and max (inclusive).
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
