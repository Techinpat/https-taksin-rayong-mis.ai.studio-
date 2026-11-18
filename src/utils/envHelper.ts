/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Environment Variable Parser with Safe "none" / Empty Handling for Cloud Run
 */

const UNSET_TOKENS = new Set(['', 'none', 'null', 'undefined', 'n/a', 'na', '-', 'disabled', 'off']);

/**
 * Returns true if the raw environment variable value is missing, blank, or a sentinel like "none".
 */
export function isEnvUnset(raw: string | undefined): boolean {
  if (raw === undefined || raw === null) return true;
  return UNSET_TOKENS.has(raw.trim().toLowerCase());
}

/**
 * Returns true if an env var was explicitly provided in process.env AND set to "none" / "false" / "0" / "off" / "disabled" / "".
 */
export function isEnvExplicitlyDisabled(key: string): boolean {
  const raw = process.env[key];
  if (raw === undefined) return false;
  const normalized = raw.trim().toLowerCase();
  return (
    normalized === '' ||
    normalized === 'none' ||
    normalized === 'false' ||
    normalized === '0' ||
    normalized === 'no' ||
    normalized === 'off' ||
    normalized === 'disabled'
  );
}

/**
 * Reads an env var string, returning undefined if unset, blank, or "none" (case-insensitive).
 */
export function getEnvString(key: string): string | undefined {
  const raw = process.env[key];
  if (isEnvUnset(raw)) return undefined;
  return raw!.trim();
}

/**
 * Reads an env var string or falls back cleanly when missing, blank, or "none".
 */
export function getEnvStringOrDefault(key: string, fallback: string): string {
  return getEnvString(key) ?? fallback;
}

/**
 * Reads a numeric env var safely; returns fallback if missing, "none", NaN, or out of range.
 */
export function getEnvNumber(
  key: string,
  fallback: number,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY
): number {
  const val = getEnvString(key);
  if (val === undefined) return fallback;
  const parsed = Number(val);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return Math.trunc(parsed);
}

/**
 * Reads an optional numeric env var; returns undefined if unset, "none", or invalid.
 */
export function getEnvOptionalNumber(key: string): number | undefined {
  const raw = process.env[key];
  if (isEnvUnset(raw)) return undefined;
  const parsed = Number(raw!.trim());
  return Number.isFinite(parsed) ? Math.trunc(parsed) : undefined;
}

/**
 * Reads a boolean env var safely.
 * - If key is undefined: returns fallback.
 * - If key is "none", "false", "0", "no", "off", "disabled", or "": returns false.
 * - If key is "true", "1", "yes", "on", "enabled": returns true.
 */
export function getEnvBoolean(key: string, fallback: boolean): boolean {
  const raw = process.env[key];
  if (raw === undefined) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (['true', '1', 'yes', 'on', 'enabled'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off', 'disabled', 'none', 'null', 'undefined', ''].includes(normalized)) {
    return false;
  }
  return fallback;
}

/**
 * Reads a comma-separated list from an env var.
 * - If key is undefined: returns fallback.
 * - If key is "none" or empty: returns [] (explicitly skipped).
 */
export function getEnvList(key: string, fallback: string[]): string[] {
  const raw = process.env[key];
  if (raw === undefined) return fallback;
  if (isEnvUnset(raw)) return [];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => !isEnvUnset(item));
}
