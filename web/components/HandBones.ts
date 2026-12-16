/** Draws a hand as a glowing X-ray: soft skin, real bone shapes (wrist, palm, fingers) and the two bones of the forearm.
 *  `p` are the 21 MediaPipe landmarks in pixels. */
type P = { x: number; y: number };
const CHAINS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const WIDTH = [1.2, 1, 1.05, 0.98, 0.82]; // thumb to little finger
const TIPS = [4, 8, 12, 16, 20];
const mix = (a: P, b: P, k: number): P => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/** One bone: round heads at both ends and a slim shaft, lit from one side. */
function bone(g: CanvasRenderingContext2D, a: P, b: P, w: number, tint: string) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 1) return;
  const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, nx = -uy, ny = ux;
  const at = (along: number, side: number): [number, number] => [a.x + ux * along + nx * side, a.y + uy * along + ny * side];
  const r = w / 2, neck = r * 0.5, head = Math.min(len * 0.28, w);
  g.beginPath();
  g.moveTo(...at(0, 0));
  g.bezierCurveTo(...at(-r * 0.7, r * 0.5), ...at(-r * 0.4, r * 1.25), ...at(head * 0.45, r));
  g.bezierCurveTo(...at(head, r * 0.8), ...at(head, neck), ...at(len / 2, neck));
  g.bezierCurveTo(...at(len - head, neck), ...at(len - head, r * 0.85), ...at(len - head * 0.45, r * 1.05));
  g.bezierCurveTo(...at(len + r * 0.4, r * 1.2), ...at(len + r * 0.6, r * 0.5), ...at(len, 0));
  g.bezierCurveTo(...at(len + r * 0.6, -r * 0.5), ...at(len + r * 0.4, -r * 1.2), ...at(len - head * 0.45, -r * 1.05));
  g.bezierCurveTo(...at(len - head, -r * 0.85), ...at(len - head, -neck), ...at(len / 2, -neck));
  g.bezierCurveTo(...at(head, -neck), ...at(head, -r * 0.8), ...at(head * 0.45, -r));
  g.bezierCurveTo(...at(-r * 0.4, -r * 1.25), ...at(-r * 0.7, -r * 0.5), ...at(0, 0));
  const light = g.createLinearGradient(...at(len / 2, -r), ...at(len / 2, r));
  light.addColorStop(0, `rgba(${tint}, 0.75)`); light.addColorStop(0.4, "rgba(255, 255, 255, 0.98)"); light.addColorStop(1, `rgba(${tint}, 0.55)`);
  g.fillStyle = light;
  g.fill();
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
  g.lineWidth = palm * 0.27; g.strokeStyle = `rgba(${tint}, 0.2)`; g.fillStyle = `rgba(${tint}, 0.1)`;
  if (glow) { g.shadowColor = `rgba(${tint}, 0.9)`; g.shadowBlur = palm * 0.3; }
  g.stroke(); g.fill();
  g.beginPath();
  const w0 = arm(0.05, 0), w1 = arm(1.5, 0);
  g.moveTo(w0.x, w0.y); g.lineTo(w1.x, w1.y);
  g.lineCap = "butt"; g.lineWidth = palm * 0.62; g.strokeStyle = fade(0.2); g.stroke();
  g.lineCap = "round"; g.shadowBlur = 0; g.shadowColor = "transparent";

  // Forearm: radius and ulna, fading out where the sleeve would be.
  for (const [a, b, w] of [[-0.15, -0.2, 0.17], [0.15, 0.17, 0.13]]) {
    const from = arm(0.1, a), to = arm(1.5, b), f = g.createLinearGradient(from.x, from.y, to.x, to.y);
    f.addColorStop(0, "rgba(255, 255, 255, 0.95)"); f.addColorStop(0.35, `rgba(${tint}, 0.6)`); f.addColorStop(1, `rgba(${tint}, 0)`);
    g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(to.x, to.y); g.lineWidth = palm * w * 0.6; g.strokeStyle = f; g.stroke();
    g.beginPath(); g.arc(from.x, from.y, (palm * w) / 2, 0, 2 * Math.PI); g.fillStyle = "rgba(255, 255, 255, 0.92)"; g.fill();
  }
  // Wrist: two rows of four small bones.
  const roots = [5, 9, 13, 17];
  for (const [k, r] of [[0.1, 0.066], [0.25, 0.074]]) roots.forEach((i, j) => {
    const c = mix(p[0], p[i], k), s = (j - 1.5) * 0.085 * palm;
    g.beginPath(); g.ellipse(c.x - side.x * s, c.y - side.y * s, palm * r, palm * r * 0.82, Math.atan2(back.y, back.x) + j, 0, 2 * Math.PI);
    g.fillStyle = `rgba(255, 255, 255, ${0.78 - 0.06 * (j % 2)})`; g.fill();
  });
  // Palm, then fingers. A small gap at every joint, as in a real hand.
  roots.forEach((i, j) => bone(g, mix(p[0], p[i], 0.37), mix(p[0], p[i], 0.95), palm * 0.12 * WIDTH[j + 1], tint));
  CHAINS.forEach((c, f) => c.slice(1).forEach((i, j) => {
    const a = p[c[j]], b = p[i], last = j === 2;
    bone(g, mix(a, b, 0.09), mix(a, b, last ? 0.86 : 0.93), palm * (0.125 - 0.016 * j) * WIDTH[f], tint);
  }));
  // Light in the fingertips.
  for (const i of TIPS) {
    const f = g.createRadialGradient(p[i].x, p[i].y, 0, p[i].x, p[i].y, palm * 0.16);
    f.addColorStop(0, `rgba(${tint}, 0.75)`); f.addColorStop(1, `rgba(${tint}, 0)`);
    g.fillStyle = f; g.beginPath(); g.arc(p[i].x, p[i].y, palm * 0.16, 0, 2 * Math.PI); g.fill();
  }
  g.restore();
}
