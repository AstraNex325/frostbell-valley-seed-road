// Frostbell Valley: static geography and season constants.
// One thawing valley, one ice dam, one mill, five villages waiting for spring seed grain.

export const WORLD = { width: 2560, height: 1600 };
export const TITLE = 'FROSTBELL VALLEY';
export const SUBTITLE =
  'Carry the spring seed grain across the thawing valley, on foot and by ox-cart, before the ice dam breaks and floods the low road.';

// The season clock counts elapsed hours from Day 1, 06:00. The dam gives way at BREACH_HOUR.
export const BREACH_HOUR = 66;
export const CLOCK_START = 6; // 06:00 on day 1
export const HOURS_PER_SECOND = 1 / 2.2; // game hours per real second while the world runs

export const MILL = { id: 'mill', name: 'Valley-Mouth Mill', x: 300, y: 1260, kind: 'mill' };

export const VILLAGES = [
  { id: 'bramblewick', name: 'Bramblewick', x: 650, y: 1010, kind: 'village', smith: true, sacks: 10, basePay: 58 },
  { id: 'stoneford', name: 'Stoneford', x: 1760, y: 1020, kind: 'village', smith: true, sacks: 12, basePay: 78 },
  { id: 'lantern', name: 'Lantern Market', x: 940, y: 430, kind: 'market', smith: true, sacks: 12, basePay: 72 },
  { id: 'highpasture', name: 'Highpasture', x: 2060, y: 540, kind: 'village', smith: false, sacks: 14, basePay: 96 },
  { id: 'bellholme', name: 'Bellholme', x: 2160, y: 1300, kind: 'village', smith: true, sacks: 14, basePay: 104 },
];

// Delivery order for one season: near village first, far east-bank villages as the water rises.
export const DELIVERY_ORDER = ['bramblewick', 'stoneford', 'lantern', 'highpasture', 'bellholme'];

export const LANDMARKS = [
  { id: 'ice-dam', name: 'THE ICE DAM', x: 1285, y: 150, kind: 'dam' },
  { id: 'stone-bridge', name: 'Stone Bridge (high road)', x: 1310, y: 400, kind: 'bridge' },
  { id: 'ford', name: 'Shallows Ford (low road)', x: 1290, y: 1065, kind: 'ford' },
  { id: 'bell-tower', name: 'Frostbell Tower', x: 1080, y: 640, kind: 'tower' },
  { id: 'pinewood', name: 'Pinewood', x: 520, y: 520, kind: 'forest' },
  { id: 'terraces', name: 'Sun Terraces', x: 1900, y: 820, kind: 'terraces' },
  { id: 'mill', name: MILL.name, x: MILL.x, y: MILL.y, kind: 'mill' },
  ...VILLAGES.map((v) => ({ id: v.id, name: v.name, x: v.x, y: v.y, kind: v.kind })),
];

// The meltwater river, north (ice dam) to south. Half-width in world units.
export const RIVER = {
  halfWidth: 58,
  points: [
    [1300, -40], [1260, 220], [1330, 470], [1240, 720],
    [1310, 950], [1265, 1180], [1330, 1420], [1290, 1640],
  ],
};

export const FORD = { x: 1290, y: 1065, radius: 105 };
export const BRIDGE = { x0: 1170, x1: 1460, y0: 366, y1: 434 };

// Roads. kind: 'low' floods when its floodHour passes; 'ridge' is safe but rocky (cart wear);
// 'west'/'east'/'bridge' never flood. floodHour is elapsed season hours, Infinity = never.
export const ROADS = [
  { id: 'mill-road', name: 'Mill Road', kind: 'west', floodHour: Infinity,
    points: [[300, 1260], [470, 1170], [650, 1010]] },
  { id: 'west-track', name: 'West Track', kind: 'west', floodHour: Infinity,
    points: [[300, 1260], [400, 920], [600, 640], [940, 430]] },
  { id: 'low-road-west', name: 'Low Road (west bank)', kind: 'low', floodHour: 18,
    points: [[650, 1010], [880, 1035], [1130, 1060], [1290, 1065], [1460, 1040], [1760, 1020]] },
  { id: 'low-road-east', name: 'Low Road (east bank)', kind: 'low', floodHour: 36,
    points: [[1760, 1020], [1980, 1160], [2160, 1300]] },
  { id: 'ridge-west', name: 'Ridge Road (west)', kind: 'ridge', floodHour: Infinity,
    points: [[650, 1010], [760, 760], [880, 560], [940, 430], [1160, 400]] },
  { id: 'stone-bridge-road', name: 'Stone Bridge', kind: 'bridge', floodHour: Infinity,
    points: [[1160, 400], [1470, 400]] },
  { id: 'ridge-east', name: 'Ridge Road (east)', kind: 'ridge', floodHour: Infinity,
    points: [[1470, 400], [1760, 430], [2060, 540]] },
  { id: 'east-high-road', name: 'East High Road', kind: 'east', floodHour: Infinity,
    points: [[2060, 540], [1990, 800], [1760, 1020]] },
  { id: 'bellholme-track', name: 'Bellholme High Track', kind: 'east', floodHour: Infinity,
    points: [[1760, 1020], [2050, 1120], [2160, 1300]] },
];

// The ford turns too deep for a loaded cart at this elapsed hour; after that only the bridge crosses.
export const FORD_DEEP_HOUR = 27;

export const FORESTS = [
  { x: 520, y: 520, r: 210 }, { x: 210, y: 760, r: 150 }, { x: 2280, y: 300, r: 190 },
  { x: 1620, y: 1320, r: 170 }, { x: 820, y: 1380, r: 160 },
];
export const TERRACES = { x0: 1780, y0: 720, x1: 2060, y1: 930 };

export const START_COINS = 30;
export const START_HAY = 3;
export const HAY_PRICE = 4;
export const REST_HOURS = 2;
