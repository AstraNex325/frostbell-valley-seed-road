// valleyMap: the geography of Frostbell Valley — river, roads, terrain under the wheels,
// and the waypoint graph the objective arrow (and the test autopilot) follows.
// Terrain answers depend on the season hour: a low road is dry, then flooded, then gone.

import { BRIDGE, FORD, FORD_DEEP_HOUR, FORESTS, MILL, RIVER, ROADS, TERRACES, VILLAGES, WORLD } from './config.js';

export const ROAD_HALF_WIDTH = 30;

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}

export function distToPolyline(px, py, points) {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const d = distToSegment(px, py, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

export function polylineLength(points) {
  let sum = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    sum += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
  }
  return sum;
}

/** Nearest road within reach, or null. Returns { road, distance }. */
export function nearestRoad(x, y) {
  let best = null;
  for (const road of ROADS) {
    const d = distToPolyline(x, y, road.points);
    if (d <= ROAD_HALF_WIDTH && (!best || d < best.distance)) best = { road, distance: d };
  }
  return best;
}

export function isFlooded(road, hour) {
  return road.kind === 'low' && hour >= road.floodHour;
}

export function fordPassable(hour) {
  return hour < FORD_DEEP_HOUR;
}

/**
 * Terrain at a point at a season hour.
 * kind: bridge | ford | water | flooded | lowRoad | ridgeRoad | road | forest | terrace | grass
 * speed: multiplier on cart/foot speed. passable=false only for deep river water.
 */
export function terrainAt(x, y, hour) {
  if (x >= BRIDGE.x0 && x <= BRIDGE.x1 && y >= BRIDGE.y0 && y <= BRIDGE.y1) {
    return { kind: 'bridge', speed: 1, passable: true, road: null };
  }
  const fordDist = Math.hypot(x - FORD.x, y - FORD.y);
  const riverDist = distToPolyline(x, y, RIVER.points);
  if (fordDist <= FORD.radius && riverDist <= RIVER.halfWidth + 26) {
    if (!fordPassable(hour)) return { kind: 'water', speed: 0, passable: false, road: null, deepFord: true };
    return { kind: 'ford', speed: 0.5, passable: true, road: null };
  }
  if (riverDist <= RIVER.halfWidth) {
    return { kind: 'water', speed: 0, passable: false, road: null };
  }
  const near = nearestRoad(x, y);
  if (near) {
    const { road } = near;
    if (isFlooded(road, hour)) return { kind: 'flooded', speed: 0.42, passable: true, road };
    if (road.kind === 'low') return { kind: 'lowRoad', speed: 1, passable: true, road };
    if (road.kind === 'ridge') return { kind: 'ridgeRoad', speed: 0.84, passable: true, road };
    return { kind: 'road', speed: 1, passable: true, road };
  }
  for (const f of FORESTS) {
    if (Math.hypot(x - f.x, y - f.y) <= f.r) return { kind: 'forest', speed: 0.46, passable: true, road: null };
  }
  if (x >= TERRACES.x0 && x <= TERRACES.x1 && y >= TERRACES.y0 && y <= TERRACES.y1) {
    return { kind: 'terrace', speed: 0.7, passable: true, road: null };
  }
  return { kind: 'grass', speed: 0.64, passable: true, road: null };
}

export function clampToWorld(p) {
  p.x = Math.max(24, Math.min(WORLD.width - 24, p.x));
  p.y = Math.max(24, Math.min(WORLD.height - 24, p.y));
  return p;
}

// ---- waypoint graph over the roads (objective guidance + autopilot) ----
export const NODES = {
  mill: { x: MILL.x, y: MILL.y },
  bramblewick: { x: 650, y: 1010 },
  lantern: { x: 940, y: 430 },
  bridgeWest: { x: 1160, y: 400 },
  bridgeEast: { x: 1470, y: 400 },
  highpasture: { x: 2060, y: 540 },
  stoneford: { x: 1760, y: 1020 },
  bellholme: { x: 2160, y: 1300 },
  fordWest: { x: 1130, y: 1060 },
  fordEast: { x: 1460, y: 1040 },
};

const roadById = Object.fromEntries(ROADS.map((r) => [r.id, r]));
function edge(a, b, roadId, points) {
  const road = roadById[roadId];
  return { a, b, roadId, kind: road.kind, floodHour: road.floodHour, points, length: polylineLength(points) };
}

export const EDGES = [
  edge('mill', 'bramblewick', 'mill-road', roadById['mill-road'].points),
  edge('mill', 'lantern', 'west-track', roadById['west-track'].points),
  edge('bramblewick', 'lantern', 'ridge-west', [[650, 1010], [760, 760], [880, 560], [940, 430]]),
  edge('lantern', 'bridgeWest', 'ridge-west', [[940, 430], [1160, 400]]),
  edge('bridgeWest', 'bridgeEast', 'stone-bridge-road', roadById['stone-bridge-road'].points),
  edge('bridgeEast', 'highpasture', 'ridge-east', roadById['ridge-east'].points),
  edge('highpasture', 'stoneford', 'east-high-road', roadById['east-high-road'].points),
  edge('stoneford', 'bellholme', 'low-road-east', roadById['low-road-east'].points),
  edge('stoneford', 'bellholme', 'bellholme-track', roadById['bellholme-track'].points),
  edge('bramblewick', 'fordWest', 'low-road-west', [[650, 1010], [880, 1035], [1130, 1060]]),
  edge('fordWest', 'fordEast', 'low-road-west', [[1130, 1060], [1290, 1065], [1460, 1040]]),
  edge('fordEast', 'stoneford', 'low-road-west', [[1460, 1040], [1760, 1020]]),
];

function edgeCost(e, hour) {
  if (e.roadId === 'low-road-west' && e.a === 'fordWest' && !fordPassable(hour)) return Infinity;
  let cost = e.length;
  if (e.kind === 'low' && hour >= e.floodHour) cost *= 2.4; // flooded: slow, wet, damaging
  if (e.kind === 'ridge') cost *= 1.18; // rocky climb
  return cost;
}

/**
 * Cheapest route between two graph nodes at a season hour.
 * Returns { waypoints: [{x,y}...], length, usesFord, usesBridge, floodedLength } or null.
 */
export function findRoute(fromId, toId, hour) {
  const dist = { [fromId]: 0 };
  const prev = {};
  const visited = new Set();
  while (true) {
    let node = null, best = Infinity;
    for (const id of Object.keys(dist)) {
      if (!visited.has(id) && dist[id] < best) { best = dist[id]; node = id; }
    }
    if (node === null) break;
    if (node === toId) break;
    visited.add(node);
    for (const e of EDGES) {
      let next = null;
      if (e.a === node) next = e.b;
      else if (e.b === node) next = e.a;
      else continue;
      const c = edgeCost(e, hour);
      if (!Number.isFinite(c)) continue;
      if (dist[next] === undefined || dist[node] + c < dist[next]) {
        dist[next] = dist[node] + c;
        prev[next] = { from: node, edge: e };
      }
    }
  }
  if (dist[toId] === undefined) return null;
  const legs = [];
  let cur = toId;
  while (cur !== fromId) {
    const p = prev[cur];
    legs.unshift({ edge: p.edge, forward: p.edge.a === p.from });
    cur = p.from;
  }
  const waypoints = [];
  let length = 0, floodedLength = 0, usesFord = false, usesBridge = false;
  for (const leg of legs) {
    const pts = leg.forward ? leg.edge.points : [...leg.edge.points].reverse();
    for (const [x, y] of pts) {
      const last = waypoints[waypoints.length - 1];
      if (!last || Math.hypot(x - last.x, y - last.y) > 4) waypoints.push({ x, y });
    }
    length += leg.edge.length;
    if (leg.edge.kind === 'low' && hour >= leg.edge.floodHour) floodedLength += leg.edge.length;
    if (leg.edge.a === 'fordWest' || leg.edge.b === 'fordWest') usesFord = true;
    if (leg.edge.roadId === 'stone-bridge-road') usesBridge = true;
  }
  return { waypoints, length, usesFord, usesBridge, floodedLength, cost: dist[toId] };
}

/** Nearest graph node id to a point (for guidance from wherever the cart stands). */
export function nearestNode(x, y) {
  let best = null, bestD = Infinity;
  for (const [id, n] of Object.entries(NODES)) {
    const d = Math.hypot(x - n.x, y - n.y);
    if (d < bestD) { bestD = d; best = id; }
  }
  return best;
}

export function placeById(id) {
  if (id === 'mill') return MILL;
  return VILLAGES.find((v) => v.id === id) || null;
}
