import gsap from "gsap";
import { Garden } from "./garden";

/** When each scene begins, in seconds. The scenes overlap, so it plays as one movement. */
export const SCENES = {
  appear: 0,
  heart: 3,
  dissolve: 11.8,
  garden: 14.2,
  butterflies: 18,
  gather: 25.4,
  portrait: 29.2,
  calm: 34.3,
} as const;

/** Rare tape slips, uneven on purpose. None while her eyes are being revealed. */
const GLITCHES = [2.3, 9.25, 16.9, 27.1, SCENES.calm + 6.5, SCENES.calm + 23, SCENES.calm + 51];

/** One timeline drives every scene; each scene is its own labelled block. */
export function createTimeline(garden: Garden, photo: HTMLElement, onCalm: () => void) {
  const u = garden.uniforms;
  const v = garden.view;
  const tl = gsap.timeline({ paused: true });
  for (const [name, at] of Object.entries(SCENES)) tl.addLabel(name, at);

  // 1. Flowers appear in the dark
  tl.to(u.uStars, { value: 1, duration: 3, ease: "sine.inOut" }, SCENES.appear);
  tl.to(u.uAppear, { value: 1, duration: 4.6, ease: "none" }, SCENES.appear);
  tl.to(v, { z: 10, duration: 7.5, ease: "sine.inOut" }, SCENES.appear);
  tl.fromTo(v, { roll: 0.09 }, { roll: 0, duration: 7.5, ease: "sine.inOut" }, SCENES.appear);

  // 2. They find each other and become a living heart
  tl.to(u.uToHeart, { value: 1, duration: 4.4, ease: "sine.inOut" }, SCENES.heart);
  tl.fromTo(
    u.uTurn,
    { value: -0.6 },
    { value: 0.34, duration: 9.4, ease: "sine.inOut" },
    SCENES.heart,
  );
  tl.to(u.uTrail, { value: 1, duration: 0.8 }, SCENES.heart + 0.4);
  tl.to(u.uTrace, { value: 1, duration: 5, ease: "power1.inOut" }, SCENES.heart + 0.4);
  tl.to(u.uTrail, { value: 0, duration: 0.9 }, SCENES.heart + 4.6);
  // Lub-dub, lub-dub
  for (const beat of [7.5, 8.6, 9.7, 10.8]) {
    tl.to(u.uPulse, { value: 1, duration: 0.13, ease: "power2.out" }, beat);
    tl.to(u.uPulse, { value: 0.15, duration: 0.17, ease: "sine.inOut" }, beat + 0.13);
    tl.to(u.uPulse, { value: 0.6, duration: 0.12, ease: "power2.out" }, beat + 0.3);
    tl.to(u.uPulse, { value: 0, duration: 0.5, ease: "power2.inOut" }, beat + 0.42);
  }

  // 3. The heart lets go, and we fall through it into the garden
  tl.to(u.uToField, { value: 1, duration: 4.6, ease: "sine.inOut" }, SCENES.dissolve);
  tl.to(v, { z: -5, duration: 4.4, ease: "power1.in" }, SCENES.dissolve);
  tl.to(v, { y: -1.45, duration: 4.4, ease: "sine.inOut" }, SCENES.dissolve);
  tl.to(v, { pitch: -0.2, duration: 4, ease: "sine.inOut" }, SCENES.dissolve);
  tl.to(u.uMoon, { value: 1, duration: 4 }, SCENES.garden);
  tl.to(v, { z: -36, duration: 9.6, ease: "sine.out" }, SCENES.dissolve + 4.4);
  tl.to(v, { x: 0.55, duration: 3.2, ease: "sine.inOut" }, SCENES.garden);
  tl.to(v, { x: -0.5, duration: 4, ease: "sine.inOut" }, SCENES.garden + 3.2);
  tl.to(v, { x: 0, duration: 4, ease: "sine.inOut" }, SCENES.garden + 7.2);
  tl.to(v, { yaw: -0.09, roll: -0.05, duration: 3.2, ease: "sine.inOut" }, SCENES.garden);
  tl.to(v, { yaw: 0.09, roll: 0.05, duration: 4, ease: "sine.inOut" }, SCENES.garden + 3.2);
  tl.to(v, { yaw: 0, roll: 0, duration: 4, ease: "sine.inOut" }, SCENES.garden + 7.2);

  // 4. Butterflies lift off the flowers, and we look up with them
  tl.to(u.uFlight, { value: 1, duration: 5, ease: "sine.inOut" }, SCENES.butterflies);
  tl.to(v, { pitch: 0.02, duration: 5, ease: "sine.inOut" }, SCENES.butterflies + 1.4);

  // 5. Everything rises, whirls and gathers
  const end = Garden.portraitView;
  tl.to(u.uToSwirl, { value: 1, duration: 4, ease: "sine.inOut" }, SCENES.gather);
  tl.to(
    v,
    { x: end.x, y: end.y, z: end.z, duration: 4.4, ease: "sine.inOut" },
    SCENES.gather + 0.3,
  );
  tl.to(v, { pitch: 0.24, duration: 2, ease: "sine.inOut" }, SCENES.gather);
  tl.to(v, { pitch: 0, duration: 2.6, ease: "sine.inOut" }, SCENES.gather + 2);
  tl.to(u.uMoon, { value: 0, duration: 2.6 }, SCENES.gather + 1.4);
  tl.set(u.uWhirl, { value: 1 }, SCENES.gather);
  tl.to(u.uTrail, { value: 0.8, duration: 1.6 }, SCENES.gather + 1.8);
  tl.to(u.uSwirlR, { value: 0.42, duration: 4, ease: "power1.inOut" }, SCENES.gather + 2.6);
  tl.to(u.uTrail, { value: 0, duration: 1.8 }, SCENES.portrait + 1.6);

  // A lotus of flowers opens around her eyes
  tl.to(u.uToFrame, { value: 1, duration: 5.2, ease: "sine.inOut" }, SCENES.portrait);
  tl.fromTo(
    photo,
    { opacity: 0 },
    { opacity: 1, duration: 3.4, ease: "sine.inOut" },
    SCENES.portrait + 1.8,
  );
  tl.to(u.uPhotoMask, { value: 1, duration: 3, ease: "sine.in" }, SCENES.portrait + 2);

  tl.to(u.uAura, { value: 1, duration: 4, ease: "sine.inOut" }, SCENES.portrait + 1.4);

  // 6. Peace
  tl.to(v, { tempo: 0.5, duration: 4, ease: "sine.inOut" }, SCENES.portrait + 2);
  tl.to(u.uBloom, { value: 0.62, duration: 3.5, ease: "sine.inOut" }, SCENES.portrait + 2);
  tl.to(u.uHem, { value: 1, duration: 2, ease: "sine.inOut" }, SCENES.calm - 1.6);
  tl.call(onCalm, [], SCENES.calm);

  // Now and then the picture slips for a blink, like a well-loved tape
  for (const at of GLITCHES) {
    tl.set(u.uGlitch, { value: 1 }, at);
    tl.set(u.uGlitch, { value: 0.3 }, at + 0.08);
    tl.set(u.uGlitch, { value: 0.75 }, at + 0.15);
    tl.set(u.uGlitch, { value: 0 }, at + 0.24);
  }
  return tl;
}
