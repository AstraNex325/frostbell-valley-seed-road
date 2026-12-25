// oxStamina: Bramble the ox is not an engine. Stamina 0..100 drains driving (faster uphill,
// in floodwater, with a heavy load), returns with hay or rest — and rest lets the water rise.
// Exhausted, he slows, then stops and will not move until fed or rested.

import { clamp } from './random.js';

export function createOx() {
  return { name: 'Bramble', stamina: 100 };
}

export function drainOx(ox, terrainKind, dtHours, { loaded = false, brassBell = false } = {}) {
  let rate = 6; // stamina per game hour on a fair road, empty cart
  if (terrainKind === 'ridgeRoad') rate = 10;
  else if (terrainKind === 'flooded' || terrainKind === 'ford') rate = 11;
  else if (terrainKind === 'grass' || terrainKind === 'forest' || terrainKind === 'terrace') rate = 8.5;
  if (loaded) rate *= 1.25;
  if (brassBell) rate *= 0.7;
  ox.stamina = clamp(ox.stamina - rate * dtHours, 0, 100);
  return ox.stamina;
}

export function feedOx(ox, hayRack = false) {
  const gain = hayRack ? 52 : 36;
  ox.stamina = clamp(ox.stamina + gain, 0, 100);
  return gain;
}

export function restOx(ox, dtHours) {
  ox.stamina = clamp(ox.stamina + 34 * dtHours, 0, 100);
  return ox.stamina;
}

/** Speed multiplier: fresh 1, tired from 30 down, exhausted ox refuses (0) at 0. */
export function oxSpeedFactor(ox) {
  if (ox.stamina <= 0) return 0;
  if (ox.stamina < 15) return 0.45;
  if (ox.stamina < 30) return 0.72;
  return 1;
}

export function oxLabel(ox) {
  if (ox.stamina <= 0) return 'exhausted — feed or rest him';
  if (ox.stamina < 15) return 'nearly spent';
  if (ox.stamina < 30) return 'tired';
  if (ox.stamina < 65) return 'steady';
  return 'fresh';
}
