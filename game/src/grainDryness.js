// grainDryness: seed grain must arrive dry enough to sprout. Moisture 0..100 climbs in the
// ford and on flooded road, eases back a little while resting in dry air, and decides the
// delivery grade and price. Oiled sacks and a raised cart bed (refits) slow the soaking.

import { clamp } from './random.js';

export function createGrain() {
  return { sacks: 0, moisture: 4, loadedFor: null, loadedAtHour: 0 };
}

export function loadGrain(grain, sacks, villageId, hour) {
  grain.sacks = sacks;
  grain.moisture = 4;
  grain.loadedFor = villageId;
  grain.loadedAtHour = hour;
  return grain;
}

/**
 * Soak the load for dtHours on a terrain kind. refits: { oiledSacks, raisedBed } booleans.
 * Returns the moisture gained.
 */
export function soakGrain(grain, terrainKind, dtHours, refits = {}) {
  if (grain.sacks <= 0) return 0;
  let rate = 0; // moisture points per game hour
  if (terrainKind === 'ford') rate = 13;
  else if (terrainKind === 'flooded') rate = 6;
  else if (terrainKind === 'lowRoad') rate = 0.8; // spray and puddles beside a rising river
  if (rate === 0) return 0;
  if (refits.oiledSacks) rate *= 0.5;
  if (terrainKind === 'ford' && refits.raisedBed) rate *= 0.45;
  const before = grain.moisture;
  grain.moisture = clamp(grain.moisture + rate * dtHours, 0, 100);
  return grain.moisture - before;
}

/** Resting in dry air dries the top sacks a little; it never undoes a soaking. */
export function dryGrain(grain, dtHours) {
  if (grain.sacks <= 0) return 0;
  const before = grain.moisture;
  grain.moisture = clamp(grain.moisture - 1.6 * dtHours, 3, 100);
  return before - grain.moisture;
}

export function drynessLabel(moisture) {
  if (moisture < 12) return 'bone dry';
  if (moisture < 25) return 'dry';
  if (moisture < 40) return 'damp';
  if (moisture < 60) return 'wet';
  return 'soaked';
}

/** Price/grade factor from moisture alone: 1 at bone dry, sliding to 0.35 soaked. */
export function moistureFactor(moisture) {
  return clamp(1 - Math.max(0, moisture - 8) * 0.011, 0.35, 1);
}
