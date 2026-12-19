import type { Hand, Pose, Status } from "@/lib/hand/gesture";
import { drawBones } from "./HandBones";

/** The look of hand control: a glowing hand in the preview, and on the map only a small pointer where the hand is.
 *  Both are drawn at the screen's frame rate and glide between camera pictures, so they never jump.
 *  With reduced motion there are no sparks in the preview. */
export type Look = {
  hands: Hand[]; chosen: Hand | null; aspect: number; pose: Pose; status: Status;
  palm: { x: number; y: number } | null; // page pixels, where the light is
  hold: number; dragging: boolean; target: boolean; // something under the light that can be pressed
};

const TIPS = [4, 8, 12, 16, 20];
const WHITE = "255, 255, 255";

type P = { x: number; y: number };
const HOLDS: Pose[] = ["fist"];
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
  let light: P | null = null, fade = 0, ring = 0, hold = 0;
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

  /** On the map: one quiet pointer, a small dot in a thin ring, with a soft dark edge so it shows on bright ground too. */
  function drawScreen(dt: number, now: number) {
    const { g } = size(screen);
    const want = look?.palm ?? null;
    const visible = !!want && look?.status !== "searching";
    fade += ((visible ? 1 : 0) - fade) * (1 - Math.exp(-dt * 10));
    if (want) {
      const k = 1 - Math.exp(-dt * 16);
      if (!light || fade < 0.02) light = { ...want };
      light.x += (want.x - light.x) * k; light.y += (want.y - light.y) * k;
    }
    g.shadowColor = "rgba(0, 0, 0, 0.45)"; g.shadowBlur = 4;
    waves = waves.filter((w) => now - w.born < 450); // a press: one thin ring that opens and fades
    for (const w of waves) {
      const a = (now - w.born) / 450;
      g.beginPath(); g.arc(w.x, w.y, 12 + 18 * (1 - (1 - a) ** 3), 0, 2 * Math.PI);
      g.lineWidth = 1.5; g.strokeStyle = `rgba(255, 255, 255, ${0.8 * (1 - a)})`; g.stroke();
    }
    if (!light || fade < 0.01 || !look) return;
    const { x, y } = light, pose = look.pose, asleep = look.status === "paused", f = fade;
    // The ring says what the hand does: wider for an open hand, smaller for a fist, smallest when pointing.
    const goal = asleep ? 8 : pose === "open" ? 16 : HOLDS.includes(pose) ? 12 : 10;
    ring += (goal - ring) * (1 - Math.exp(-dt * 12));
    hold += (look.hold - hold) * (1 - Math.exp(-dt * 20));
    const strong = look.target || look.dragging;
    g.beginPath(); g.arc(x, y, ring, 0, 2 * Math.PI);
    g.lineWidth = strong ? 2 : 1.25; g.strokeStyle = `rgba(255, 255, 255, ${(asleep ? 0.4 : strong ? 0.95 : 0.7) * f})`; g.stroke();
    if (hold > 0.02 && !asleep) { // the press fills the ring
      g.beginPath(); g.arc(x, y, ring, -Math.PI / 2, -Math.PI / 2 + hold * 2 * Math.PI);
      g.lineWidth = 2.5; g.strokeStyle = `rgba(255, 255, 255, ${f})`; g.stroke();
    }
    g.beginPath(); g.arc(x, y, asleep ? 2 : 3, 0, 2 * Math.PI);
    g.fillStyle = `rgba(255, 255, 255, ${(asleep ? 0.5 : 1) * f})`; g.fill();
  }

  function frame(now: number) {
    raf = 0;
    if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    drawPreview(dt); drawPreviewSparks(now); drawScreen(dt, now);
    const busy = !!look?.chosen || fade > 0.01 || waves.length > 0 || previewSparks.length > 0;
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
