import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  NoBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
  type IUniform,
} from "three";
import { createRng, PHOTO_HALF_H, type Reach } from "./shapes";
import { flowerGeometry } from "./petals";
import {
  buildButterflies,
  buildDust,
  buildFlowers,
  buildGrass,
  buildHeroes,
  type InstanceSet,
} from "./layout";
import * as glsl from "./shaders";
import { wingTexture } from "./wing";

export type Quality = {
  flowers: number;
  heroes: number;
  dust: number;
  butterflies: number;
  grass: number;
  maxPixelRatio: number;
};

const QUALITY: Record<"light" | "phone" | "desktop", Quality> = {
  light: { flowers: 2400, heroes: 56, dust: 420, butterflies: 64, grass: 900, maxPixelRatio: 1.25 },
  phone: {
    flowers: 3600,
    heroes: 84,
    dust: 800,
    butterflies: 96,
    grass: 1800,
    maxPixelRatio: 1.75,
  },
  desktop: {
    flowers: 7600,
    heroes: 140,
    dust: 1900,
    butterflies: 220,
    grass: 4600,
    maxPixelRatio: 2,
  },
};

export function chooseQuality(): Quality {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency || 4;
  const phone = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760;
  if (memory <= 3 || cores <= 2) return QUALITY.light;
  return phone ? QUALITY.phone : QUALITY.desktop;
}

/** Distance from which the heart and the portrait are viewed. */
const VIEW = 10;
const STAGE = new Vector3(0, 7, -56);
const MAX_PIXELS = 3_400_000;

/** Room for the lotus around the photo. On phones its side petals run off the screen. */
export function lotusReach(photo: DOMRect, canvas: DOMRect, stageHeight: number): Reach {
  const centre = photo.top - canvas.top + photo.height / 2;
  const side = canvas.width / 2 / photo.width;
  const vertical = Math.min(
    centre / photo.width - 0.05,
    (stageHeight - centre) / photo.width - 0.1,
  );
  return {
    x: Math.min(1.3, Math.max(0.76, side * 0.94)),
    y: Math.min(1.02, Math.max(0.42, vertical)),
  };
}

const num = (value: number): IUniform<number> => ({ value });

export class Garden {
  readonly uniforms = {
    uTime: num(0),
    uMotion: num(1),
    uAppear: num(0),
    uToHeart: num(0),
    uToField: num(0),
    uToSwirl: num(0),
    uToFrame: num(0),
    uTurn: num(0),
    uPulse: num(0),
    uSwirlR: num(1.15),
    uHeart: num(1.9),
    uFieldW: num(6),
    uFrameW: num(4),
    uTan: { value: new Vector2(0.3, 0.47) },
    uFrameC: { value: new Vector2() },
    uFrameS: { value: new Vector2(1, 1) },
    uReach: { value: new Vector2(0.74, 1) },
    uAura: num(0),
    uStage: { value: STAGE },
    uPointer: { value: new Vector3(0, 0, 0) },
    uPx: num(800),
    uStars: num(0),
    uFlight: num(0),
    uFew: num(0.08),
    uAnchor: { value: new Vector3() },
    uTrail: num(0),
    uTrace: num(0),
    uWhirl: num(0),
    uMoon: num(0),
    uPhotoMask: num(0),
    uHem: num(0),
    uHemStart: num(0.16),
    uBloom: num(1),
    uGlitch: num(0),
    uPhoto: { value: new Vector4() },
  };
  /** Camera and tempo, moved by the timeline. */
  readonly view = { x: 0, y: 0, z: VIEW + 2.5, pitch: 0, yaw: 0, roll: 0, tempo: 1 };
  static readonly portraitView = { x: STAGE.x, y: STAGE.y, z: STAGE.z + VIEW };

  private renderer: WebGLRenderer;
  private camera = new PerspectiveCamera(50, 1, 0.1, 140);
  private scene = new Scene();
  private screenCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private screen = new Mesh(new BufferGeometry());
  private screenScene = new Scene();
  private sceneTarget: WebGLRenderTarget;
  private glow: WebGLRenderTarget[] = [];
  private bright: ShaderMaterial;
  private blur: ShaderMaterial;
  private composite: ShaderMaterial;
  private pixelRatio = 1;
  private slow = 0;
  private frames = 0;
  private pointerTarget = new Vector3();
  private disposed = false;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly quality: Quality,
    private adaptive: boolean,
    private readonly reach: Reach,
  ) {
    this.renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = true;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);

    const options = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter };
    this.sceneTarget = new WebGLRenderTarget(4, 4, { ...options, samples: 4 });
    for (let i = 0; i < 4; i++) {
      this.glow.push(new WebGLRenderTarget(4, 4, { ...options, depthBuffer: false }));
    }

    const u = this.uniforms;
    u.uReach.value.set(reach.x, reach.y);
    const tri = new BufferGeometry();
    tri.setAttribute(
      "position",
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    this.screen.geometry = tri;
    this.screen.frustumCulled = false;
    this.screenScene.add(this.screen);
    const pass = (fragmentShader: string, uniforms: Record<string, IUniform>) =>
      new ShaderMaterial({
        vertexShader: glsl.screenVertex,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
        blending: NoBlending,
      });
    this.bright = pass(glsl.brightFragment, {
      uTex: { value: null },
      uTexel: { value: new Vector2() },
    });
    this.blur = pass(glsl.blurFragment, {
      uTex: { value: null },
      uStep: { value: new Vector2() },
    });
    this.composite = pass(glsl.compositeFragment, {
      uTex: { value: null },
      uGlowA: { value: null },
      uGlowB: { value: null },
      uBloom: u.uBloom,
      uGlitch: u.uGlitch,
      uTime: u.uTime,
      uPhotoMask: u.uPhotoMask,
      uHem: u.uHem,
      uHemStart: u.uHemStart,
      uPhoto: u.uPhoto,
    });

    this.addSky();
    this.addGrass();
    this.addFlowers();
    this.addDust();
    this.addTrails();
    this.addButterflies();
  }

  // --- Building -----------------------------------------------------------

  private material(vertexShader: string, fragmentShader: string, extra?: Record<string, IUniform>) {
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...this.uniforms, ...extra },
      side: DoubleSide,
    });
  }

  private luminous(vertexShader: string, fragmentShader: string, extra?: Record<string, IUniform>) {
    const m = this.material(vertexShader, fragmentShader, extra);
    m.transparent = true;
    m.depthWrite = false;
    m.blending = CustomBlending;
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = OneFactor;
    m.blendDstAlpha = OneMinusSrcAlphaFactor;
    return m;
  }

  private place(mesh: Mesh | Points, order: number) {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.scene.add(mesh);
  }

  private instanced(base: BufferGeometry, set: InstanceSet) {
    const g = new InstancedBufferGeometry();
    g.index = base.index;
    for (const [name, attribute] of Object.entries(base.attributes)) {
      g.setAttribute(name, attribute);
    }
    g.setAttribute("aScatter", new InstancedBufferAttribute(set.scatter, 4));
    g.setAttribute("aHeart", new InstancedBufferAttribute(set.heart, 4));
    g.setAttribute("aField", new InstancedBufferAttribute(set.field, 4));
    g.setAttribute("aFrame", new InstancedBufferAttribute(set.frame, 4));
    g.setAttribute("aSeed", new InstancedBufferAttribute(set.seed, 4));
    g.setAttribute("aHeartNormal", new InstancedBufferAttribute(set.heartNormal, 3));
    g.setAttribute("aHeartColor", new InstancedBufferAttribute(set.heartColor, 3));
    g.setAttribute("aGardenColor", new InstancedBufferAttribute(set.gardenColor, 3));
    g.setAttribute("aFrameColor", new InstancedBufferAttribute(set.frameColor, 3));
    g.instanceCount = set.count;
    return g;
  }

  private addFlowers() {
    const small = this.material(glsl.flowerVertex, glsl.flowerFragment, { uHero: num(0) });
    const large = this.material(glsl.flowerVertex, glsl.flowerFragment, { uHero: num(1) });
    for (const [species, set] of buildFlowers(this.quality.flowers, this.reach)) {
      this.place(new Mesh(this.instanced(flowerGeometry(species, false), set), small), 2);
    }
    for (const [species, set] of buildHeroes(this.quality.heroes)) {
      this.place(new Mesh(this.instanced(flowerGeometry(species, true), set), large), 1);
    }
  }

  private addDust() {
    const set = buildDust(this.quality.dust, this.reach);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(set.count * 3), 3));
    g.setAttribute("aScatter", new BufferAttribute(set.scatter, 4));
    g.setAttribute("aHeart", new BufferAttribute(set.heart, 4));
    g.setAttribute("aField", new BufferAttribute(set.field, 4));
    g.setAttribute("aFrame", new BufferAttribute(set.frame, 4));
    g.setAttribute("aSeed", new BufferAttribute(set.seed, 4));
    g.setAttribute("aHeartNormal", new BufferAttribute(set.heartNormal, 3));
    g.setAttribute("aGardenColor", new BufferAttribute(set.gardenColor, 3));
    const m = this.luminous(glsl.dustVertex, glsl.dustFragment, { uHero: num(0) });
    this.place(new Points(g, m), 5);
  }

  private addSky() {
    const rng = createRng(11);
    const n = Math.round(this.quality.dust * 0.7) + 200;
    const pos = new Float32Array(n * 3);
    const star = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      pos.set([(rng() * 2 - 1) * 95, (rng() * 2 - 1) * 52 + 16, -90 - rng() * 20], i * 3);
      star.set([0.6 + Math.pow(rng(), 6) * 2.2, 0.15 + rng() * 0.6, rng(), rng()], i * 4);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3));
    g.setAttribute("aStar", new BufferAttribute(star, 4));
    this.place(new Points(g, this.luminous(glsl.starVertex, glsl.starFragment)), 3);

    const quad = new BufferGeometry();
    quad.setAttribute(
      "position",
      new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const moon = new Mesh(quad, this.luminous(glsl.moonVertex, glsl.moonFragment));
    this.place(new Mesh(quad, this.luminous(glsl.auraVertex, glsl.auraFragment)), 3);
    moon.position.set(4.6, 13.5, -92);
    this.place(moon, 3);
  }

  private addGrass() {
    const g = new InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new BufferAttribute(
        new Float32Array([-1, 0, 0, 1, 0, 0, -0.75, 0.5, 0, 0.75, 0.5, 0, 0, 1, 0]),
        3,
      ),
    );
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    g.setAttribute("aBlade", new InstancedBufferAttribute(buildGrass(this.quality.grass), 4));
    g.instanceCount = this.quality.grass;
    this.place(new Mesh(g, this.material(glsl.grassVertex, glsl.grassFragment)), 0);
  }

  private addButterflies() {
    const { seeds, colors } = buildButterflies(this.quality.butterflies);
    const g = new InstancedBufferGeometry();
    // x: distance from the body, y: along it, z: which side
    const wing = (s: number) => [0, -1, s, 1, -1, s, 1, 1, s, 0, 1, s];
    g.setAttribute("position", new BufferAttribute(new Float32Array([...wing(1), ...wing(-1)]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    g.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
    g.setAttribute("aColor", new InstancedBufferAttribute(colors, 3));
    g.instanceCount = this.quality.butterflies;
    // Keep about a dozen around the portrait whatever the device.
    this.uniforms.uFew.value = 12 / this.quality.butterflies;
    const m = this.luminous(glsl.butterflyVertex, glsl.butterflyFragment, {
      uWing: { value: wingTexture() },
    });
    this.place(new Mesh(g, m), 6);
  }

  private addTrails() {
    const steps = 28;
    const count = 14;
    const pos: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      pos.push(i / steps, -1, 0, i / steps, 1, 0);
      if (i < steps) {
        const a = i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const rng = createRng(4);
    const g = new InstancedBufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(index);
    g.setAttribute(
      "aSeed",
      new InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 4 }, rng)), 4),
    );
    g.instanceCount = count;
    this.place(new Mesh(g, this.luminous(glsl.trailVertex, glsl.trailFragment)), 4);
  }

  // --- Fitting ------------------------------------------------------------

  /** Fits every formation to the canvas and lines the frame up with the photo. */
  fit(photo: DOMRect, stageHeight: number) {
    const box = this.canvas.getBoundingClientRect();
    const w = Math.max(1, box.width);
    const h = Math.max(1, box.height);
    const ratio = Math.min(this.pixelRatio, Math.sqrt(MAX_PIXELS / (w * h)));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    const pw = Math.round(w * ratio);
    const ph = Math.round(h * ratio);
    this.sceneTarget.setSize(pw, ph);
    this.glow.forEach((t, i) => {
      const k = i < 2 ? 4 : 10;
      t.setSize(Math.max(2, Math.round(pw / k)), Math.max(2, Math.round(ph / k)));
    });
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    const u = this.uniforms;
    const ty = Math.tan((this.camera.fov * Math.PI) / 360);
    const tx = ty * this.camera.aspect;
    u.uTan.value.set(tx, ty);
    u.uPx.value = ph / ty;
    u.uHeart.value = Math.min(tx * VIEW * 1.18, ty * VIEW * 0.7);
    u.uFieldW.value = 3.4 + Math.min(tx, 1) * 9.5;

    const cx = photo.left - box.left + photo.width / 2;
    const cy = photo.top - box.top + photo.height / 2;
    u.uFrameC.value.set(((cx / w) * 2 - 1) * tx * VIEW, (1 - (cy / h) * 2) * ty * VIEW);
    u.uFrameW.value = (photo.width / w) * 2 * tx * VIEW;
    // The lotus was grown for the first layout; stretch it gently if the window changes.
    const now = lotusReach(photo, box, stageHeight);
    u.uFrameS.value.set(
      (now.x - 0.5) / (this.reach.x - 0.5),
      (now.y - PHOTO_HALF_H) / (this.reach.y - PHOTO_HALF_H),
    );
    u.uPhoto.value.set(
      (photo.left - box.left) / w,
      1 - (photo.bottom - box.top) / h,
      (photo.right - box.left) / w,
      1 - (photo.top - box.top) / h,
    );
    u.uHemStart.value = Math.min(0.5, Math.max(0.1, (h - stageHeight) / h + 0.12));
  }

  // --- Running ------------------------------------------------------------

  point(clientX: number, clientY: number) {
    const box = this.canvas.getBoundingClientRect();
    this.pointerTarget.set(
      ((clientX - box.left) / box.width) * 2 - 1,
      1 - ((clientY - box.top) / box.height) * 2,
      1,
    );
    const p = this.uniforms.uPointer.value;
    if (p.z < 0.05) p.set(this.pointerTarget.x, this.pointerTarget.y, p.z);
  }

  private draw(material: ShaderMaterial, target: WebGLRenderTarget | null) {
    this.screen.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.screenScene, this.screenCamera);
  }

  private set(material: ShaderMaterial, name: string, value: unknown) {
    const uniform = material.uniforms[name];
    if (uniform) uniform.value = value;
  }

  render(seconds: number) {
    if (this.disposed) return;
    const u = this.uniforms;
    const v = this.view;
    const dt = Math.min(seconds, 0.05);
    u.uTime.value += dt * v.tempo;

    const p = u.uPointer.value;
    const ease = 1 - Math.exp(-dt * 7);
    p.x += (this.pointerTarget.x - p.x) * ease;
    p.y += (this.pointerTarget.y - p.y) * ease;
    p.z += (this.pointerTarget.z - p.z) * ease;
    this.pointerTarget.z *= Math.exp(-dt * 1.6);

    this.camera.position.set(v.x, v.y, v.z);
    this.camera.rotation.set(v.pitch, v.yaw, v.roll, "YXZ");
    u.uAnchor.value.set(v.x, v.y, v.z);

    const r = this.renderer;
    r.setRenderTarget(this.sceneTarget);
    r.render(this.scene, this.camera);

    const [a, b, c, d] = this.glow;
    if (a && b && c && d) {
      this.set(this.bright, "uTex", this.sceneTarget.texture);
      (this.bright.uniforms["uTexel"]?.value as Vector2).set(
        1 / this.sceneTarget.width,
        1 / this.sceneTarget.height,
      );
      this.draw(this.bright, a);
      const step = this.blur.uniforms["uStep"]?.value as Vector2;
      const smear = (from: WebGLRenderTarget, to: WebGLRenderTarget, x: number, y: number) => {
        this.set(this.blur, "uTex", from.texture);
        step.set(x / from.width, y / from.height);
        this.draw(this.blur, to);
      };
      smear(a, b, 1, 0);
      smear(b, a, 0, 1);
      smear(a, d, 1.4, 0);
      smear(d, c, 0, 1);
      smear(c, d, 1.6, 0);
      smear(d, c, 0, 1.6);
      this.set(this.composite, "uTex", this.sceneTarget.texture);
      this.set(this.composite, "uGlowA", a.texture);
      this.set(this.composite, "uGlowB", c.texture);
      this.draw(this.composite, null);
    }
  }

  /** Lowers the resolution when a device keeps missing frames. Returns true when a refit is due. */
  measure(seconds: number): boolean {
    if (!this.adaptive || seconds > 0.25) return false;
    this.frames++;
    this.slow += seconds;
    if (this.frames < 45) return false;
    const mean = this.slow / this.frames;
    this.frames = 0;
    this.slow = 0;
    if (mean < 1 / 38 || this.pixelRatio <= 0.8) return false;
    this.pixelRatio = Math.max(0.8, Math.min(this.pixelRatio, window.devicePixelRatio) * 0.82);
    return true;
  }

  /** Draws every material once so nothing compiles mid-animation. */
  warm() {
    this.render(0);
  }

  dispose() {
    this.disposed = true;
    this.scene.traverse((o) => {
      if (o instanceof Mesh || o instanceof Points) {
        o.geometry.dispose();
        (o.material as ShaderMaterial).dispose();
      }
    });
    this.screen.geometry.dispose();
    for (const m of [this.bright, this.blur, this.composite]) m.dispose();
    for (const t of [this.sceneTarget, ...this.glow]) t.dispose();
    this.renderer.dispose();
  }
}
