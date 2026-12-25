// world: Frostbell Valley game state and simulation step.
// Screens: title (valley map + season log) -> play -> choice (routeChoiceCard) ->
// settlement (deliveryGrade + refitCatalog) -> seasonEnd. The clock always runs in play:
// resting, repairing and detouring all feed the iceDam.

import {
  DELIVERY_ORDER, HAY_PRICE, HOURS_PER_SECOND, MILL, REST_HOURS, START_COINS, START_HAY, VILLAGES,
} from './config.js';
import { clampToWorld, findRoute, nearestNode, placeById, terrainAt } from './valleyMap.js';
import { damBroken } from './iceDam.js';
import { createGrain, dryGrain, loadGrain, soakGrain } from './grainDryness.js';
import { cartSpeedFactor, createCart, repairCart, repairQuote, wearCart } from './cartDamage.js';
import { createOx, drainOx, feedOx, oxSpeedFactor, restOx } from './oxStamina.js';
import { gradeDelivery } from './deliveryGrade.js';
import { buyRefit, refitById } from './refitCatalog.js';
import { createSeasonLog, logDelivery, logSpend } from './seasonLog.js';
import { createRoadRecorder, eventsSince, formatHour, recordEvent } from './roadRecorder.js';
import { buildRouteChoiceCard } from './routeChoice.js';
import { makeRng } from './random.js';

export const CART_SPEED = 138;
export const FOOT_SPEED = 112;

export function createGame(seed = 7) {
  const state = {
    seed,
    rng: makeRng(seed),
    t: 0,
    hour: 0,
    screen: 'title',
    coins: START_COINS,
    hay: START_HAY,
    player: { x: MILL.x + 46, y: MILL.y + 30, mode: 'foot', facing: 1 },
    cartPos: { x: MILL.x + 96, y: MILL.y + 44, angle: -0.4 },
    ox: createOx(),
    cart: createCart(),
    grain: createGrain(),
    deliveryIndex: 0,
    phase: 'toMill', // toMill (load) -> toVillage (deliver) -> ... -> done
    log: createSeasonLog(),
    recorder: createRoadRecorder(),
    message: '',
    messageUntilT: 0,
    choiceCard: null,
    choiceLockUntilHour: -1,
    preferredVia: null,
    lastSettlement: null,
    seasonResult: null,
    terrainNow: 'road',
    stats: { distance: 0, fordings: 0, floodHours: 0, rests: 0, repairs: 0 },
    guidance: [],
    guidanceHour: -99,
  };
  recordEvent(state.recorder, 0, 'season', 'Season begins at the valley-mouth mill. The ice dam is cracking.');
  refreshGuidance(state);
  return state;
}

export function targetPlace(state) {
  if (state.phase === 'toMill') return MILL;
  if (state.phase === 'toVillage') return placeById(DELIVERY_ORDER[state.deliveryIndex]);
  return null;
}

export function objectiveText(state) {
  const target = targetPlace(state);
  if (!target) return 'Season complete';
  if (state.phase === 'toMill') {
    const next = placeById(DELIVERY_ORDER[state.deliveryIndex]);
    return `Load seed grain at the mill for ${next.name} (${state.deliveryIndex + 1} of ${DELIVERY_ORDER.length})`;
  }
  return `Deliver ${state.grain.sacks} sacks to ${target.name} — keep them dry`;
}

function say(state, text, seconds = 4) {
  state.message = text;
  state.messageUntilT = state.t + seconds;
}

export function refreshGuidance(state) {
  const target = targetPlace(state);
  if (!target) { state.guidance = []; return; }
  const from = nearestNode(state.cartPos.x, state.cartPos.y);
  const to = target.id;
  let route = null;
  if (state.preferredVia && state.preferredVia !== from && state.preferredVia !== to) {
    const legA = findRoute(from, state.preferredVia, state.hour);
    const legB = findRoute(state.preferredVia, to, state.hour);
    if (legA && legB) route = { waypoints: [...legA.waypoints, ...legB.waypoints] };
  }
  if (!route) route = findRoute(from, to, state.hour);
  state.guidance = route ? route.waypoints : [{ x: target.x, y: target.y }];
  // Drop leading waypoints the cart has already passed (e.g. the mill node behind it),
  // so the guidance line and any driver following it never turn back on themselves.
  while (state.guidance.length > 1) {
    const [a, b] = state.guidance;
    const da = Math.hypot(a.x - state.cartPos.x, a.y - state.cartPos.y);
    const db = Math.hypot(b.x - state.cartPos.x, b.y - state.cartPos.y);
    if (da < 80 || db < da) state.guidance.shift();
    else break;
  }
  state.guidanceHour = state.hour;
}

function nearPlace(state, place, radius = 110) {
  return Math.hypot(state.player.x - place.x, state.player.y - place.y) <= radius;
}

function cartNearPlace(state, place, radius = 150) {
  return Math.hypot(state.cartPos.x - place.x, state.cartPos.y - place.y) <= radius;
}

export function contextPrompt(state) {
  if (state.screen !== 'play') return '';
  const target = targetPlace(state);
  if (state.phase === 'toMill' && nearPlace(state, MILL)) {
    return cartNearPlace(state, MILL) ? 'E — load seed grain' : 'Bring the cart to the mill to load';
  }
  if (state.phase === 'toVillage' && target && nearPlace(state, target)) {
    return cartNearPlace(state, target) ? `E — deliver to ${target.name}` : `Bring the cart into ${target.name}`;
  }
  const smith = VILLAGES.find((v) => v.smith && nearPlace(state, v));
  if (smith && repairQuote(state.cart).totalDamage > 4) {
    const q = repairQuote(state.cart);
    return `E — smith repairs cart (${q.coins} coins, ${q.hours}h)`;
  }
  if (nearPlace(state, MILL) || VILLAGES.some((v) => v.kind === 'market' && nearPlace(state, v))) {
    return 'B — refit shop · E — buy hay (4 coins)';
  }
  if (VILLAGES.some((v) => nearPlace(state, v))) return 'E — buy hay (4 coins)';
  if (Math.hypot(state.player.x - state.cartPos.x, state.player.y - state.cartPos.y) <= 95) {
    return state.player.mode === 'cart' ? 'E — step down from the cart' : 'E — climb onto the cart';
  }
  return '';
}

function advanceClock(state, dtHours) {
  state.hour += dtHours;
  if (damBroken(state.hour) && state.screen !== 'seasonEnd') {
    endSeason(state, state.phase === 'done');
  }
}

function endSeason(state, won) {
  state.screen = 'seasonEnd';
  state.seasonResult = {
    won,
    delivered: state.log.entries.length,
    target: DELIVERY_ORDER.length,
    coins: state.coins,
    earned: state.log.totalEarned,
    hour: state.hour,
  };
  recordEvent(state.recorder, state.hour, 'season',
    won ? 'All five villages sown before the dam broke.' : 'The ice dam broke with seed still on the road.');
}

function doRest(state) {
  advanceClock(state, REST_HOURS);
  restOx(state.ox, REST_HOURS);
  const dried = dryGrain(state.grain, REST_HOURS);
  state.stats.rests += 1;
  recordEvent(state.recorder, state.hour, 'rest',
    `Rested ${REST_HOURS}h. Bramble recovers${dried > 0.5 ? `, top sacks dry ${dried.toFixed(0)} points` : ''}; water rises.`);
  say(state, `Rested ${REST_HOURS}h — ${formatHour(state.hour)}. The river is higher.`);
  refreshGuidance(state);
}

function doFeed(state) {
  if (state.hay <= 0) { say(state, 'No hay left. Buy bales at a village (E).'); return; }
  if (state.ox.stamina > 92) { say(state, 'Bramble is fresh; save the hay.'); return; }
  state.hay -= 1;
  const gain = feedOx(state.ox, state.cart.refits.hayRack);
  recordEvent(state.recorder, state.hour, 'feed', `Fed Bramble a hay bale (+${gain} stamina).`);
  say(state, `Bramble eats (+${gain} stamina). Hay left: ${state.hay}`);
}

function doInteract(state) {
  const target = targetPlace(state);
  // Load at the mill.
  if (state.phase === 'toMill' && nearPlace(state, MILL) && cartNearPlace(state, MILL)) {
    const village = placeById(DELIVERY_ORDER[state.deliveryIndex]);
    loadGrain(state.grain, village.sacks, village.id, state.hour);
    state.phase = 'toVillage';
    state.preferredVia = null;
    recordEvent(state.recorder, state.hour, 'load',
      `Loaded ${village.sacks} sacks of seed grain for ${village.name}.`);
    say(state, `${village.sacks} sacks loaded for ${village.name}. Keep them dry!`);
    refreshGuidance(state);
    return;
  }
  // Deliver at the target village.
  if (state.phase === 'toVillage' && target && nearPlace(state, target) && cartNearPlace(state, target)) {
    const hoursOnRoad = state.hour - state.grain.loadedAtHour;
    const result = gradeDelivery({
      moisture: state.grain.moisture,
      hoursOnRoad,
      cart: state.cart,
      basePay: target.basePay,
      brassBell: state.cart.refits.brassBell,
    });
    state.coins += result.pay;
    logDelivery(state.log, {
      villageName: target.name, grade: result.grade, score: result.score,
      pay: result.pay, moisture: state.grain.moisture, hour: state.hour,
    });
    recordEvent(state.recorder, state.hour, 'deliver',
      `Delivered to ${target.name}: grade ${result.grade} (${result.score}), ${result.pay} coins, moisture ${Math.round(state.grain.moisture)}.`);
    state.lastSettlement = {
      village: target, ...result,
      moisture: state.grain.moisture, hoursOnRoad,
      events: eventsSince(state.recorder, state.grain.loadedAtHour),
    };
    state.grain.sacks = 0;
    state.grain.loadedFor = null;
    state.deliveryIndex += 1;
    state.phase = state.deliveryIndex >= DELIVERY_ORDER.length ? 'done' : 'toMill';
    state.preferredVia = null;
    state.screen = 'settlement';
    refreshGuidance(state);
    return;
  }
  // Smith repair.
  const smith = VILLAGES.find((v) => v.smith && nearPlace(state, v));
  if (smith && repairQuote(state.cart).totalDamage > 4) {
    const quote = repairQuote(state.cart);
    if (state.coins < quote.coins) { say(state, `Smith wants ${quote.coins} coins; you have ${state.coins}.`); return; }
    state.coins -= quote.coins;
    logSpend(state.log, quote.coins);
    repairCart(state.cart);
    state.stats.repairs += 1;
    advanceClock(state, quote.hours);
    recordEvent(state.recorder, state.hour, 'repair',
      `Smith at ${smith.name} rebuilt the cart (${quote.coins} coins, ${quote.hours}h).`);
    say(state, `Cart repaired for ${quote.coins} coins. ${formatHour(state.hour)} — water higher.`);
    refreshGuidance(state);
    return;
  }
  // On foot beside the cart: climbing on beats shopping.
  if (state.player.mode === 'foot'
    && Math.hypot(state.player.x - state.cartPos.x, state.player.y - state.cartPos.y) <= 110) {
    state.player.mode = 'cart';
    say(state, 'On the cart. WASD / arrows drive, E steps down.');
    return;
  }
  // Buy hay at mill or any village.
  if (nearPlace(state, MILL) || VILLAGES.some((v) => nearPlace(state, v))) {
    if (state.coins < HAY_PRICE) { say(state, 'Not enough coins for hay.'); return; }
    state.coins -= HAY_PRICE;
    logSpend(state.log, HAY_PRICE);
    state.hay += 1;
    say(state, `Bought a hay bale. Hay: ${state.hay}, coins: ${state.coins}`);
    return;
  }
  // Mount / dismount.
  if (Math.hypot(state.player.x - state.cartPos.x, state.player.y - state.cartPos.y) <= 110) {
    if (state.player.mode === 'cart') {
      state.player.mode = 'foot';
      state.player.x = state.cartPos.x - 34;
      state.player.y = state.cartPos.y + 26;
      say(state, 'On foot. The cart and Bramble wait here.');
    } else {
      state.player.mode = 'cart';
      say(state, 'On the cart. WASD / arrows drive, E steps down.');
    }
  }
}

function maybeTriggerChoice(state) {
  if (state.screen !== 'play' || state.hour < state.choiceLockUntilHour) return;
  const target = targetPlace(state);
  if (!target) return;
  const cartEast = state.cartPos.x > 1310;
  const targetEast = target.x > 1310;
  if (cartEast === targetEast) return; // no crossing needed
  const zones = cartEast
    ? [{ x: 1460, y: 1040, from: 'fordEast', to: nearestNode(target.x, target.y) }]
    : [{ x: 1130, y: 1060, from: 'fordWest', to: nearestNode(target.x, target.y) }];
  for (const zone of zones) {
    if (Math.hypot(state.cartPos.x - zone.x, state.cartPos.y - zone.y) <= 125) {
      state.choiceCard = buildRouteChoiceCard(state, zone.from, zone.to);
      state.screen = 'choice';
      recordEvent(state.recorder, state.hour, 'choice', 'Stopped at the crossing to weigh ford against bridge.');
      return;
    }
  }
}

function applyChoice(state, index) {
  const option = state.choiceCard?.options[index];
  if (!option || option.disabled) return;
  state.choiceCard = null;
  state.screen = 'play';
  state.choiceLockUntilHour = state.hour + 9;
  if (option.id === 'rest') {
    recordEvent(state.recorder, state.hour, 'choice', 'Chose to rest before crossing.');
    doRest(state);
    return;
  }
  state.preferredVia = option.via;
  recordEvent(state.recorder, state.hour, 'choice',
    option.id === 'ford' ? 'Chose the ford and the low road.' : 'Chose the ridge road and stone bridge.');
  say(state, option.id === 'ford' ? 'The ford it is. Keep the sacks high!' : 'The high road. Dry grain, tired ox.');
  refreshGuidance(state);
}

/**
 * One simulation step. input: { x, y, pressed: Set<string> } with pressed actions among
 * interact, feed, rest, shop, map, confirm, choice1..3, refit1..6.
 */
export function step(state, input, dt) {
  state.t += dt;
  const pressed = input.pressed || new Set();

  if (state.screen === 'title') {
    if (pressed.has('confirm') || pressed.has('interact')) state.screen = 'play';
    return state;
  }
  if (state.screen === 'choice') {
    for (let i = 0; i < 3; i++) if (pressed.has(`choice${i + 1}`)) applyChoice(state, i);
    return state;
  }
  if (state.screen === 'settlement' || state.screen === 'shop') {
    for (let i = 0; i < 6; i++) {
      if (pressed.has(`refit${i + 1}`)) {
        const ids = ['oiledSacks', 'raisedBed', 'ironRims', 'spareAxle', 'brassBell', 'hayRack'];
        const result = buyRefit(state, ids[i]);
        if (result.ok) {
          logSpend(state.log, refitById(ids[i]).price);
          recordEvent(state.recorder, state.hour, 'refit', result.reason + '.');
          say(state, result.reason);
        } else say(state, `Cannot fit that: ${result.reason}.`);
      }
    }
    if (pressed.has('confirm') || pressed.has('interact')) {
      if (state.phase === 'done') endSeason(state, true);
      else state.screen = 'play';
    }
    return state;
  }
  if (state.screen === 'seasonEnd') return state;

  // --- play ---
  if (pressed.has('map')) { state.screen = 'title'; return state; }
  if (pressed.has('interact')) doInteract(state);
  if (state.screen !== 'play') return state; // delivery opened settlement
  if (pressed.has('feed')) doFeed(state);
  if (pressed.has('rest')) {
    const here = terrainAt(state.cartPos.x, state.cartPos.y, state.hour).kind;
    if (here === 'ford' || here === 'flooded' || here === 'water') {
      say(state, 'No resting in the river — get to dry ground first.');
    } else doRest(state);
  }
  if (pressed.has('shop')) {
    if (nearPlace(state, MILL) || VILLAGES.some((v) => v.kind === 'market' && nearPlace(state, v))) {
      state.screen = 'shop';
      return state;
    }
    say(state, 'Refits are fitted at the mill or Lantern Market (B).');
  }

  const dtHours = dt * HOURS_PER_SECOND;
  advanceClock(state, dtHours);
  if (state.screen !== 'play') return state;

  const len = Math.hypot(input.x || 0, input.y || 0);
  if (len > 0.01) {
    const dx = input.x / len, dy = input.y / len;
    if (state.player.mode === 'cart') {
      const terrain = terrainAt(state.cartPos.x, state.cartPos.y, state.hour);
      state.terrainNow = terrain.kind;
      const oxFactor = oxSpeedFactor(state.ox);
      if (oxFactor === 0) {
        if (state.t > (state.oxWarnedAt || 0) + 3) {
          state.oxWarnedAt = state.t;
          say(state, 'Bramble is exhausted and will not move. F feed hay, R rest.');
        }
      } else {
        const speed = CART_SPEED * terrain.speed * cartSpeedFactor(state.cart) * oxFactor;
        moveWithCollision(state, state.cartPos, dx * speed * dt, dy * speed * dt);
        state.cartPos.angle = Math.atan2(dy, dx);
        state.player.x = state.cartPos.x;
        state.player.y = state.cartPos.y;
        state.player.facing = dx < 0 ? -1 : 1;
        state.stats.distance += speed * dt;
        // Interlocked wear/soak/drain on the terrain actually under the wheels.
        const under = terrainAt(state.cartPos.x, state.cartPos.y, state.hour);
        soakGrain(state.grain, under.kind, dtHours, state.cart.refits);
        wearCart(state.cart, under.kind, dtHours, state.cart.refits);
        drainOx(state.ox, under.kind, dtHours, {
          loaded: state.grain.sacks > 0,
          brassBell: state.cart.refits.brassBell,
        });
        if (under.kind === 'flooded') state.stats.floodHours += dtHours;
        if (under.kind === 'ford' && state.lastTerrain !== 'ford') {
          state.stats.fordings += 1;
          recordEvent(state.recorder, state.hour, 'ford',
            `Fording the shallows with ${state.grain.sacks} sacks (moisture ${Math.round(state.grain.moisture)}).`);
        }
        if (under.kind === 'flooded' && state.lastTerrain !== 'flooded') {
          recordEvent(state.recorder, state.hour, 'flood', 'Wheels in floodwater on the low road.');
        }
        state.lastTerrain = under.kind;
        state.terrainNow = under.kind;
      }
    } else {
      const terrain = terrainAt(state.player.x, state.player.y, state.hour);
      const speed = FOOT_SPEED * Math.max(terrain.speed, 0.4);
      moveWithCollision(state, state.player, dx * speed * dt, dy * speed * dt);
      state.player.facing = dx < 0 ? -1 : 1;
      state.terrainNow = terrainAt(state.player.x, state.player.y, state.hour).kind;
    }
  } else {
    const p = state.player.mode === 'cart' ? state.cartPos : state.player;
    state.terrainNow = terrainAt(p.x, p.y, state.hour).kind;
  }

  if (state.hour - state.guidanceHour > 1.5) refreshGuidance(state);
  maybeTriggerChoice(state);
  return state;
}

function moveWithCollision(state, p, mx, my) {
  // If the ford deepened under the cart (or any trap), always allow escape movement:
  // impassable terrain blocks entering, never leaving.
  const trapped = !terrainAt(p.x, p.y, state.hour).passable;
  const tryMove = (nx, ny) => {
    const t = terrainAt(nx, ny, state.hour);
    if (!t.passable && !trapped) return false;
    p.x = nx; p.y = ny;
    clampToWorld(p);
    return true;
  };
  if (tryMove(p.x + mx, p.y + my)) return;
  if (tryMove(p.x + mx, p.y)) return;
  tryMove(p.x, p.y + my);
}
