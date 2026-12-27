// Paints one butterfly wing pair (right side). Channels: red = rim and veins,
// green = membrane, blue = pale spots. The body runs along x = 0.
import { CanvasTexture, LinearMipmapLinearFilter } from "three";

const S = 512;

function fore(c: CanvasRenderingContext2D) {
  c.beginPath();
  c.moveTo(10, 262);
  c.bezierCurveTo(90, 150, 250, 30, 420, 26);
  c.bezierCurveTo(500, 30, 500, 96, 468, 150);
  c.bezierCurveTo(440, 200, 420, 240, 352, 272);
  c.bezierCurveTo(240, 312, 110, 306, 10, 282);
  c.closePath();
}

function hind(c: CanvasRenderingContext2D) {
  c.beginPath();
  c.moveTo(10, 276);
  c.bezierCurveTo(130, 290, 300, 280, 352, 330);
  c.bezierCurveTo(392, 380, 330, 440, 262, 446);
  c.bezierCurveTo(238, 450, 226, 500, 196, 502);
  c.bezierCurveTo(170, 500, 176, 456, 150, 440);
  c.bezierCurveTo(90, 410, 40, 350, 10, 300);
  c.closePath();
}

export function wingTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("2D canvas is unavailable");
  c.fillStyle = "#000";
  c.fillRect(0, 0, S, S);
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";

  for (const wing of [fore, hind]) {
    c.save();
    wing(c);
    c.clip();
    const g = c.createRadialGradient(20, 280, 10, 60, 270, 430);
    g.addColorStop(0, "rgb(30,190,0)");
    g.addColorStop(0.55, "rgb(0,120,0)");
    g.addColorStop(1, "rgb(0,215,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    // Veins fan out from the shoulder.
    c.strokeStyle = "rgb(150,0,0)";
    c.lineWidth = 4;
    const from = wing === fore ? -1.02 : 0.2;
    for (let i = 0; i < 7; i++) {
      const a = from + i * 0.16;
      c.beginPath();
      c.moveTo(12, 276);
      c.quadraticCurveTo(
        12 + Math.cos(a) * 220,
        276 + Math.sin(a) * 200,
        12 + Math.cos(a - 0.1) * 520,
        276 + Math.sin(a - 0.1) * 520,
      );
      c.stroke();
    }
    // Soft inner glow along the rim, then the bright rim itself.
    for (const [w, tone] of [
      [54, "rgb(38,20,0)"],
      [30, "rgb(60,20,0)"],
      [13, "rgb(210,0,0)"],
    ] as const) {
      c.strokeStyle = tone;
      c.lineWidth = w;
      wing(c);
      c.stroke();
    }
    c.restore();
  }

  c.fillStyle = "rgb(0,0,230)";
  for (const [x, y, r] of [
    [440, 74, 9],
    [452, 112, 8],
    [436, 150, 7],
    [408, 188, 6],
    [330, 352, 8],
    [318, 388, 8],
    [286, 416, 7],
  ] as const) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  // Slender body and one antenna; the mirrored half completes them.
  c.fillStyle = "rgb(150,170,0)";
  c.beginPath();
  c.ellipse(0, 290, 13, 78, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "rgb(190,40,0)";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(3, 214);
  c.quadraticCurveTo(22, 160, 58, 128);
  c.stroke();

  const tex = new CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}
