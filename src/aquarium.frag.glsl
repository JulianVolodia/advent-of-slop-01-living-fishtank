// The whole aquarium, painted per pixel. MAX_FISH and MAX_FOOD are defined from main.ts.
// Layers, back to front: water, light rays, sand with caustics, fish, food, seaweed in front, bubbles.
// Each layer moves a different amount with uParallax, which gives the 2.5D depth.

precision highp float;

varying vec2 vUv;

uniform float uTime;
uniform float uAspect;
uniform vec2 uParallax;
uniform int uFishCount;
uniform vec4 uFish[MAX_FISH];      // x, y, size, depth
uniform vec4 uFishDir[MAX_FISH];   // forward x, forward y, phase, hue
uniform float uFishPanic[MAX_FISH]; // 0 calm, 1 fleeing
uniform int uFoodCount;
uniform vec4 uFood[MAX_FOOD];      // x, y
uniform int uPebbleCount;
uniform vec4 uPebbles[MAX_PEBBLES]; // x, y, radius, shade

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.02;
    a *= 0.5;
  }
  return v;
}

// Caustic light pattern on the sand, from a few warped sine layers.
float caustic(vec2 uv, float t) {
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.005;
  for (int n = 0; n < 5; n++) {
    float tt = t * (1.0 - 3.5 / float(n + 1));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 5.0;
  c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}

vec3 palette(float t) {
  return 0.5 + 0.5 * cos(6.2831853 * (t + vec3(0.0, 0.33, 0.67)));
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float yUp = vUv.y;

  // Water: deep at the bottom, lighter towards the surface.
  vec3 deep = vec3(0.02, 0.13, 0.21);
  vec3 mid = vec3(0.07, 0.40, 0.50);
  vec3 surface = vec3(0.35, 0.78, 0.80);
  vec3 col = mix(deep, mid, smoothstep(0.0, 0.6, yUp));
  col = mix(col, surface, smoothstep(0.75, 1.0, yUp) * 0.5);

  // Light rays from the surface, far layer: barely moves with the pointer.
  vec2 rayUv = p + uParallax * 0.02;
  float streak = fbm(vec2(rayUv.x * 6.0 + 0.4 * sin(rayUv.y * 3.0 + uTime * 0.2), uTime * 0.02));
  streak = smoothstep(0.45, 0.8, streak);
  col += vec3(0.6, 0.9, 0.85) * streak * 0.22 * smoothstep(0.2, 1.0, yUp);

  // Sand with caustics on it, a bit more parallax than the rays.
  float sandLine = 0.12 + 0.04 * fbm(vec2(vUv.x * 3.0, 0.5));
  float sandMask = smoothstep(sandLine + 0.01, sandLine - 0.01, yUp);
  vec3 sand = vec3(0.55, 0.45, 0.30) * (0.75 + 0.25 * fbm(vec2(vUv.x * 14.0, yUp * 6.0)));
  vec2 causticUv = (vUv + uParallax * 0.03) * vec2(uAspect, 1.0) * 0.75;
  float caust = caustic(causticUv, uTime * 0.4);
  col = mix(col, sand + vec3(0.55, 0.9, 0.85) * caust * 0.35, sandMask);

  // Pebbles lying on the sand, each one a little different in colour and size.
  for (int i = 0; i < MAX_PEBBLES; i++) {
    if (i >= uPebbleCount) break;
    vec4 pb = uPebbles[i];
    vec2 q = p - pb.xy;
    // Slightly flattened, so they read as stones lying down.
    float d = length(q * vec2(1.0, 1.4)) - pb.z;
    float a = 1.0 - smoothstep(-0.002, 0.002, d);
    // A soft light spot on the upper left of each stone.
    float highlight = max(0.0, 1.0 - length(q + vec2(pb.z, -pb.z) * 0.4) / pb.z) * 0.25;
    vec3 stone = mix(vec3(0.28, 0.27, 0.26), vec3(0.62, 0.58, 0.52), pb.w) + highlight;
    col = mix(col, stone * (0.85 + 0.15 * caust), a);
  }

  // Fish, drawn back to front as given (main.ts sorts them by depth).
  for (int i = 0; i < MAX_FISH; i++) {
    if (i >= uFishCount) break;
    vec4 fa = uFish[i];
    vec4 fb = uFishDir[i];
    float depth = fa.w;
    float s = fa.z;

    // Near fish move more with the pointer than far ones.
    vec2 fp = fa.xy + uParallax * 0.05 * (1.0 - depth);
    vec2 delta = p - fp;
    vec2 fwd = normalize(fb.xy);
    vec2 side = vec2(-fwd.y, fwd.x);

    // Local coordinates in fish lengths: head at +x, tail at -x.
    float lx = dot(delta, fwd) / s;
    float ly = dot(delta, side) / s;

    // The body bends side to side, more towards the tail. A fleeing fish thrashes its tail.
    float panic = uFishPanic[i];
    float wiggle = sin(uTime * (6.0 + 10.0 * panic) + fb.z - lx * 3.0)
      * (0.12 + 0.15 * panic) * clamp(-lx, 0.0, 1.0);
    ly -= wiggle;

    // Body: an ellipse about one fish long. The distance is in fish lengths.
    float bodyD = (length(vec2(lx / 0.5, ly / 0.2)) - 1.0) * 0.2;

    // Tail: a fan that opens up away from the body.
    float tailHalf = 0.45 * clamp((-0.4 - lx) / 0.6, 0.0, 1.0);
    float tailD = abs(ly) - tailHalf;
    float inTail = step(lx, -0.4) * step(-1.0, lx);
    float tailMask = inTail * (1.0 - smoothstep(-0.01, 0.01, tailD));

    float bodyMask = 1.0 - smoothstep(-0.01, 0.01, bodyD);
    float mask = max(bodyMask, tailMask);
    if (mask < 0.001) continue;

    float eyeMask = 1.0 - smoothstep(0.0, 0.02, length(vec2(lx - 0.28, ly - 0.05)) - 0.05);

    vec3 base = palette(fb.w);
    vec3 fishCol = mix(base, vec3(1.0), smoothstep(-0.05, -0.2, ly) * 0.35);
    fishCol *= 0.85 + 0.15 * sin(lx * 14.0 + ly * 6.0);
    fishCol = mix(fishCol, vec3(0.02, 0.03, 0.05), eyeMask);

    // Far fish fade into the water.
    vec3 fog = vec3(0.10, 0.42, 0.50);
    fishCol = mix(fishCol, fog, depth * 0.55);

    col = mix(col, fishCol, mask * 0.95);
  }

  // Food pellets drifting down.
  for (int i = 0; i < MAX_FOOD; i++) {
    if (i >= uFoodCount) break;
    float d = length(p - uFood[i].xy) - 0.012;
    float a = 1.0 - smoothstep(-0.003, 0.003, d);
    col = mix(col, vec3(0.92, 0.62, 0.25), a);
  }

  // Seaweed in front of everything, the closest layer: it moves the most with the pointer.
  float weed = 0.0;
  for (int i = 0; i < 5; i++) {
    float x0 = (hash(vec2(float(i), 3.1)) - 0.5) * uAspect * 0.95;
    float h = 0.25 + 0.3 * hash(vec2(float(i), 7.7));
    float ry = vUv.y / h;
    if (ry > 1.0) continue;
    float sway = sin(uTime * 0.8 + float(i) + vUv.y * 4.0) * 0.03 * ry;
    float x = x0 + uParallax.x * 0.08 * ry;
    float dx = p.x - (x + sway);
    float width = 0.03 * (1.0 - 0.7 * ry);
    weed = max(weed, 1.0 - smoothstep(width * 0.5, width, abs(dx)));
  }
  col = mix(col, vec3(0.05, 0.30, 0.16) * (0.8 + 0.2 * vUv.y), weed * 0.9);

  // Bubbles rising from the sand, the closest layer.
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float bx = hash(vec2(fi, 1.0));
    float speed = 0.05 + 0.1 * hash(vec2(fi, 2.0));
    float by = fract(hash(vec2(fi, 4.0)) - uTime * speed);
    vec2 bp = vec2((bx - 0.5) * uAspect + sin(uTime * 0.7 + fi) * 0.02, by - 0.5) + uParallax * 0.06;
    float r = 0.008 + 0.012 * hash(vec2(fi, 5.0));
    float d = length(p - bp) - r;
    float rim = 1.0 - smoothstep(0.0, 0.003, abs(d));
    float body = (1.0 - smoothstep(-0.003, 0.0, d)) * 0.05;
    col += vec3(0.8, 0.95, 1.0) * (rim * 0.6 + body);
  }

  // Dark corners, like the glass of a tank.
  float vignette = smoothstep(1.2, 0.35, length((vUv - 0.5) * vec2(1.0, 1.1)));
  col *= vignette;

  gl_FragColor = vec4(col, 1.0);
}
