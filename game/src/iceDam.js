// iceDam: the disaster clock. The crack in the ice dam widens every hour, meltwater rises,
// low-road segments flood on a published schedule, the ford turns too deep, and at BREACH_HOUR
// the dam breaks and the season ends wherever the cart stands.

import { BREACH_HOUR, FORD_DEEP_HOUR, ROADS } from './config.js';
import { clamp } from './random.js';

export function createIceDam() {
  return { breachHour: BREACH_HOUR };
}

/** Crack growth 0..1: slow at first, racing near the end. */
export function crackFraction(hour) {
  const t = clamp(hour / BREACH_HOUR, 0, 1);
  return t * t * (0.55 + 0.45 * t) + 0.08 * t;
}

/** Meltwater level 0..1 against the low-road banks. */
export function waterLevel(hour) {
  const t = clamp(hour / BREACH_HOUR, 0, 1);
  return clamp(0.12 + 0.88 * Math.pow(t, 1.25), 0, 1);
}

export function hoursToBreach(hour) {
  return Math.max(0, BREACH_HOUR - hour);
}

export function damBroken(hour) {
  return hour >= BREACH_HOUR;
}

/** Every low-road segment with its flood hour and whether it is already under water. */
export function floodSchedule(hour) {
  return ROADS.filter((r) => r.kind === 'low').map((r) => ({
    roadId: r.id,
    name: r.name,
    floodHour: r.floodHour,
    flooded: hour >= r.floodHour,
    hoursLeft: Math.max(0, r.floodHour - hour),
  }));
}

export function fordStatus(hour) {
  if (hour >= FORD_DEEP_HOUR) return { state: 'too-deep', hoursLeft: 0 };
  if (hour >= FORD_DEEP_HOUR - 6) return { state: 'rising', hoursLeft: FORD_DEEP_HOUR - hour };
  return { state: 'fordable', hoursLeft: FORD_DEEP_HOUR - hour };
}

/** One-line danger summary for the HUD, always naming the next thing the water takes. */
export function dangerLine(hour) {
  if (damBroken(hour)) return 'THE ICE DAM HAS BROKEN';
  const next = floodSchedule(hour).filter((s) => !s.flooded).sort((a, b) => a.floodHour - b.floodHour)[0];
  const ford = fordStatus(hour);
  if (ford.state === 'rising') return `Ford too deep in ${ford.hoursLeft.toFixed(1)}h — bridge after that`;
  if (next) return `${next.name} floods in ${next.hoursLeft.toFixed(1)}h`;
  return `Dam breaks in ${hoursToBreach(hour).toFixed(1)}h — high roads only`;
}
