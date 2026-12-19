import type { Hand, Pose, Status } from "@/lib/hand/gesture";
import { drawBones } from "./HandBones";

/** The look of hand control: a glowing hand in the preview, and on the map only a short ring where something is pressed.
 *  Both are drawn at the screen's frame rate and glide between camera pictures, so they never jump.
 *  With reduced motion there are no sparks in the preview. */
export type Look = {
  hands: Hand[]; chosen: Hand | null; aspect: number; pose: Pose; status: Status;
};

const TIPS = [4, 8, 12, 16, 20];
const WHITE = "255, 255, 255";

type P = { x: number; y: number };
function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgba(${color}, ${a})`); f.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill();
}

export function createMagic(preview: HTMLCanvasElement, screen: HTMLCanvasElement) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let look: Look | null = null, raf = 0, last = performance.now(), dead = false;
  // The hand, gliding towards the newest picture. Units: picture heights.
  let shown: P[] | null = null;
  let waves: { x: number; y: number; born: number }[] = [];
  const tipsBefore: { x: number; y: number }[] = [];

  function size(c: HTMLCanvasElement) {
    const ratio = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * ratio) || c.height !== Math.round(H * ratio)) { c.width = Math.round(W * ratio); c.height = Math.round(H * ratio); }
    const g = c.getContext("2d")!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, W, H);
    return { g, W, H };
  }

  function follow(was: P[] | null, h: Hand | null | undefined, dt: number): P[] | null {
    if (!h) return null;
    const to = h.points.map((q) => ({ x: q.x * look!.aspect, y: q.y }));
    if (!was) return to;
    const k = 1 - Math.exp(-dt * 20);
    was.forEach((q, i) => { q.x += (to[i].x - q.x) * k; q.y += (to[i].y - q.y) * k; });
    return was;
  }
  function drawPreview(dt: number) {
    const { g, W, H } = size(preview);
    if (!look) return;
    const px = (list: P[]) => list.map((q) => ({ x: (q.x / look!.aspect) * W, y: q.y * H }));
    for (const h of look.hands) // other hands: faint and grey, so the presenter sees they are ignored
      if (h !== look.chosen) drawBones(g, h.points.map((q) => ({ x: q.x * W, y: q.y * H })), { tint: "200, 200, 205", alpha: 0.3, glow: false });
    shown = follow(shown, look.chosen, dt);
    if (!shown) return;
    const p = px(shown), asleep = look.status === "paused";
    drawBones(g, p, { tint: asleep ? "200, 200, 205" : WHITE, alpha: asleep ? 0.6 : 1 });
    // Fingertips that move leave a few sparks behind.
    TIPS.forEach((i, j) => {
      const b = tipsBefore[j];
      if (b && !asleep && Math.hypot(p[i].x - b.x, p[i].y - b.y) > 1.5 && Math.random() < 0.5) previewSparks.push({ x: p[i].x, y: p[i].y, born: performance.now() });
      tipsBefore[j] = { x: p[i].x, y: p[i].y };
    });
  }
  let previewSparks: { x: number; y: number; born: number }[] = [];
  function drawPreviewSparks(now: number) {
    if (calm || !previewSparks.length) return;
    const g = preview.getContext("2d")!;
    g.save(); g.globalCompositeOperation = "lighter";
    previewSparks = previewSparks.filter((s) => now - s.born < 500).slice(-60);
    for (const s of previewSparks) glow(g, s.x, s.y - (now - s.born) / 60, 3, WHITE, 0.6 * (1 - (now - s.born) / 500));
    g.restore();
  }

  /** On the map nothing follows the hand; only a press shows, as one thin ring that opens and fades. */
  function drawScreen(now: number) {
    const { g } = size(screen);
    g.shadowColor = "rgba(0, 0, 0, 0.45)"; g.shadowBlur = 4; // a soft dark edge, so it shows on bright ground too
    waves = waves.filter((w) => now - w.born < 450);
    for (const w of waves) {
      const a = (now - w.born) / 450;
      g.beginPath(); g.arc(w.x, w.y, 12 + 18 * (1 - (1 - a) ** 3), 0, 2 * Math.PI);
      g.lineWidth = 1.5; g.strokeStyle = `rgba(255, 255, 255, ${0.8 * (1 - a)})`; g.stroke();
    }
  }

  function frame(now: number) {
    raf = 0;
    if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    drawPreview(dt); drawPreviewSparks(now); drawScreen(now);
    const busy = !!look?.chosen || waves.length > 0 || previewSparks.length > 0;
    if (busy) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  return {
    show(next: Look) { look = next; wake(); },
    /** Something was pressed: one thin ring opens where the hand is. */
    burst(x: number, y: number) {
      waves.push({ x, y, born: performance.now() });
      wake();
    },
    stop() { dead = true; cancelAnimationFrame(raf); size(screen); },
  };
}
