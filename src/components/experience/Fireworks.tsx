import { useEffect, useRef, useState } from "react";

const SIZE = 280;
const LENGTH = 6;
const TONES = ["255,214,128", "255,238,196", "226,230,242", "255,196,92", "255,248,230"];

type Spark = {
  born: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  tone: string;
};

/** A few small bursts above the countdown corner, once, then gone. */
export function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOver(true);
      return;
    }
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = SIZE * ratio;
    canvas.height = SIZE * ratio;
    c.scale(ratio, ratio);

    const sparks: Spark[] = [];
    const bursts = [
      [0.1, 0.62, 0.6, 1],
      [0.9, 0.36, 0.44, 0.8],
      [1.6, 0.76, 0.36, 0.95],
      [2.5, 0.52, 0.52, 1.1],
      [3.4, 0.3, 0.66, 0.7],
    ] as const;
    for (const [at, bx, by, power] of bursts) {
      const n = Math.round(38 * power);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
        const speed = (26 + Math.random() * 46) * power;
        sparks.push({
          born: at + Math.random() * 0.05,
          x: bx * SIZE,
          y: by * SIZE,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 1.2 + Math.random() * 1.1,
          size: 0.5 + Math.random() * 0.9,
          tone: TONES[Math.floor(Math.random() * TONES.length)] ?? "255,238,196",
        });
      }
    }

    const began = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const t = Math.max(0, (now - began) / 1000);
      c.clearRect(0, 0, SIZE, SIZE);
      c.globalCompositeOperation = "lighter";
      for (const s of sparks) {
        const age = t - s.born;
        if (age < 0 || age > s.life) continue;
        const at = (k: number) => {
          const slide = (1 - Math.exp(-2.1 * k)) / 1.35;
          return [s.x + s.vx * slide, s.y + s.vy * slide + 11 * k * k] as const;
        };
        const [x, y] = at(age);
        const [px, py] = at(Math.max(0, age - 0.09));
        const alpha = (1 - age / s.life) ** 1.4 * (0.75 + 0.25 * Math.sin(age * 34 + s.vx));
        c.strokeStyle = `rgba(${s.tone},${alpha})`;
        c.lineWidth = s.size;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(x, y);
        c.stroke();
      }
      if (t < LENGTH) frame = requestAnimationFrame(draw);
      else setOver(true);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  if (over) return null;
  return (
    <canvas
      ref={ref}
      aria-hidden
      data-testid="fireworks"
      className="pointer-events-none absolute -right-4 bottom-0"
      style={{ width: SIZE, height: SIZE }}
    />
  );
}
