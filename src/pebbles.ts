// Pebbles dropped with shift + click. They sink to the sand and stay there, in the same tank space as the fish.

export const MAX_PEBBLES = 30;

export const MIN_PEBBLE_RADIUS = 0.008;
export const MAX_PEBBLE_RADIUS = 0.035;

// Roughly where the sand is in tank space (see the sand line in aquarium.frag.glsl), minus the bottom of the tank.
export const SAND_LEVEL = -0.36;

export interface Pebble {
  x: number;
  y: number;
  radius: number;
  // 0 dark, 1 light: each stone has its own colour.
  shade: number;
}

export function createPebble(x: number, random: () => number = Math.random): Pebble {
  const radius = MIN_PEBBLE_RADIUS + (MAX_PEBBLE_RADIUS - MIN_PEBBLE_RADIUS) * random() ** 2;
  return {
    x,
    // Rests on the sand, sitting a little into it.
    y: SAND_LEVEL + radius * 0.4,
    radius,
    shade: random(),
  };
}

// Adds a pebble, dropping the oldest one once the sand is full.
export function addPebble(pebbles: Pebble[], pebble: Pebble): void {
  if (pebbles.length >= MAX_PEBBLES) pebbles.shift();
  pebbles.push(pebble);
}
