// refitCatalog: spend delivery coins at the mill or market on gear that changes the systems —
// drier grain, slower cart wear, a calmer ox, better hay. Each item is bought once per season.

export const REFITS = [
  { id: 'oiledSacks', name: 'Oiled Canvas Sacks', price: 40,
    effect: 'Grain soaks half as fast everywhere.' },
  { id: 'raisedBed', name: 'Raised Cart Bed', price: 38,
    effect: 'Ford crossings wet the grain less than half as much.' },
  { id: 'ironRims', name: 'Iron Wheel Rims', price: 45,
    effect: 'Wheels wear at 45% rate on rock and flood road.' },
  { id: 'spareAxle', name: 'Spare Oak Axle', price: 35,
    effect: 'Axle damage accrues at half rate.' },
  { id: 'brassBell', name: 'Brass Valley Bell', price: 50,
    effect: 'Bramble tires 30% slower; villages pay 10% more.' },
  { id: 'hayRack', name: 'Hay Rack & Salt Lick', price: 25,
    effect: 'Each hay bale restores far more stamina.' },
];

export function refitById(id) {
  return REFITS.find((r) => r.id === id) || null;
}

/** Buy into cart.refits if affordable and not owned. Returns { ok, reason }. */
export function buyRefit(state, id) {
  const item = refitById(id);
  if (!item) return { ok: false, reason: 'no such refit' };
  if (state.cart.refits[id]) return { ok: false, reason: 'already fitted' };
  if (state.coins < item.price) return { ok: false, reason: 'not enough coins' };
  state.coins -= item.price;
  state.cart.refits[id] = true;
  return { ok: true, reason: `${item.name} fitted` };
}

export function ownedRefitNames(cart) {
  return REFITS.filter((r) => cart.refits[r.id]).map((r) => r.name);
}
