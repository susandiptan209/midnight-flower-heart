import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Garden } from "@/garden/garden";
import eyes from "@/assets/her-eyes.webp.asset.json";
import { PHOTO_H, PHOTO_W } from "@/garden/shapes";

export type GardenHandle = { play: () => void; replay: () => void };

type Running = { play: () => void; replay: () => void; stop: () => void };

type DevHook = { seek: (s: number) => void; play: () => void; garden: Garden };

async function run(
  canvas: HTMLCanvasElement,
  photo: HTMLImageElement,
  stage: HTMLElement,
  onCalm: () => void,
  cancelled: () => boolean,
): Promise<Running | null> {
  const [{ default: gsap }, { Garden, chooseQuality, lotusReach }, { createTimeline }] =
    await Promise.all([import("gsap"), import("@/garden/garden"), import("@/garden/timeline")]);
  await photo.decode().catch(() => undefined);
  if (cancelled()) return null;

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const steady = import.meta.env.DEV && window.location.search.includes("steady");
  const garden = new Garden(
    canvas,
    chooseQuality(),
    !steady,
    lotusReach(photo.getBoundingClientRect(), canvas.getBoundingClientRect(), stage.clientHeight),
  );
  const fit = () => garden.fit(photo.getBoundingClientRect(), stage.clientHeight);

  let calm = false;
  let awake = false;
  let onScreen = true;
  let owed = 0;
  const timeline = createTimeline(garden, photo, () => {
    calm = true;
    onCalm();
  });

  fit();
  garden.warm();

  const tick = (_time: number, deltaMs: number) => {
    if (!awake || !onScreen) return;
    owed += deltaMs / 1000;
    // Once at rest, half the frames look the same and spare the battery.
    if (calm && owed < 1 / 34) return;
    const seconds = owed;
    owed = 0;
    garden.render(seconds);
    if (!calm && garden.measure(seconds)) fit();
  };
  gsap.ticker.add(tick);

  let queued = 0;
  const refit = () => {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(() => {
      fit();
      if (awake) garden.render(0);
    });
  };
  const sizes = new ResizeObserver(refit);
  sizes.observe(stage);
  sizes.observe(photo);
  const sight = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
  });
  sight.observe(canvas);
  const point = (e: PointerEvent) => garden.point(e.clientX, e.clientY);
  if (!still) {
    window.addEventListener("pointermove", point, { passive: true });
    window.addEventListener("pointerdown", point, { passive: true });
  }

  const begin = () => {
    canvas.style.opacity = "1";
    if (still) {
      // No motion: the finished picture simply fades in.
      garden.uniforms.uMotion.value = 0;
      timeline.progress(1);
      garden.view.tempo = 0;
      garden.uniforms.uTime.value = 20;
      garden.render(0);
      return;
    }
    calm = false;
    awake = true;
    timeline.restart();
  };

  if (import.meta.env.DEV) {
    (window as unknown as { __garden?: DevHook }).__garden = {
      garden,
      seek: (s) => {
        awake = false;
        canvas.style.opacity = "1";
        timeline.pause(s, false);
        garden.uniforms.uTime.value = s;
        garden.render(0);
      },
      play: () => {
        awake = true;
        timeline.play();
      },
    };
  }

  return {
    play: begin,
    replay: () => {
      gsap
        .timeline({ onComplete: begin })
        .to(photo, { opacity: 0, duration: 1, ease: "sine.inOut" }, 0.2)
        .to(garden.uniforms.uAppear, { value: 0, duration: 1.4, ease: "sine.inOut" }, 0);
    },
    stop: () => {
      gsap.ticker.remove(tick);
      timeline.kill();
      cancelAnimationFrame(queued);
      sizes.disconnect();
      sight.disconnect();
      window.removeEventListener("pointermove", point);
      window.removeEventListener("pointerdown", point);
      garden.dispose();
    },
  };
}

/** The photograph, untouched, with the living garden drawn above and around it. */
export function GardenStage({ ref, onCalm }: { ref: Ref<GardenHandle>; onCalm: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const running = useRef<Promise<Running | null> | null>(null);
  const calmRef = useRef(onCalm);

  useEffect(() => {
    calmRef.current = onCalm;
  }, [onCalm]);

  useEffect(() => {
    const [c, p, s] = [canvas.current, photo.current, stage.current];
    if (!c || !p || !s) return;
    let gone = false;
    const job = run(
      c,
      p,
      s,
      () => calmRef.current(),
      () => gone,
    ).catch((error: unknown) => {
      // Without WebGL the photograph and the letter still arrive.
      console.warn("The garden could not grow on this device", error);
      return null;
    });
    running.current = job;
    return () => {
      gone = true;
      void job.then((r) => r?.stop());
    };
  }, []);

  useImperativeHandle(ref, () => {
    const showPhotoOnly = () => {
      if (photo.current) photo.current.style.opacity = "1";
      calmRef.current();
    };
    return {
      play: () => void running.current?.then((r) => (r ? r.play() : showPhotoOnly())),
      replay: () => void running.current?.then((r) => (r ? r.replay() : showPhotoOnly())),
    };
  }, []);

  return (
    <div ref={stage} className="relative isolate h-svh">
      <img
        ref={photo}
        src={eyes.url}
        width={PHOTO_W}
        height={PHOTO_H}
        alt="Her eyes, looking right at you"
        draggable={false}
        className="eyes-photo absolute max-w-none opacity-0 transition-opacity duration-1000 motion-safe:transition-none"
      />
      <canvas
        ref={canvas}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-lvh w-full opacity-0 transition-opacity duration-1000"
      />
    </div>
  );
}
