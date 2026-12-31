// All motion happens here, on the GPU. The timeline only moves the uniforms.

const COMMON = /* glsl */ `
#define PI 3.14159265
uniform float uTime, uMotion, uAppear, uToHeart, uToField, uToSwirl, uToFrame;
uniform float uTurn, uPulse, uSwirlR, uHeart, uFieldW, uFrameW;
uniform vec2 uTan, uFrameC, uFrameS, uReach;
uniform vec3 uStage;
const float GROUND = -3.0;
const float HALF_H = ${(643 / 1920 / 2).toFixed(6)};
const vec3 NIGHT = vec3(0.022, 0.024, 0.066);

float stagger(float p, float d, float s) {
  float t = clamp(p * (1.0 + s) - d * s, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float hill(vec2 q) {
  return 0.34 * sin(q.x * 0.55 + q.y * 0.31) + 0.22 * sin(q.y * 0.73 - q.x * 0.42);
}
vec3 turned(vec3 q) {
  float c = cos(uTurn), s = sin(uTurn);
  return vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s);
}
vec3 frameToWorld(vec3 f) {
  vec2 a = abs(f.xy);
  vec2 lim = vec2(0.5, HALF_H);
  vec2 q = sign(f.xy) * (min(a, lim) + max(a - lim, 0.0) * uFrameS);
  return uStage + vec3(uFrameC + q * uFrameW, f.z * uFrameW);
}
`;

const FORMATION = /* glsl */ `
attribute vec4 aScatter, aHeart, aField, aFrame, aSeed;
attribute vec3 aHeartNormal, aHeartColor, aGardenColor, aFrameColor;
uniform float uHero;

struct Formation { vec3 pos; float size; float heart; float field; float swirl; float frame; float travel; float wave; };

Formation formation() {
  Formation f;
  f.heart = stagger(uToHeart, aSeed.x, 1.1);
  f.field = stagger(uToField, aSeed.y, 1.0);
  f.swirl = stagger(uToSwirl, aSeed.z, 1.2);
  f.frame = stagger(uToFrame, aSeed.w, 1.3);
  float m1 = sin(PI * f.heart), m2 = sin(PI * f.field), m3 = sin(PI * f.swirl), m4 = sin(PI * f.frame);
  f.travel = max(max(m1, m2), max(m3, m4));
  float t = uTime;

  // 1. Loose flowers hanging at every depth of the night
  float d = 10.0 - aScatter.z;
  vec3 pos = vec3(aScatter.xy * uTan * d * 1.15, aScatter.z);
  pos += vec3(sin(t * 0.35 + aSeed.x * 40.0), cos(t * 0.28 + aSeed.y * 40.0), sin(t * 0.22 + aSeed.z * 40.0)) * 0.35 * uMotion;
  float size = aScatter.w;

  // 2. The heart: chambers squeeze on each beat while the great vessels swell
  float chamber = smoothstep(0.5, 0.05, aHeart.y);
  vec3 h = aHeart.xyz + aHeartNormal * uPulse * mix(0.03, -0.055, chamber);
  h.y += uPulse * chamber * 0.035 * (0.3 - aHeart.y);
  h = turned(h) * uHeart;
  pos = mix(pos, h, f.heart);
  pos += vec3(sin(aSeed.w * 25.0 + t), cos(aSeed.y * 25.0 + t), sin(aSeed.z * 25.0)) * m1 * 0.75;
  size = mix(size, aHeart.w * uHeart, f.heart);

  // 3. The garden
  vec3 g;
  g.x = aField.x * mix(uFieldW, 1.0, uHero);
  g.z = aField.z;
  float aloft = step(0.95, aField.y);
  g.x += aloft * sin(t * 0.32 + aSeed.x * 30.0) * 1.1;
  g.z += aloft * cos(t * 0.26 + aSeed.y * 30.0) * 0.9;
  g.y = GROUND + hill(g.xz) * (1.0 - aloft * 0.6) + aField.y;
  g.y += aloft * sin(t * 0.5 + aSeed.z * 30.0) * 0.35;
  g.x += (1.0 - aloft) * sin(t * 1.1 + g.z * 0.8 + g.x) * 0.045 * uMotion;
  pos = mix(pos, g, f.field);
  pos += vec3(normalize(aHeart.xy + 0.001) * 1.7 + vec2(0.0, 0.9), 1.3 * (aSeed.w - 0.3)) * m2;
  size = mix(size, aField.w, f.field);

  // 4. The gathering whirl
  float rr = sqrt(aSeed.z);
  float ang = aSeed.y * 6.2832 + t * (0.95 - rr * 0.5) + (1.0 - uSwirlR) * 2.4;
  float rad = mix(0.12, 1.3, rr) * uSwirlR;
  vec3 s = uStage + vec3(cos(ang) * uTan.x * 10.0, sin(ang) * uTan.y * 9.0, 0.0) * rad;
  s.z += (aSeed.w - 0.5) * 8.0 * uSwirlR;
  pos = mix(pos, s, f.swirl);
  pos.y += m3 * 1.6 * (1.0 - f.frame);
  size = mix(size, 0.11 + 0.13 * aSeed.x * aSeed.x + uHero * 0.07, f.swirl);

  // 5. Her frame of flowers
  vec3 fr = frameToWorld(aFrame.xyz);
  // The lotus breathes outward from her eyes; loose blossoms wander around it
  float ell = length(aFrame.xy / uReach);
  fr.xy += (fr.xy - uStage.xy - uFrameC) * 0.022 * smoothstep(0.3, 1.0, ell) * (0.5 + 0.5 * sin(t * 0.8 - ell * 2.5)) * uMotion;
  float free = step(0.24, abs(aFrame.z) + step(1.0, ell)) * smoothstep(0.93, 1.1, ell);
  fr.xy += vec2(sin(t * 0.36 + aSeed.x * 40.0), cos(t * 0.3 + aSeed.y * 40.0)) * 0.05 * free * uFrameW * uMotion;
  fr.xy += vec2(sin(t * 0.7 + aFrame.y * 9.0), cos(t * 0.6 + aFrame.x * 9.0)) * 0.0028 * uFrameW * uMotion;
  pos = mix(pos, fr, f.frame);
  vec2 off = pos.xy - uStage.xy;
  pos.xy += vec2(-off.y, off.x) * m4 * 0.45;
  size = mix(size, aFrame.w * uFrameW, f.frame);

  size *= stagger(uAppear, aSeed.z, 2.2);
  // Light travels slowly outward through the petals
  f.wave = pow(0.5 + 0.5 * sin(ell * 7.5 - t * 1.5), 3.0) * f.frame * uMotion;
  f.pos = pos;
  f.size = size;
  return f;
}
`;

const POINTER = /* glsl */ `
uniform vec3 uPointer;
vec4 nudge(vec4 mv) {
  vec4 clip = projectionMatrix * mv;
  vec2 q = clip.xy / max(clip.w, 0.001) - uPointer.xy;
  q.x *= uTan.x / uTan.y;
  float push = exp(-dot(q, q) * 26.0) * uPointer.z;
  mv.xy += normalize(q + 0.0001) * push * 0.075 * -mv.z;
  return mv;
}
`;

export const flowerVertex = /* glsl */ `
${COMMON}${FORMATION}${POINTER}
attribute vec4 aPetal;
varying vec3 vTint;
varying vec3 vNormalV;
varying vec4 vPetal;
varying float vGlow, vFog;

void main() {
  Formation f = formation();
  vec4 mv = viewMatrix * vec4(f.pos, 1.0);
  mv = nudge(mv);
  float dist = -mv.z;
  float size = f.size * smoothstep(0.3, 1.5, dist);

  // Buds open as the camera reaches them, and all over again while they travel.
  float inField = f.field * (1.0 - f.swirl);
  float near = smoothstep(17.0, 5.0, dist + aSeed.w * 4.0);
  float open = mix(0.9, mix(0.12, 1.0, near), inField);
  open -= f.travel * 0.22;
  open += sin(uTime * 0.8 + aSeed.x * 40.0) * 0.05 * uMotion;
  float shut = (1.0 - clamp(open, 0.0, 1.05)) * 1.25;

  vec3 p = position, nr = normal;
  if (aPetal.w < 1.5) {
    vec2 dir = vec2(cos(aPetal.x), sin(aPetal.x));
    vec2 side = vec2(-dir.y, dir.x);
    float a = shut * (0.4 + 0.6 * aPetal.z);
    float c = cos(a), s = sin(a);
    float r = dot(p.xz, dir), w = dot(p.xz, side);
    vec2 ry = vec2(r * c - p.y * s, r * s + p.y * c);
    p = vec3(dir.x * ry.x + side.x * w, ry.y, dir.y * ry.x + side.y * w);
    float nrR = dot(nr.xz, dir), nw = dot(nr.xz, side);
    vec2 nry = vec2(nrR * c - nr.y * s, nrR * s + nr.y * c);
    nr = vec3(dir.x * nry.x + side.x * nw, nry.y, dir.y * nry.x + side.y * nw);
  }

  // Facing: at the viewer when floating, up at the moon when rooted.
  float loose = mix(0.85, 0.5, f.heart);
  loose = mix(loose, 1.1, f.swirl);
  loose = mix(loose, 0.42, f.frame) + f.travel * 0.9;
  vec2 tilt = vec2(sin(aSeed.x * 50.0 + uTime * 0.5 * (0.3 + f.travel)), cos(aSeed.y * 50.0 + uTime * 0.42 * (0.3 + f.travel)));
  vec3 n = normalize(vec3(tilt * loose, 1.0));
  float inHeart = f.heart * (1.0 - f.field);
  vec3 skin = normalize(turned(aHeartNormal) + vec3(tilt * 0.22, 0.12));
  n = normalize(mix(n, skin, inHeart));
  vec3 rooted = normalize(vec3(tilt.x * 0.45, 0.62 + 0.2 * tilt.y, 0.72));
  n = normalize(mix(n, rooted, inField));
  vec3 X = normalize(cross(vec3(0.0, 1.0, 0.02), n));
  vec3 Y = cross(n, X);
  float spin = aSeed.w * 6.2832 + uTime * (aSeed.x - 0.5) * mix(0.7, 0.12, max(f.frame, inField)) * uMotion;
  float cs = cos(spin), sn = sin(spin);
  vec3 world = X * (p.x * cs - p.z * sn) + Y * (p.x * sn + p.z * cs) + n * p.y;
  vec3 wn = X * (nr.x * cs - nr.z * sn) + Y * (nr.x * sn + nr.z * cs) + n * nr.y;

  mv.xyz += mat3(viewMatrix) * world * size;
  gl_Position = projectionMatrix * mv;

  vNormalV = mat3(viewMatrix) * wn;
  vPetal = aPetal;
  vTint = mix(aGardenColor, aHeartColor, smoothstep(0.15, 0.95, inHeart));
  vTint = mix(vTint, aFrameColor, smoothstep(0.1, 0.9, max(f.swirl * 0.85, f.frame)));
  float flicker = sin(uTime * (1.2 + aSeed.y * 2.2) + aSeed.x * 60.0);
  vGlow = 0.86 + 0.2 * flicker * mix(1.0, 0.45, f.frame) + 0.12 * aSeed.z + 0.22 * uPulse * inHeart + 0.1 * f.frame + 0.42 * f.wave;
  float fogEnd = mix(30.0, 34.0, inField);
  vFog = smoothstep(9.0, fogEnd, dist) * 0.96;
}
`;

export const flowerFragment = /* glsl */ `
precision highp float;
varying vec3 vTint;
varying vec3 vNormalV;
varying vec4 vPetal;
varying float vGlow, vFog;
const vec3 NIGHT = vec3(0.022, 0.024, 0.066);

void main() {
  vec3 n = normalize(vNormalV);
  if (!gl_FrontFacing) n = -n;
  float u = vPetal.y, v = vPetal.z;
  float light = clamp(dot(n, normalize(vec3(-0.35, 0.65, 0.7))) * 0.5 + 0.5, 0.0, 1.0);
  vec3 col;
  if (vPetal.w > 1.5) {
    // Pollen heart: grainy gold
    vec3 gold = mix(vec3(1.0, 0.76, 0.24), vec3(0.72, 0.32, 0.05), smoothstep(0.35, 1.0, v));
    col = gold * (0.55 + 0.75 * light) * (0.92 + 0.16 * u);
  } else {
    float layer = vPetal.w;
    vec3 deep = vTint * vTint * mix(vec3(0.5, 0.36, 0.42), vec3(0.72), layer);
    vec3 pale = mix(vTint, vec3(1.0, 0.95, 0.9), 0.5);
    float along = smoothstep(0.0, 0.72, v);
    col = mix(deep, vTint, along * mix(0.72, 1.0, layer));
    float vein = 0.5 + 0.5 * cos(u * 17.0 + sin(v * 5.0) * 0.6);
    col *= 0.9 + 0.14 * vein * (1.0 - v * 0.6);
    // Backlit, translucent rim
    float rim = max(pow(abs(u), 5.0) * smoothstep(0.1, 0.5, v), smoothstep(0.72, 1.0, v));
    col = mix(col, pale, rim * 0.6);
    col *= 0.42 + 0.78 * light;
    col += pale * rim * 0.24 + vTint * pow(1.0 - abs(n.z), 2.0) * 0.28;
  }
  col = mix(col * vGlow, NIGHT, vFog);
  gl_FragColor = vec4(col, 1.0);
}
`;

export const dustVertex = /* glsl */ `
${COMMON}${FORMATION}${POINTER}
uniform float uPx;
varying vec3 vTint;
varying float vA;
void main() {
  Formation f = formation();
  vec3 p = f.pos;
  p += vec3(sin(uTime * 0.6 + aSeed.x * 50.0), cos(uTime * 0.5 + aSeed.y * 50.0), 0.0) * mix(0.16, 0.03, f.frame);
  vec4 mv = nudge(viewMatrix * vec4(p, 1.0));
  float dist = max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(f.size * uPx / dist * 2.4, 1.5, 64.0);
  float tw = 0.55 + 0.45 * sin(uTime * (1.0 + aSeed.z * 2.5) + aSeed.w * 60.0);
  vA = tw * smoothstep(0.4, 1.6, dist) * (1.0 - smoothstep(14.0, 32.0, dist)) * step(0.0005, f.size);
  vTint = aGardenColor;
}
`;

export const dustFragment = /* glsl */ `
precision highp float;
varying vec3 vTint;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float g = pow(max(0.0, 1.0 - d), 2.6) + smoothstep(0.3, 0.05, d) * 0.7;
  gl_FragColor = vec4(vTint * g * vA, g * vA * 0.35);
}
`;

export const starVertex = /* glsl */ `
uniform float uTime, uPx, uStars;
attribute vec4 aStar;
varying float vA;
void main() {
  vec4 mv = viewMatrix * vec4(position + vec3(0.0, cameraPosition.y * 0.92, cameraPosition.z), 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.2, aStar.x * uPx * 0.0021);
  vA = uStars * aStar.y * (0.65 + 0.35 * sin(uTime * (0.4 + aStar.z) + aStar.w * 60.0));
}
`;

export const starFragment = /* glsl */ `
precision highp float;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float g = smoothstep(1.0, 0.0, d) * vA;
  gl_FragColor = vec4(vec3(0.88, 0.88, 1.0) * g, g * 0.5);
}
`;

export const grassVertex = /* glsl */ `
${COMMON}
attribute vec4 aBlade;
varying float vV, vFog, vSeed;
void main() {
  float grow = uToField * (1.0 - smoothstep(0.1, 0.8, uToSwirl));
  vec3 g = vec3(aBlade.x * uFieldW, 0.0, aBlade.z);
  g.y = GROUND + hill(g.xz) - 0.12;
  float a = aBlade.w * 6.2832;
  float v = position.y;
  float bend = (sin(uTime * 1.2 + g.z * 0.7 + g.x) * 0.12 * uMotion + (aBlade.w - 0.5) * 0.7) * v * v;
  vec3 p = g + vec3(cos(a) * position.x * 0.035 + bend * aBlade.y, v * aBlade.y * grow * smoothstep(1.2, 4.0, distance(g.xz, cameraPosition.xz)), sin(a) * position.x * 0.035);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vV = v;
  vSeed = aBlade.w;
  vFog = max(smoothstep(5.0, 26.0, -mv.z), 1.0 - grow);
}
`;

export const grassFragment = /* glsl */ `
precision highp float;
varying float vV, vFog, vSeed;
void main() {
  if (vFog > 0.985) discard;
  vec3 c = mix(vec3(0.012, 0.035, 0.03), vec3(0.09, 0.24, 0.13) + vSeed * vec3(0.05, 0.05, 0.0), vV * vV);
  gl_FragColor = vec4(mix(c, vec3(0.022, 0.024, 0.066), vFog), 1.0);
}
`;

export const butterflyVertex = /* glsl */ `
${COMMON}${POINTER}
attribute vec4 aSeed;
attribute vec3 aColor;
uniform float uFlight, uFew;
uniform vec3 uAnchor;
varying vec2 vUv;
varying vec3 vTint;
varying float vA;

vec3 route(float t) {
  float a = aSeed.x * 6.2832, b = aSeed.y * 6.2832;
  // Over the garden, keeping company with the camera
  vec3 q;
  q.x = sin(t * 0.33 + a) * 0.75 + sin(t * 0.71 + b) * 0.3;
  q.z = -(2.6 + aSeed.z * 11.0) + sin(t * 0.27 + b) * 1.8;
  q.x *= (-q.z) * uTan.x * 1.15;
  q.y = -0.35 + aSeed.w * 2.6 * (0.35 - q.z * 0.075) + sin(t * 0.83 + a) * 0.4 + sin(t * 1.9 + b) * 0.12;
  vec3 p = uAnchor + q;
  p.y = max(p.y, GROUND + 0.55);
  p.y -= (1.0 - stagger(uFlight, aSeed.z, 1.4)) * 1.8;
  // In the whirl
  float sw = stagger(uToSwirl, aSeed.y, 1.0);
  float ang = b + t * 0.75;
  float rad = mix(0.35, 1.15, aSeed.w) * (0.55 + 0.45 * uSwirlR);
  vec3 s = uStage + vec3(cos(ang) * uTan.x * 9.0 * rad, sin(ang) * uTan.y * 8.0 * rad, 1.0 + aSeed.z * 4.0);
  s.y += sin(t * 2.0 + a) * 0.15;
  p = mix(p, s, sw);
  // Around her: above the crown or below the hem, never across the photograph
  float up = step(0.42, aSeed.w);
  float band = mix(-0.86, 0.86, up) * uReach.y;
  vec3 c = vec3(sin(t * 0.21 + a) * 0.5 + sin(t * 0.47 + b) * 0.12, band + sin(t * 0.37 + b) * 0.13 + sin(t * 1.3 + a) * 0.02, 0.16 + 0.1 * aSeed.z);
  return mix(p, frameToWorld(c), stagger(uToFrame, aSeed.z, 1.0));
}

void main() {
  float t = uTime * (0.8 + aSeed.w * 0.45) + aSeed.y * 40.0;
  vec3 p = route(t);
  vec3 vel = route(t + 0.06) - p;
  vec3 cam = normalize(cameraPosition - p);
  vec3 n = normalize(cam + vec3(sin(t * 0.6 + aSeed.x * 9.0) * 0.55, 0.55, 0.0));
  vec3 fwd = vel - n * dot(vel, n);
  fwd = normalize(fwd + vec3(0.0, 0.004, 0.0) + n * 0.0001);
  vec3 right = cross(fwd, n);
  // Quick beats with short glides between them
  float beat = uTime * (9.0 + aSeed.x * 5.0) + aSeed.z * 30.0;
  float glide = smoothstep(0.35, 0.8, sin(t * 0.9 + aSeed.x * 20.0));
  float flap = mix(0.45 + 0.75 * sin(beat), 0.32 + 0.1 * sin(beat * 0.3), glide) * uMotion + (1.0 - uMotion) * 0.3;
  float side = position.z;
  vec3 local = right * side * position.x * cos(flap) + n * position.x * sin(flap) + fwd * position.y;

  float inFrame = smoothstep(0.3, 1.0, uToFrame);
  float keep = mix(1.0, step(aSeed.x, uFew), inFrame);
  float show = stagger(uFlight, aSeed.z, 1.4);
  float size = mix(mix(0.13 + 0.17 * aSeed.w * aSeed.w, 0.13, smoothstep(0.2, 1.0, uToSwirl)), 0.05 * uFrameW * (0.8 + 0.5 * aSeed.y), inFrame);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float dist = -mv.z;
  mv = nudge(mv);
  mv.xyz += mat3(viewMatrix) * local * size * show * keep * smoothstep(0.5, 1.8, dist);
  gl_Position = projectionMatrix * mv;
  vUv = vec2(position.x, position.y * 0.5 + 0.5);
  vTint = aColor;
  vA = show * keep * (1.0 - smoothstep(14.0, 30.0, dist));
}
`;

export const butterflyFragment = /* glsl */ `
precision highp float;
uniform sampler2D uWing;
varying vec2 vUv;
varying vec3 vTint;
varying float vA;
void main() {
  vec4 w = texture2D(uWing, vUv);
  // r: rim and veins, g: membrane, b: pale spots
  vec3 pale = mix(vTint, vec3(1.0, 0.97, 0.9), 0.3);
  vec3 col = vTint * vTint * w.g * 0.62 + pale * w.r * 0.78 + vec3(1.0, 0.95, 0.85) * w.b * 0.6;
  float a = clamp(w.g * 0.8 + w.r * 0.6, 0.0, 0.94);
  gl_FragColor = vec4(col, a) * vA;
}
`;

export const trailVertex = /* glsl */ `
${COMMON}
attribute vec4 aSeed;
uniform float uTrail, uTrace, uWhirl;
varying float vU, vA;
varying float vS;
vec3 path(float t) {
  // Threads of light wind up around the heart, passing behind it and in front
  float climb = clamp(uTrace * 1.35 - aSeed.y * 0.3 + t, 0.0, 1.0);
  float coil = aSeed.x * 6.2832 + climb * 9.0;
  float girth = 0.3 + 0.62 * sin(PI * clamp(climb * 0.92 + 0.08, 0.0, 1.0));
  vec3 h = vec3(cos(coil) * girth + 0.12 - climb * 0.12, mix(-0.95, 1.3, climb), sin(coil) * girth) * uHeart;
  float ang = aSeed.y * 6.2832 + (uTime * 0.9 + t * 9.0);
  float rad = mix(0.3, 1.15, aSeed.z) * uSwirlR + 0.08;
  vec3 s = uStage + vec3(cos(ang) * uTan.x * 9.5, sin(ang) * uTan.y * 8.5, 0.0) * rad;
  s.z += 1.0 + aSeed.w * 2.5;
  return mix(h, s, uWhirl);
}
void main() {
  float u = position.x;
  vec4 a = viewMatrix * vec4(path(-u * 0.11), 1.0);
  vec4 b = viewMatrix * vec4(path(-u * 0.11 - 0.004), 1.0);
  vec2 d = normalize(a.xy - b.xy + 0.00001);
  a.xy += vec2(-d.y, d.x) * position.y * (0.018 + aSeed.w * 0.018) * (1.0 - u);
  gl_Position = projectionMatrix * a;
  vU = u;
  vS = position.y;
  vA = uTrail;
}
`;

export const trailFragment = /* glsl */ `
precision highp float;
varying float vU, vA, vS;
void main() {
  float g = pow(1.0 - vU, 2.2) * (1.0 - vS * vS) * vA;
  gl_FragColor = vec4(vec3(1.0, 0.84, 0.55) * g, g * 0.4);
}
`;

/** Dawn behind the lotus: one soft breath of light with slow rays. */
export const auraVertex = /* glsl */ `
${COMMON}
varying vec2 vUv;
void main() {
  vUv = position.xy * 1.5;
  vec3 p = uStage + vec3(uFrameC + position.xy * 1.5 * uReach * uFrameW * 1.25, -1.6);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const auraFragment = /* glsl */ `
precision highp float;
uniform float uTime, uAura;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  float a = atan(vUv.x, vUv.y);
  float t = uTime * 0.12;
  float rays = 0.5 + 0.5 * sin(a * 10.0 + t);
  rays = mix(rays, 0.5 + 0.5 * sin(a * 23.0 - t * 1.7), 0.35);
  float fall = pow(max(0.0, 1.0 - r / 1.5), 2.0);
  float breath = 0.9 + 0.1 * sin(uTime * 0.8);
  vec3 c = mix(vec3(1.0, 0.56, 0.36), vec3(0.52, 0.28, 0.92), smoothstep(0.25, 1.1, r));
  float g = fall * mix(0.62, 1.0, rays * smoothstep(0.35, 1.0, r)) * breath * uAura;
  gl_FragColor = vec4(c * g * 0.5, g * 0.3);
}
`;

export const moonVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy;
  vec4 mv = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * 15.0;
  gl_Position = projectionMatrix * mv;
}
`;

export const moonFragment = /* glsl */ `
precision highp float;
uniform float uMoon;
varying vec2 vUv;
void main() {
  float d = length(vUv);
  float disc = smoothstep(0.105, 0.092, d);
  float halo = pow(max(0.0, 1.0 - d), 4.0) * 0.36 + exp(-d * 13.0) * 0.5;
  vec3 c = vec3(1.0, 0.97, 0.9) * disc * 0.95 + vec3(0.62, 0.64, 0.95) * halo;
  gl_FragColor = vec4(c, clamp(disc + halo * 0.5, 0.0, 1.0)) * uMoon;
}
`;

export const screenVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const brightFragment = /* glsl */ `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c = min(c * 0.25, vec3(3.0));
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(0.5, 1.1, l), 1.0);
}
`;

export const blurFragment = /* glsl */ `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uTex, vUv).rgb * 0.227;
  c += (texture2D(uTex, vUv + uStep * 1.385).rgb + texture2D(uTex, vUv - uStep * 1.385).rgb) * 0.316;
  c += (texture2D(uTex, vUv + uStep * 3.231).rgb + texture2D(uTex, vUv - uStep * 3.231).rgb) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}
`;

export const compositeFragment = /* glsl */ `
precision highp float;
uniform sampler2D uTex, uGlowA, uGlowB;
uniform float uBloom, uPhotoMask, uHem, uHemStart, uGlitch, uTime;
uniform vec4 uPhoto; // left, bottom, right, top in uv
varying vec2 vUv;
float chance(float a, float b) {
  return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453);
}
void main() {
  // Nothing but solid petals may touch the photograph: no glow, stars or tint on it.
  vec2 in2 = step(uPhoto.xy, vUv) * step(vUv, uPhoto.zw);
  float m = in2.x * in2.y * uPhotoMask;
  // A worn-tape slip: a few strips slide sideways and the colours part. Never over the photograph.
  float slip = uGlitch * (1.0 - m);
  // Measured against the height, so phones and wide screens slip by the same few pixels.
  float across = slip * abs(dFdx(vUv.x) / dFdy(vUv.y));
  vec2 at = vUv;
  vec4 s;
  if (slip > 0.001) {
    float tick = mod(floor(uTime * 14.0), 97.0);
    float strip = floor(vUv.y * 38.0 + chance(tick, 3.0) * 5.0);
    float loose = step(0.8, chance(strip, tick));
    at.x += (chance(strip, tick + 9.0) - 0.5) * loose * 0.036 * across;
    vec2 part = vec2((0.0014 + loose * 0.0024) * across, 0.0);
    vec4 warm = texture2D(uTex, at + part);
    vec4 cool = texture2D(uTex, at - part);
    s = texture2D(uTex, at);
    s = vec4(warm.r, s.g, cool.b, max(s.a, max(warm.a, cool.a)));
  } else {
    s = texture2D(uTex, at);
  }
  vec3 glow = texture2D(uGlowA, at).rgb * 0.42 + texture2D(uGlowB, at).rgb * 0.6;
  s *= mix(1.0, smoothstep(0.75, 0.98, s.a), m);
  glow *= 1.0 - m;
  vec3 c = s.rgb + glow * uBloom;
  c = 1.0 - exp(-c * 1.6);
  c = max(vec3(0.0), mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.28));
  float a = max(s.a, max(c.r, max(c.g, c.b)));
  float hem = mix(1.0, smoothstep(0.0, uHemStart, vUv.y), uHem);
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  c += grain / 255.0 * step(0.004, a);
  gl_FragColor = vec4(c, a) * hem;
}
`;
