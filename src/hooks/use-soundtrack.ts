import { useCallback, useEffect, useRef, useState } from "react";

const VOLUME = 0.72;

/** Drives the one <audio> element. Nothing else in the site touches playback. */
export function useSoundtrack() {
  const ref = useRef<HTMLAudioElement>(null);
  const fade = useRef(0);
  const [playing, setPlaying] = useState(false);

  const fadeTo = useCallback((to: number, seconds: number, done?: () => void) => {
    const audio = ref.current;
    if (!audio) return;
    cancelAnimationFrame(fade.current);
    const from = audio.volume;
    const began = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - began) / (seconds * 1000)));
      audio.volume = Math.min(1, Math.max(0, from + (to - from) * k * k * (3 - 2 * k)));
      if (k < 1) fade.current = requestAnimationFrame(step);
      else done?.();
    };
    fade.current = requestAnimationFrame(step);
  }, []);

  const play = useCallback(
    async (seconds: number) => {
      const audio = ref.current;
      if (!audio) return;
      if (audio.paused) audio.volume = 0;
      try {
        await audio.play();
        fadeTo(VOLUME, seconds);
      } catch (error) {
        // Blocked by the browser or failed to load: the toggle stays available to try again.
        console.warn("Music could not start", error);
        setPlaying(false);
      }
    },
    [fadeTo],
  );

  const start = useCallback(() => play(4), [play]);

  const toggle = useCallback(() => {
    const audio = ref.current;
    if (!audio) return;
    if (playing) {
      setPlaying(false);
      fadeTo(0, 0.6, () => audio.pause());
    } else {
      void play(1.4);
    }
  }, [fadeTo, play, playing]);

  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    const on = () => setPlaying(true);
    const off = () => setPlaying(false);
    audio.addEventListener("play", on);
    audio.addEventListener("pause", off);
    audio.addEventListener("ended", off);
    audio.addEventListener("error", off);
    return () => {
      cancelAnimationFrame(fade.current);
      audio.removeEventListener("play", on);
      audio.removeEventListener("pause", off);
      audio.removeEventListener("ended", off);
      audio.removeEventListener("error", off);
    };
  }, []);

  return { ref, playing, start, toggle };
}
