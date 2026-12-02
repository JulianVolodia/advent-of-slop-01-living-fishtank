import { describe, expect, it } from 'vitest';
import { type Fish, type Food, createFish, stepFish, stepFood } from './fish';

const bounds = { halfWidth: 0.9, halfHeight: 0.5 };
const noPointer = { x: 0, y: 0, active: false };

function fishAt(x: number, y: number, depth = 0): Fish {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    size: 0.07,
    depth,
    phase: 0,
    hue: 0,
    tx: x,
    ty: y,
    retarget: 100,
    panic: 0,
  };
}

describe('createFish', () => {
  it('places fish inside the tank with sizes and depths in range', () => {
    for (let i = 0; i < 200; i++) {
      const fish = createFish(bounds);
      expect(Math.abs(fish.x)).toBeLessThanOrEqual(bounds.halfWidth);
      expect(Math.abs(fish.y)).toBeLessThanOrEqual(bounds.halfHeight);
      expect(fish.depth).toBeGreaterThanOrEqual(0);
      expect(fish.depth).toBeLessThanOrEqual(1);
      expect(fish.size).toBeGreaterThan(0);
      expect(fish.size).toBeLessThanOrEqual(0.09);
    }
  });

  it('makes far fish smaller than near fish of the same random draw', () => {
    const random = Math.random;
    try {
      Math.random = () => 0.5;
      const near = createFish(bounds);
      Math.random = () => 0.99;
      const far = createFish(bounds);
      expect(near.depth).toBeLessThan(far.depth);
      expect(far.size).toBeLessThan(near.size);
    } finally {
      Math.random = random;
    }
  });
});

describe('stepFish', () => {
  it('moves a fish toward its target', () => {
    const fish = fishAt(0, 0);
    fish.tx = 0.6;
    fish.ty = 0;
    for (let i = 0; i < 60; i++) stepFish(fish, 1 / 60, bounds, [], noPointer);
    expect(fish.x).toBeGreaterThan(0.1);
  });

  it('never leaves the tank, even with a target outside it', () => {
    const fish = fishAt(0, 0);
    fish.tx = 50;
    fish.ty = -50;
    for (let i = 0; i < 600; i++) stepFish(fish, 1 / 60, bounds, [], noPointer);
    expect(Math.abs(fish.x)).toBeLessThanOrEqual(bounds.halfWidth + 1e-9);
    expect(Math.abs(fish.y)).toBeLessThanOrEqual(bounds.halfHeight + 1e-9);
  });

  it('turns back from the glass instead of pressing against it', () => {
    const fish = fishAt(bounds.halfWidth - 0.01, 0);
    fish.tx = 50;
    fish.ty = 0;
    let lowestX = fish.x;
    for (let i = 0; i < 120; i++) {
      stepFish(fish, 1 / 60, bounds, [], noPointer);
      lowestX = Math.min(lowestX, fish.x);
    }
    expect(lowestX).toBeLessThan(bounds.halfWidth - 0.05);
  });

  it('swims to the nearest pellet of food in range', () => {
    const fish = fishAt(0, 0);
    fish.tx = -0.8;
    fish.ty = 0;
    const food: Food[] = [{ x: 0.3, y: 0 }];
    for (let i = 0; i < 60; i++) stepFish(fish, 1 / 60, bounds, food, noPointer);
    expect(fish.x).toBeGreaterThan(0);
  });

  it('scatters away from an active pointer', () => {
    const fish = fishAt(0.05, 0);
    fish.tx = 0.05;
    fish.ty = 0;
    const pointer = { x: 0, y: 0, active: true };
    stepFish(fish, 1 / 60, bounds, [], pointer);
    expect(fish.vx).toBeGreaterThan(0);
  });

  it('is slower the further away the fish is', () => {
    const near = fishAt(0, 0, 0);
    const far = fishAt(0, 0, 1);
    near.tx = far.tx = 0.8;
    near.ty = far.ty = 0;
    for (let i = 0; i < 120; i++) {
      stepFish(near, 1 / 60, bounds, [], noPointer);
      stepFish(far, 1 / 60, bounds, [], noPointer);
    }
    expect(Math.abs(far.vx)).toBeLessThan(Math.abs(near.vx));
  });
});

describe('fleeing from the pointer', () => {
  const pointerAt = (x: number, y: number) => ({ x, y, active: true });

  it('starts panicking when the pointer comes within the flee radius', () => {
    const fish = fishAt(0.1, 0);
    stepFish(fish, 1 / 60, bounds, [], pointerAt(0, 0));
    expect(fish.panic).toBe(1);
  });

  it('stays calm when the pointer is out of reach', () => {
    const fish = fishAt(0.6, 0);
    stepFish(fish, 1 / 60, bounds, [], pointerAt(0, 0));
    expect(fish.panic).toBe(0);
  });

  it('darts away from the pointer, whatever its goal was', () => {
    const fish = fishAt(0.1, 0);
    fish.tx = -0.8;
    fish.ty = 0;
    for (let i = 0; i < 30; i++) stepFish(fish, 1 / 60, bounds, [], pointerAt(0, 0));
    expect(fish.x).toBeGreaterThan(0.1);
  });

  it('swims faster while panicking than when calm', () => {
    const calm = fishAt(0.8, 0);
    const scared = fishAt(0.1, 0);
    calm.tx = 0.8;
    calm.ty = 0;
    scared.tx = 0.8;
    scared.ty = 0;
    stepFish(calm, 1 / 60, bounds, [], noPointer);
    stepFish(scared, 1 / 60, bounds, [], pointerAt(0, 0));
    expect(Math.hypot(scared.vx, scared.vy)).toBeGreaterThan(Math.hypot(calm.vx, calm.vy) * 1.5);
  });

  it('calms down again after getting away', () => {
    const fish = fishAt(0.1, 0);
    stepFish(fish, 1 / 60, bounds, [], pointerAt(0, 0));
    for (let i = 0; i < 120; i++) stepFish(fish, 1 / 60, bounds, [], noPointer);
    expect(fish.panic).toBe(0);
  });
});

describe('stepFood', () => {
  it('sinks food slowly', () => {
    const food: Food[] = [{ x: 0, y: 0.2 }];
    stepFood(food, 1, bounds, []);
    expect(food[0]?.y).toBeCloseTo(0.15);
  });

  it('removes food that reaches the bottom of the tank', () => {
    const food: Food[] = [{ x: 0, y: -bounds.halfHeight + 0.01 }];
    stepFood(food, 1, bounds, []);
    expect(food).toHaveLength(0);
  });

  it('removes food that a fish has eaten', () => {
    const food: Food[] = [{ x: 0.1, y: 0 }];
    stepFood(food, 0.001, bounds, [fishAt(0.1, 0)]);
    expect(food).toHaveLength(0);
  });

  it('keeps food that no fish is near', () => {
    const food: Food[] = [{ x: 0.5, y: 0 }];
    stepFood(food, 0.001, bounds, [fishAt(-0.5, 0)]);
    expect(food).toHaveLength(1);
  });
});
