/** Draws a hand as a simple glowing sketch: soft skin, slim white bones (palm, fingers), wrist dots and two forearm lines.
 *  `p` are the 21 MediaPipe landmarks in pixels. */
type P = { x: number; y: number };
const CHAINS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const WIDTH = [1.2, 1, 1.05, 0.98, 0.82]; // thumb to little finger
const TIPS = [4, 8, 12, 16, 20];
const mix = (a: P, b: P, k: number): P => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/** One bone: a slim rounded bar, drawn simply on purpose (a sketch, not an X-ray). */
function bone(g: CanvasRenderingContext2D, a: P, b: P, w: number) {
  if (Math.hypot(b.x - a.x, b.y - a.y) < 1) return;
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
  g.lineWidth = w; g.strokeStyle = "rgba(255, 255, 255, 0.96)"; g.stroke();
}

export function drawBones(g: CanvasRenderingContext2D, p: P[], { tint, alpha = 1, glow = true }: { tint: string; alpha?: number; glow?: boolean }) {
  const palm = Math.max(Math.hypot(p[0].x - p[9].x, p[0].y - p[9].y), Math.hypot(p[5].x - p[17].x, p[5].y - p[17].y) * 1.3);
  if (palm < 4) return;
  // The forearm goes on from the middle of the palm through the wrist.
  const mid = mix(p[9], p[13], 0.3), d = Math.hypot(p[0].x - mid.x, p[0].y - mid.y) || 1;
  const back = { x: (p[0].x - mid.x) / d, y: (p[0].y - mid.y) / d }, side = { x: -back.y, y: back.x };
  const arm = (along: number, across: number): P => ({ x: p[0].x + (back.x * along + side.x * across) * palm, y: p[0].y + (back.y * along + side.y * across) * palm });
  const fade = (a: number) => { const from = arm(0, 0), to = arm(1.5, 0), f = g.createLinearGradient(from.x, from.y, to.x, to.y); f.addColorStop(0, `rgba(${tint}, ${a})`); f.addColorStop(1, `rgba(${tint}, 0)`); return f; };
  g.save();
  g.globalAlpha *= alpha;
  g.lineCap = g.lineJoin = "round";

  // Skin: one soft shape, so it reads as a hand and not as sticks.
  g.beginPath();
  for (const c of CHAINS) c.forEach((i, j) => (j ? g.lineTo(p[i].x, p[i].y) : g.moveTo(p[i].x, p[i].y)));
  [0, 1, 5, 9, 13, 17, 0].forEach((i, j) => (j ? g.lineTo(p[i].x, p[i].y) : g.moveTo(p[i].x, p[i].y)));
  g.lineWidth = palm * 0.2; g.strokeStyle = `rgba(${tint}, 0.2)`; g.fillStyle = `rgba(${tint}, 0.1)`;
  if (glow) { g.shadowColor = `rgba(${tint}, 0.9)`; g.shadowBlur = palm * 0.3; }
  g.stroke(); g.fill();
  g.beginPath();
  const w0 = arm(0.05, 0), w1 = arm(1.5, 0);
  g.moveTo(w0.x, w0.y); g.lineTo(w1.x, w1.y);
  g.lineCap = "butt"; g.lineWidth = palm * 0.45; g.strokeStyle = fade(0.2); g.stroke();
  g.lineCap = "round";
  g.shadowColor = "rgba(0, 0, 0, 0.35)"; g.shadowBlur = palm * 0.04;

  // Forearm: radius and ulna, fading out where the sleeve would be.
  for (const [a, b, w] of [[-0.15, -0.2, 0.17], [0.15, 0.17, 0.13]]) {
    const from = arm(0.1, a), to = arm(1.5, b), f = g.createLinearGradient(from.x, from.y, to.x, to.y);
    f.addColorStop(0, "rgba(255, 255, 255, 0.95)"); f.addColorStop(0.35, `rgba(${tint}, 0.6)`); f.addColorStop(1, `rgba(${tint}, 0)`);
    g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(to.x, to.y); g.lineWidth = palm * w * 0.35; g.strokeStyle = f; g.stroke();
  }
  // Wrist: one small dot under each finger.
  const roots = [5, 9, 13, 17];
  roots.forEach((i) => { const c = mix(p[0], p[i], 0.2); g.beginPath(); g.arc(c.x, c.y, palm * 0.035, 0, 2 * Math.PI); g.fillStyle = "rgba(255, 255, 255, 0.9)"; g.fill(); });
  // Palm, then fingers, with a small gap at every joint.
  roots.forEach((i, j) => bone(g, mix(p[0], p[i], 0.32), mix(p[0], p[i], 0.94), palm * 0.055 * WIDTH[j + 1]));
  CHAINS.forEach((c, f) => c.slice(1).forEach((i, j) => {
    const a = p[c[j]], b = p[i];
    bone(g, mix(a, b, 0.12), mix(a, b, 0.88), palm * (0.06 - 0.007 * j) * WIDTH[f]);
  }));
  // Light in the fingertips.
  for (const i of TIPS) {
    const f = g.createRadialGradient(p[i].x, p[i].y, 0, p[i].x, p[i].y, palm * 0.1);
    f.addColorStop(0, `rgba(${tint}, 0.75)`); f.addColorStop(1, `rgba(${tint}, 0)`);
    g.fillStyle = f; g.beginPath(); g.arc(p[i].x, p[i].y, palm * 0.1, 0, 2 * Math.PI); g.fill();
  }
  g.restore();
}
