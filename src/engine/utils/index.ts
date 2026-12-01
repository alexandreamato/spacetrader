// =============================================================================
// Space Trader - TypeScript Port
// Utility Functions
// Ported from the original Palm OS C source code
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
  return Math.floor(Math.random() * max);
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
 * Integer square root (used for distance calculations).
 * Returns floor(sqrt(n)), or 0 for negative inputs.
 */
export function intSqrt(n: number): number {
  if (n < 0) return 0;
  return Math.floor(Math.sqrt(n));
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
