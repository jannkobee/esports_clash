export const VILLAGE_MARKET_STALLS=[
  {id:'produce',x:18.4,z:20,w:1.6,d:1,color:'#b5764d',canvas:'#b77b49'},
  {id:'bread',x:27.8,z:19.1,w:1.5,d:1,color:'#a78256',canvas:'#5e8578'},
  {id:'fish',x:24.5,z:26.5,w:2,d:1,color:'#76928d',canvas:'#c2ac72'},
] as const;

/**
 * Fontessa's B piazza (owner, 2026-12-19): "anchor the market, open the plaza". Two stalls stand flush against the
 * Market House, a cart parked against an olive planter breaks the long north-south sightline, a produce display sits
 * under an awning on the bakery wall, and the fountain ring is left open apart from a bench and potted citrus trees.
 * Each entry is the piece's collision volume; the drawing in fpsFontessaMarketSquare.ts stays inside it.
 */
export const FONTESSA_MARKET_HOUSE_FACE = 16.89;
export const FONTESSA_MARKET_STALLS = [
  { id: 'frutta', minZ: 27.95, maxZ: 29.95, canvas: '#a85a45' },
  { id: 'formaggi', minZ: 30.2, maxZ: 32.1, canvas: '#6f7d58' },
] as const;
export const FONTESSA_MARKET_STALL_DEPTH = .95;
export const FONTESSA_MARKET_STALL_HEIGHT = 1;
export const FONTESSA_MARKET_PROPS = {
  planter: { minX: 19.6, maxX: 21, minZ: 26.5, maxZ: 27.9, height: .62 },
  cart: { minX: 21, maxX: 24.1, minZ: 26.95, maxZ: 28, height: 1.12 },
  // Crates stacked at the cart's planter end: full cover there, half cover over the rest of the bed.
  cartLoad: { minX: 21.12, maxX: 21.78, minZ: 27.08, maxZ: 27.87, height: 1.62 },
  bench: { minX: 24, maxX: 25.9, minZ: 16.55, maxZ: 17, height: .47 },
  display: { minX: 22.4, maxX: 25, minZ: 13.35, maxZ: 13.95, height: .86 },
} as const;
export const FONTESSA_MARKET_CITRUS = [
  { id: 'bench-west', x: 23.55, z: 16.78 },
  { id: 'bench-east', x: 26.35, z: 16.78 },
  { id: 'fountain-west', x: 18.7, z: 22.6 },
] as const;
export const FONTESSA_MARKET_CITRUS_RADIUS = .27;
export const FONTESSA_MARKET_CITRUS_HEIGHT = .55;
/** Coopered barrels against the annex podium beside the crate stack. The jutting house's corner keeps clear for the balcony crate climb. */
export const FONTESSA_MARKET_BARRELS = [
  { id: 'podium-0', x: 13.45, z: 24 },
  { id: 'podium-1', x: 14.18, z: 24.05 },
] as const;
export const FONTESSA_MARKET_BARREL_RADIUS = .34;
export const FONTESSA_MARKET_BARREL_HEIGHT = .95;
export const FONTESSA_MARKET_CORNER_POTS = [{ id: 'seam', x: 27.66, z: 25.84, radius: .26, height: .5 }] as const;
