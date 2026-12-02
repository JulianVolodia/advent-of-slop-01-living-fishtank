// Living fishtank: a 2.5D aquarium drawn in a WebGL shader with three.js.
// Move the pointer to shift the layers (parallax) and scare the fish, click to drop food.
import * as THREE from 'three';
import fragmentSource from './aquarium.frag.glsl?raw';
import { MAX_FISH, MAX_FOOD, type Fish, type Food, createFish, stepFish, stepFood } from './fish';
import { MAX_PEBBLES, type Pebble, addPebble, createPebble } from './pebbles';

const vertexSource = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FISH_COUNT = 18;

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');
start(app);

function start(root: HTMLElement): void {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    const message = document.createElement('p');
    message.textContent = 'This aquarium needs WebGL, and this browser does not offer it.';
    root.replaceChildren(message);
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  root.replaceChildren(renderer.domElement);

  const fishVectors = Array.from({ length: MAX_FISH }, () => new THREE.Vector4());
  const headingVectors = Array.from({ length: MAX_FISH }, () => new THREE.Vector4());
  const panicValues = Array.from({ length: MAX_FISH }, () => 0);
  const foodVectors = Array.from({ length: MAX_FOOD }, () => new THREE.Vector4());
  const pebbleVectors = Array.from({ length: MAX_PEBBLES }, () => new THREE.Vector4());

  const uniforms = {
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uParallax: { value: new THREE.Vector2() },
    uFishCount: { value: 0 },
    uFish: { value: fishVectors },
    uFishDir: { value: headingVectors },
    uFishPanic: { value: panicValues },
    uFoodCount: { value: 0 },
    uFood: { value: foodVectors },
    uPebbleCount: { value: 0 },
    uPebbles: { value: pebbleVectors },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vertexSource,
    // The sizes are compiled into the shader; the uniform arrays need them.
    fragmentShader: `#define MAX_FISH ${MAX_FISH}\n#define MAX_FOOD ${MAX_FOOD}\n#define MAX_PEBBLES ${MAX_PEBBLES}\n${fragmentSource}`,
    depthTest: false,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // Tank space: x from -aspect/2 to aspect/2, y from -0.5 to 0.5.
  const bounds = { halfWidth: 0.5, halfHeight: 0.5 };
  const fish: Fish[] = Array.from({ length: FISH_COUNT }, () => createFish(bounds));
  const food: Food[] = [];
  const pebbles: Pebble[] = [];
  const pointer = { x: 0, y: 0, active: false };
  const parallaxTarget = new THREE.Vector2();

  function resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height);
    const aspect = width / height;
    uniforms.uAspect.value = aspect;
    bounds.halfWidth = aspect / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function setPointer(event: PointerEvent): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const aspect = uniforms.uAspect.value;
    pointer.x = (event.clientX / width - 0.5) * aspect;
    pointer.y = 0.5 - event.clientY / height;
    parallaxTarget.set(event.clientX / width - 0.5, 0.5 - event.clientY / height);
    pointer.active = true;
  }

  window.addEventListener('pointermove', setPointer);
  window.addEventListener('pointerdown', (event) => {
    setPointer(event);
    if (event.shiftKey) {
      // Shift + click drops a pebble that settles on the sand.
      addPebble(pebbles, createPebble(pointer.x));
      root.dataset.pebbles = String(pebbles.length);
      return;
    }
    if (food.length >= MAX_FOOD) food.shift();
    food.push({ x: pointer.x, y: pointer.y });
    root.dataset.food = String(food.length);
  });
  window.addEventListener('pointerout', (event) => {
    if (event.relatedTarget === null) pointer.active = false;
  });

  let time = 0;
  let last: number | null = null;

  renderer.setAnimationLoop((now: number) => {
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    for (const f of fish) stepFish(f, dt, bounds, food, pointer);
    stepFood(food, dt, bounds, fish);

    // Ease the parallax so the layers glide instead of jumping.
    uniforms.uParallax.value.lerp(parallaxTarget, Math.min(1, dt * 4));

    // Far fish first, so near ones are painted over them.
    const sorted = [...fish].sort((a, b) => b.depth - a.depth);
    sorted.forEach((f, i) => {
      const speed = Math.hypot(f.vx, f.vy);
      const fx = speed > 1e-4 ? f.vx / speed : 1;
      const fy = speed > 1e-4 ? f.vy / speed : 0;
      fishVectors[i]?.set(f.x, f.y, f.size, f.depth);
      headingVectors[i]?.set(fx, fy, f.phase, f.hue);
      panicValues[i] = f.panic;
    });
    uniforms.uFishCount.value = sorted.length;

    food.forEach((pellet, i) => foodVectors[i]?.set(pellet.x, pellet.y, 0, 0));
    uniforms.uFoodCount.value = food.length;

    pebbles.forEach((stone, i) => pebbleVectors[i]?.set(stone.x, stone.y, stone.radius, stone.shade));
    uniforms.uPebbleCount.value = pebbles.length;

    uniforms.uTime.value = time;
    renderer.render(scene, camera);
  });
}
