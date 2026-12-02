// The fish and the food, simulated in the same space the shader draws them in:
// x from -aspect/2 to aspect/2, y from -0.5 to 0.5, with the tank centred on 0,0.
// The further away a fish is (depth 1), the smaller and slower it is, which is what sells the 2.5D.

export const MAX_FISH = 24;
export const MAX_FOOD = 12;

// Within this distance of the pointer a fish panics and darts away from it.
export const FLEE_RADIUS = 0.3;

export interface Fish {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  depth: number;
  phase: number;
  hue: number;
  tx: number;
  ty: number;
  retarget: number;
  // 0 calm, 1 fleeing from the pointer. It fades out after the fish gets away.
  panic: number;
}

export interface Food {
  x: number;
  y: number;
}

export interface Pointer {
  x: number;
  y: number;
  active: boolean;
}

export interface Bounds {
  halfWidth: number;
  halfHeight: number;
}

const random = (min: number, max: number): number => min + Math.random() * (max - min);

export function createFish(bounds: Bounds): Fish {
  const depth = Math.random();
  return {
    x: random(-bounds.halfWidth, bounds.halfWidth),
    y: random(-bounds.halfHeight * 0.8, bounds.halfHeight * 0.8),
    vx: 0,
    vy: 0,
    size: random(0.05, 0.09) * (1 - 0.45 * depth),
    depth,
    phase: random(0, Math.PI * 2),
    hue: Math.random(),
    tx: 0,
    ty: 0,
    retarget: 0,
    panic: 0,
  };
}

export function pickTarget(fish: Fish, bounds: Bounds): void {
  fish.tx = random(-bounds.halfWidth * 0.9, bounds.halfWidth * 0.9);
  fish.ty = random(-bounds.halfHeight * 0.75, bounds.halfHeight * 0.75);
  fish.retarget = random(2, 6);
}

// One step of the simulation. A fish near the pointer flees from it at a burst of speed;
// otherwise it swims to its goal, or to the nearest pellet of food, and eats it.
// Near the glass it always turns back in.
export function stepFish(
  fish: Fish,
  dt: number,
  bounds: Bounds,
  food: Food[],
  pointer: Pointer,
): void {
  const cruise = (0.12 + 0.1 * (1 - fish.depth)) * (1 - 0.35 * fish.depth);

  const distToPointer = pointer.active ? Math.hypot(fish.x - pointer.x, fish.y - pointer.y) : Infinity;
  if (distToPointer < FLEE_RADIUS) {
    fish.panic = 1;
  } else {
    fish.panic = Math.max(0, fish.panic - dt * 0.6);
  }

  let steerX: number;
  let steerY: number;

  if (fish.panic > 0 && distToPointer < FLEE_RADIUS) {
    // Dart straight away from the pointer, ignoring goal and food.
    steerX = fish.x - pointer.x;
    steerY = fish.y - pointer.y;
    if (Math.hypot(steerX, steerY) < 1e-4) steerX = Math.sign(fish.x) || 1;
  } else {
    fish.retarget -= dt;
    if (fish.retarget <= 0) pickTarget(fish, bounds);

    let gx = fish.tx - fish.x;
    let gy = fish.ty - fish.y;

    let nearest: Food | null = null;
    let nearestDist = 0.8;
    for (const pellet of food) {
      const d = Math.hypot(pellet.x - fish.x, pellet.y - fish.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = pellet;
      }
    }
    if (nearest !== null) {
      gx = nearest.x - fish.x;
      gy = nearest.y - fish.y;
    }

    steerX = gx;
    steerY = gy;
  }

  // Near the glass, never steer outwards: turn back in.
  const edgeX = bounds.halfWidth - Math.abs(fish.x);
  const edgeY = bounds.halfHeight - Math.abs(fish.y);
  if (edgeX < 0.15 && Math.sign(steerX) === Math.sign(fish.x)) steerX = -steerX;
  if (edgeY < 0.12 && Math.sign(steerY) === Math.sign(fish.y)) steerY = -steerY;

  const steerLength = Math.hypot(steerX, steerY) || 1;
  // A panicking fish is faster and turns sharper.
  const speed = cruise * (1 + 2.5 * fish.panic);
  const wantVx = (steerX / steerLength) * speed;
  const wantVy = (steerY / steerLength) * speed;

  const turn = Math.min(1, dt * (1.8 + 8 * fish.panic));
  fish.vx += (wantVx - fish.vx) * turn;
  fish.vy += (wantVy - fish.vy) * turn;

  fish.x += fish.vx * dt;
  fish.y += fish.vy * dt;
  fish.x = Math.max(-bounds.halfWidth, Math.min(bounds.halfWidth, fish.x));
  fish.y = Math.max(-bounds.halfHeight, Math.min(bounds.halfHeight, fish.y));
}

// Food sinks slowly and is removed once it is eaten or reaches the sand.
export function stepFood(food: Food[], dt: number, bounds: Bounds, fish: Fish[]): void {
  for (let i = food.length - 1; i >= 0; i--) {
    const pellet = food[i];
    if (pellet === undefined) continue;
    pellet.y -= 0.05 * dt;
    const eaten = fish.some((f) => Math.hypot(f.x - pellet.x, f.y - pellet.y) < f.size * 0.8);
    if (eaten || pellet.y < -bounds.halfHeight) food.splice(i, 1);
  }
}
