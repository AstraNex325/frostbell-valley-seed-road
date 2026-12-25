// cartDamage: the ox-cart wears by part — wheels, axle, shafts (0 sound .. 100 broken).
// Flooded road rots and strains everything, ridge rock batters the wheels, the ford wrenches
// the axle. Damage slows the cart; a village smith repairs it for coins and hours.

import { clamp } from './random.js';

export const CART_PARTS = ['wheel', 'axle', 'shaft'];
export const PART_LABELS = { wheel: 'Wheels', axle: 'Axle', shaft: 'Shafts' };

export function createCart() {
  return { damage: { wheel: 0, axle: 0, shaft: 0 }, refits: {} };
}

/**
 * Wear the cart for dtHours on a terrain kind. refits: { ironRims, spareAxle }.
 * Returns the worst new damage added to any part.
 */
export function wearCart(cart, terrainKind, dtHours, refits = {}) {
  const rates = {
    flooded: { wheel: 4, axle: 3.5, shaft: 1.8 },
    ford: { wheel: 1.8, axle: 5, shaft: 2.6 },
    ridgeRoad: { wheel: 3.2, axle: 1.2, shaft: 0.9 },
    grass: { wheel: 1.2, axle: 0.7, shaft: 0.5 },
    forest: { wheel: 2, axle: 1.2, shaft: 1 },
    terrace: { wheel: 1.5, axle: 0.8, shaft: 0.5 },
    road: { wheel: 0.7, axle: 0.4, shaft: 0.3 },
    lowRoad: { wheel: 0.9, axle: 0.5, shaft: 0.3 },
    bridge: { wheel: 0.4, axle: 0.2, shaft: 0.2 },
  }[terrainKind] || { wheel: 1, axle: 0.6, shaft: 0.4 };
  let worst = 0;
  for (const part of CART_PARTS) {
    let rate = rates[part];
    if (part === 'wheel' && refits.ironRims) rate *= 0.45;
    if (part === 'axle' && refits.spareAxle) rate *= 0.5;
    const added = rate * dtHours;
    cart.damage[part] = clamp(cart.damage[part] + added, 0, 100);
    if (added > worst) worst = added;
  }
  return worst;
}

export function worstPart(cart) {
  let part = 'wheel', value = -1;
  for (const p of CART_PARTS) {
    if (cart.damage[p] > value) { value = cart.damage[p]; part = p; }
  }
  return { part, value };
}

/** Speed multiplier from damage: sound 1, battered ~0.7, a broken part crawls at 0.38. */
export function cartSpeedFactor(cart) {
  const worst = worstPart(cart).value;
  if (worst >= 100) return 0.38;
  return clamp(1 - worst * 0.0042, 0.55, 1);
}

export function repairQuote(cart) {
  const total = CART_PARTS.reduce((sum, p) => sum + cart.damage[p], 0);
  return {
    coins: Math.round(total * 0.22),
    hours: Math.round((total / 55) * 10) / 10,
    totalDamage: Math.round(total),
  };
}

export function repairCart(cart) {
  const quote = repairQuote(cart);
  for (const p of CART_PARTS) cart.damage[p] = 0;
  return quote;
}
