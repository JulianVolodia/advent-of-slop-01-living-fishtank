import { describe, expect, it } from 'vitest';
import {
  MAX_PEBBLE_RADIUS,
  MAX_PEBBLES,
  MIN_PEBBLE_RADIUS,
  SAND_LEVEL,
  type Pebble,
  addPebble,
  createPebble,
} from './pebbles';

describe('createPebble', () => {
  it('keeps the radius within the allowed range', () => {
    for (let i = 0; i < 200; i++) {
      const pebble = createPebble(0, Math.random);
      expect(pebble.radius).toBeGreaterThanOrEqual(MIN_PEBBLE_RADIUS);
      expect(pebble.radius).toBeLessThanOrEqual(MAX_PEBBLE_RADIUS);
    }
  });

  it('makes small pebbles more common than big ones', () => {
    let small = 0;
    const samples = 1000;
    for (let i = 0; i < samples; i++) {
      const radius = createPebble(0).radius;
      if (radius < (MIN_PEBBLE_RADIUS + MAX_PEBBLE_RADIUS) / 2) small++;
    }
    expect(small / samples).toBeGreaterThan(0.5);
  });

  it('lands on the sand at the given x', () => {
    const pebble = createPebble(0.3, () => 0.5);
    expect(pebble.x).toBe(0.3);
    expect(pebble.y).toBeGreaterThan(SAND_LEVEL - MAX_PEBBLE_RADIUS);
    expect(pebble.y).toBeLessThan(SAND_LEVEL + MAX_PEBBLE_RADIUS);
  });

  it('gives each stone a shade between 0 and 1', () => {
    const pebble = createPebble(0, () => 0.7);
    expect(pebble.shade).toBe(0.7);
  });
});

describe('addPebble', () => {
  const stone = (x: number): Pebble => ({ x, y: SAND_LEVEL, radius: 0.02, shade: 0.5 });

  it('adds pebbles to the sand', () => {
    const sand: Pebble[] = [];
    addPebble(sand, stone(0.1));
    expect(sand).toHaveLength(1);
  });

  it('drops the oldest pebble once the sand is full', () => {
    const sand: Pebble[] = [];
    for (let i = 0; i < MAX_PEBBLES; i++) addPebble(sand, stone(i));
    addPebble(sand, stone(999));
    expect(sand).toHaveLength(MAX_PEBBLES);
    expect(sand[0]?.x).toBe(1);
    expect(sand[sand.length - 1]?.x).toBe(999);
  });
});
