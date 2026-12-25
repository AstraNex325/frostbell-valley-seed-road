// shots: deterministic screenshot scenes (?shot=1..4&seed=7), each proving one thing:
// 1 valley map + title + flood clock, 2 HUD under pressure on the flooded low road,
// 3 the ford-vs-bridge choice card with live prices, 4 delivery grade + refit choices.

import { createGame, refreshGuidance } from './world.js';
import { loadGrain } from './grainDryness.js';
import { buildRouteChoiceCard } from './routeChoice.js';
import { gradeDelivery } from './deliveryGrade.js';
import { logDelivery } from './seasonLog.js';
import { recordEvent, eventsSince } from './roadRecorder.js';
import { placeById } from './valleyMap.js';

function baseState(seed) {
  const state = createGame(seed);
  state.t = 2.3; // fixed animation phase so scenes repeat exactly
  return state;
}

function shotMap(seed) {
  const state = baseState(seed);
  state.hour = 10;
  state.screen = 'title';
  loadGrain(state.grain, 10, 'bramblewick', 8);
  state.phase = 'toVillage';
  refreshGuidance(state);
  return state;
}

function shotHud(seed) {
  const state = baseState(seed);
  state.hour = 21.4; // low road west flooded since hour 18
  state.screen = 'play';
  state.coins = 96;
  state.hay = 2;
  state.deliveryIndex = 1;
  state.phase = 'toVillage';
  loadGrain(state.grain, 12, 'stoneford', 16.8);
  state.grain.moisture = 23;
  state.cart.damage = { wheel: 34, axle: 28, shaft: 12 };
  state.ox.stamina = 38;
  state.cartPos = { x: 1005, y: 1042, angle: 0.06 };
  state.player = { x: 1005, y: 1042, mode: 'cart', facing: 1 };
  state.terrainNow = 'flooded';
  logDelivery(state.log, { villageName: 'Bramblewick', grade: 'A', score: 81, pay: 67, moisture: 9, hour: 9.2 });
  recordEvent(state.recorder, 20.9, 'flood', 'Wheels in floodwater on the low road.');
  state.message = 'Floodwater on the low road — the seed grain is soaking!';
  state.messageUntilT = state.t + 99;
  refreshGuidance(state);
  return state;
}

function shotChoice(seed) {
  const state = baseState(seed);
  state.hour = 24.5; // ford turns too deep at hour 27
  state.screen = 'play';
  state.coins = 118;
  state.hay = 2;
  state.deliveryIndex = 1;
  state.phase = 'toVillage';
  loadGrain(state.grain, 12, 'stoneford', 20.1);
  state.grain.moisture = 17;
  state.cart.damage = { wheel: 22, axle: 18, shaft: 9 };
  state.ox.stamina = 54;
  state.cartPos = { x: 1128, y: 1058, angle: 0.02 };
  state.player = { x: 1128, y: 1058, mode: 'cart', facing: 1 };
  logDelivery(state.log, { villageName: 'Bramblewick', grade: 'A', score: 81, pay: 67, moisture: 9, hour: 9.2 });
  state.choiceCard = buildRouteChoiceCard(state, 'fordWest', 'stoneford');
  state.screen = 'choice';
  refreshGuidance(state);
  return state;
}

function shotSettlement(seed) {
  const state = baseState(seed);
  state.hour = 26.2;
  state.coins = 174;
  state.hay = 2;
  state.deliveryIndex = 2;
  state.phase = 'toMill';
  state.cart.damage = { wheel: 31, axle: 24, shaft: 11 };
  state.ox.stamina = 41;
  state.cartPos = { x: 1760, y: 1020, angle: 3.0 };
  state.player = { x: 1760, y: 1020, mode: 'cart', facing: -1 };
  logDelivery(state.log, { villageName: 'Bramblewick', grade: 'A', score: 81, pay: 67, moisture: 9, hour: 9.2 });
  const village = placeById('stoneford');
  const result = gradeDelivery({
    moisture: 19, hoursOnRoad: 5.2, cart: state.cart, basePay: village.basePay, brassBell: false,
  });
  logDelivery(state.log, {
    villageName: 'Stoneford', grade: result.grade, score: result.score,
    pay: result.pay, moisture: 19, hour: 26.2,
  });
  recordEvent(state.recorder, 21.0, 'load', 'Loaded 12 sacks of seed grain for Stoneford.');
  recordEvent(state.recorder, 23.4, 'choice', 'Chose the ford and the low road.');
  recordEvent(state.recorder, 24.1, 'ford', 'Fording the shallows with 12 sacks (moisture 17).');
  recordEvent(state.recorder, 25.3, 'flood', 'Wheels in floodwater on the low road.');
  recordEvent(state.recorder, 26.2, 'deliver', `Delivered to Stoneford: grade ${result.grade} (${result.score}), ${result.pay} coins, moisture 19.`);
  state.lastSettlement = {
    village, ...result, moisture: 19, hoursOnRoad: 5.2,
    events: eventsSince(state.recorder, 21.0),
  };
  state.screen = 'settlement';
  refreshGuidance(state);
  return state;
}

export function shotState(shot, seed = 7) {
  if (shot === '1') return shotMap(seed);
  if (shot === '2') return shotHud(seed);
  if (shot === '3') return shotChoice(seed);
  if (shot === '4') return shotSettlement(seed);
  return null;
}
