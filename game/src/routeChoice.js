// routeChoiceCard: the decision the whole valley forces on you at every river crossing.
// Fast low road through the ford (wet grain, wrenched axle, rising water) against the slow
// ridge road and stone bridge (dry grain, battered wheels, tired ox, hours the dam eats).
// Every price on the card is computed from the live state — water, load, refits, stamina.

import { FORD_DEEP_HOUR, HOURS_PER_SECOND } from './config.js';
import { EDGES, fordPassable } from './valleyMap.js';
import { fordStatus } from './iceDam.js';

const CART_ROAD_SPEED = 138; // world units per real second on a fair road

function routeVia(fromId, toId, hour, banned) {
  const dist = { [fromId]: 0 };
  const prev = {};
  const visited = new Set();
  while (true) {
    let node = null, best = Infinity;
    for (const id of Object.keys(dist)) {
      if (!visited.has(id) && dist[id] < best) { best = dist[id]; node = id; }
    }
    if (node === null || node === toId) break;
    visited.add(node);
    for (const e of EDGES) {
      if (banned(e)) continue;
      let next = null;
      if (e.a === node) next = e.b;
      else if (e.b === node) next = e.a;
      else continue;
      let cost = e.length;
      if (e.kind === 'low' && hour >= e.floodHour) cost *= 2.4;
      if (e.kind === 'ridge') cost *= 1.18;
      if (dist[next] === undefined || dist[node] + cost < dist[next]) {
        dist[next] = dist[node] + cost;
        prev[next] = { from: node, edge: e };
      }
    }
  }
  if (dist[toId] === undefined) return null;
  let length = 0, floodedLength = 0, ridgeLength = 0, cur = toId;
  while (cur !== fromId) {
    const { from, edge } = prev[cur];
    length += edge.length;
    if (edge.kind === 'low' && hour >= edge.floodHour) floodedLength += edge.length;
    if (edge.kind === 'ridge') ridgeLength += edge.length;
    cur = from;
  }
  return { length, floodedLength, ridgeLength };
}

function hoursFor(length, floodedLength) {
  const dry = length - floodedLength;
  const seconds = dry / (CART_ROAD_SPEED * 0.92) + floodedLength / (CART_ROAD_SPEED * 0.42);
  return seconds * HOURS_PER_SECOND;
}

/**
 * Build the crossing card. fromId/toId are graph nodes on opposite banks.
 * Returns { title, warning, options: [{ id, name, via, lines[], disabled, disabledReason }] }
 */
export function buildRouteChoiceCard(state, fromId, toId) {
  const hour = state.hour;
  const refits = state.cart.refits;
  const ford = fordStatus(hour);
  const isFordEdge = (e) => (e.a === 'fordWest' && e.b === 'fordEast') || (e.a === 'fordEast' && e.b === 'fordWest');
  const isBridgeEdge = (e) => e.roadId === 'stone-bridge-road';

  const fordRoute = fordPassable(hour) ? routeVia(fromId, toId, hour, isBridgeEdge) : null;
  const bridgeRoute = routeVia(fromId, toId, hour, isFordEdge);

  const options = [];

  if (fordRoute) {
    const hours = hoursFor(fordRoute.length, fordRoute.floodedLength);
    let moisture = 11 + Math.max(0, hour - 12) * 0.35; // deeper water soaks more
    if (refits.oiledSacks) moisture *= 0.5;
    if (refits.raisedBed) moisture *= 0.45;
    if (fordRoute.floodedLength > 0) moisture += fordRoute.floodedLength / 90;
    const axleWear = 6 + (fordRoute.floodedLength > 0 ? 4 : 0);
    options.push({
      id: 'ford',
      name: 'FORD THE SHALLOWS — low road',
      via: 'fordWest',
      lines: [
        `About ${hours.toFixed(1)}h to the far bank villages`,
        `Seed grain +${Math.round(moisture)} moisture (now ${Math.round(state.grain.moisture)})`,
        `Axle wear about +${axleWear}${fordRoute.floodedLength > 0 ? ', flooded road included' : ''}`,
        ford.state === 'rising'
          ? `WARNING: ford too deep in ${ford.hoursLeft.toFixed(1)}h`
          : `Ford stays passable ${ford.hoursLeft.toFixed(1)}h more`,
      ],
      disabled: false,
    });
  } else {
    options.push({
      id: 'ford',
      name: 'FORD THE SHALLOWS — low road',
      via: 'fordWest',
      lines: [`Too deep since hour ${FORD_DEEP_HOUR}. The current would take the cart.`],
      disabled: true,
      disabledReason: 'ford too deep',
    });
  }

  if (bridgeRoute) {
    const hours = hoursFor(bridgeRoute.length, bridgeRoute.floodedLength);
    const wheelWear = Math.round(bridgeRoute.ridgeLength / 95 * (refits.ironRims ? 0.45 : 1));
    const stamina = Math.round(hours * 10.5 * (refits.brassBell ? 0.7 : 1));
    options.push({
      id: 'bridge',
      name: 'RIDGE ROAD & STONE BRIDGE — high road',
      via: 'bridgeWest',
      lines: [
        `About ${hours.toFixed(1)}h — the dam crack grows meanwhile`,
        'Seed grain stays dry',
        `Wheel wear about +${wheelWear} on ridge rock`,
        stamina > 85
          ? `Bramble needs a feed or rest en route (now ${Math.round(state.ox.stamina)})`
          : `Bramble spends about ${stamina} stamina (now ${Math.round(state.ox.stamina)})`,
      ],
      disabled: false,
    });
  }

  options.push({
    id: 'rest',
    name: 'REST 2 HOURS HERE',
    via: null,
    lines: [
      'Bramble recovers, top sacks dry a little',
      'But meltwater rises for 2h — check the flood clock',
    ],
    disabled: false,
  });

  return {
    title: 'THE RIVER DECIDES: WHICH ROAD?',
    warning: ford.state === 'too-deep'
      ? 'The ford is gone. Only the stone bridge crosses now.'
      : 'Low road is fast and wet. High road is slow and dry. The dam does not wait.',
    options,
  };
}
