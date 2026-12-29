import { xpThreshold, levelFromXp } from './progression.js';
import { UI_LIMITS } from './result.js';

// XP cumulative, not XP within the current level.
export function validStartingXp(rs, level, xp) {
  return Number.isSafeInteger(level) && level >= 1 && level <= UI_LIMITS.levelMax &&
    Number.isSafeInteger(xp) && xp >= xpThreshold(rs, level) && xp < xpThreshold(rs, level + 1);
}
export function projectXp(rs, level, xp, gain) {
  if (!Number.isSafeInteger(level) || level < 1 || level > UI_LIMITS.levelMax ||
      !Number.isSafeInteger(gain) || gain < 0) return null;
  const exact = validStartingXp(rs, level, xp);
  const low = exact ? xp : xpThreshold(rs, level);
  const high = exact ? xp : xpThreshold(rs, level + 1) - 1;
  if (!Number.isSafeInteger(high + gain)) return null;
  const endLow = low + gain, endHigh = high + gain;
  const minLevel = levelFromXp(rs, endLow), maxLevel = levelFromXp(rs, endHigh);
  const limited = maxLevel === UI_LIMITS.levelMax;
  const next = exact && !limited ? xpThreshold(rs, minLevel + 1) : null;
  const threshold = exact && !limited ? xpThreshold(rs, minLevel) : null;
  return { exact, invalid: xp != null && !exact, level, gain, low, high, endLow, endHigh, minLevel, maxLevel, limited,
    next: next === null ? null : minLevel + 1,
    remaining: next === null ? null : next - endLow,
    nextProgress: next === null ? null : (endLow - threshold) / (next - threshold) * 100 };
}
