const TONES = [
  "#ff8fc0",
  "#e05bb0",
  "#c9a5ff",
  "#9b7bff",
  "#ffd86b",
  "#ffa869",
  "#ff7f7f",
  "#fff4e4",
];
const SVG = "http://www.w3.org/2000/svg";

const between = (a: number, b: number) => a + Math.random() * (b - a);

/** One flower with its own petal count, petal shape, colour and size. */
function flower(): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  const size = between(12, 34);
  const petals = Math.round(between(5, 8));
  const wide = between(11, 17);
  const tone = TONES[Math.floor(Math.random() * TONES.length)] ?? "#fff4e4";
  svg.setAttribute("viewBox", "-50 -50 100 100");
  svg.style.cssText = `position:absolute;width:${size}px;height:${size}px;margin:${-size / 2}px;opacity:0;filter:drop-shadow(0 0 5px ${tone}88)`;
  for (let i = 0; i < petals; i++) {
    const petal = document.createElementNS(SVG, "path");
    petal.setAttribute("d", `M0 0C${-wide * 1.5} -16 ${-wide} -46 0 -46S${wide * 1.5} -16 0 0Z`);
    petal.setAttribute("transform", `rotate(${(i * 360) / petals + between(-5, 5)})`);
    petal.setAttribute("fill", tone);
    petal.setAttribute("fill-opacity", String(between(0.72, 0.95)));
    svg.append(petal);
  }
  const heart = document.createElementNS(SVG, "circle");
  heart.setAttribute("r", "8");
  heart.setAttribute("fill", "#ffe7a3");
  svg.append(heart);
  return svg;
}

function bloom(x: number, y: number) {
  if (document.querySelectorAll("[data-heart-bloom]").length > 2) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const layer = document.createElement("div");
  layer.dataset["heartBloom"] = "";
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:40;overflow:hidden;pointer-events:none";
  document.body.append(layer);

  const flights = Array.from({ length: still ? 12 : 34 }, () => {
    const f = flower();
    f.style.left = `${x}px`;
    f.style.top = `${y}px`;
    layer.append(f);
    const a = between(0, Math.PI * 2);
    const far = between(45, 190);
    const dx = Math.cos(a) * far;
    const dy = Math.sin(a) * far - 50;
    const turn = between(-160, 160);
    const at = (kx: number, ky: number, r: number, s: number) =>
      `translate(${dx * kx}px, ${ky}px) rotate(${r}deg) scale(${s})`;
    // Reduced motion: the flowers open and fade in place instead of flying.
    const frames: Keyframe[] = still
      ? [
          { opacity: 0, transform: at(1, dy, turn, 1) },
          { opacity: 1, transform: at(1, dy, turn, 1), offset: 0.4 },
          { opacity: 0, transform: at(1, dy, turn, 1) },
        ]
      : [
          { opacity: 0, transform: at(0, 0, 0, 0.1), easing: "cubic-bezier(.12,.7,.3,1)" },
          { opacity: 1, transform: at(1, dy, turn, 1), offset: 0.4, easing: "ease-in-out" },
          { opacity: 0, transform: at(1.25, dy + between(60, 130), turn * 1.7, 0.7) },
        ];
    return f.animate(frames, { duration: between(2600, 4200), delay: between(0, 220) }).finished;
  });
  void Promise.allSettled(flights).then(() => layer.remove());
}

/** The heart that closes the letter; a tap releases a few flowers. */
export function HeartBloom({ onTap }: { onTap: () => void }) {
  return (
    <button
      type="button"
      aria-label="❤️ Release flowers"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        bloom(r.left + r.width / 2, r.top + r.height / 2);
        onTap();
      }}
      className="heart-beat relative inline-block cursor-pointer rounded-full not-italic outline-none after:absolute after:-inset-3 focus-visible:ring-2 focus-visible:ring-ring"
    >
      ❤️
    </button>
  );
}
