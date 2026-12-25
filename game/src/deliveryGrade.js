// deliveryGrade: how a village judges the seed grain — dryness first, then how long the
// sacks were on the road, then whether the cart arrived in one piece. Grade S..D sets pay.

import { moistureFactor } from './grainDryness.js';
import { worstPart } from './cartDamage.js';
import { clamp } from './random.js';

export function gradeDelivery({ moisture, hoursOnRoad, cart, basePay, brassBell = false }) {
  const drynessScore = moistureFactor(moisture) * 62;
  const timeScore = clamp(26 - Math.max(0, hoursOnRoad - 3) * 2.4, 4, 26);
  const cartScore = clamp(12 - worstPart(cart).value * 0.12, 0, 12);
  const score = Math.round(drynessScore + timeScore + cartScore);
  const grade = score >= 88 ? 'S' : score >= 74 ? 'A' : score >= 58 ? 'B' : score >= 42 ? 'C' : 'D';
  const gradeFactor = { S: 1.35, A: 1.15, B: 1, C: 0.78, D: 0.55 }[grade];
  const pay = Math.round(basePay * gradeFactor * (brassBell ? 1.1 : 1));
  return {
    score, grade, pay,
    parts: {
      dryness: Math.round(drynessScore),
      time: Math.round(timeScore),
      cart: Math.round(cartScore),
    },
  };
}

export const GRADE_WORDS = {
  S: 'Seed fit for a king\'s field. The village bell rings twice.',
  A: 'Dry, sound seed. Sowing can start at dawn.',
  B: 'Good enough seed; a few sacks to spread in the sun.',
  C: 'Damp seed. Half the village will sort it by hand tonight.',
  D: 'Soaked. It may sprout in the sack before it sprouts in the field.',
};
