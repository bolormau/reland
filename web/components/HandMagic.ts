import type { Hand, Pose, Status } from "@/lib/hand/gesture";
import { drawBones } from "./HandBones";

/** The look of hand control: a glowing hand in the preview, and the same hand floating on the map, with a light where it works.
 *  Both are drawn at the screen's frame rate and glide between camera pictures, so they never jump.
 *  With reduced motion there are no sparks or trails. */
export type Look = {
  hands: Hand[]; chosen: Hand | null; second: Hand | null; aspect: number; pose: Pose; status: Status;
  palm: { x: number; y: number } | null; // page pixels, where the light is
  hold: number; dragging: boolean; faint: boolean; target: boolean; // something under the light that can be pressed
};
type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; hue: number };

const TIPS = [4, 8, 12, 16, 20];
const SKY = "125, 211, 252", LILAC = "196, 181, 253";

type P = { x: number; y: number };
const HOLDS: Pose[] = ["fist", "pinch"];
const centre = (p: P[]) => { const c = { x: 0, y: 0 }; for (const i of [0, 5, 9, 13, 17]) { c.x += p[i].x / 5; c.y += p[i].y / 5; } return c; };
function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgba(${color}, ${a})`); f.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill();
}

export function createMagic(preview: HTMLCanvasElement, screen: HTMLCanvasElement) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let look: Look | null = null, raf = 0, last = performance.now(), dead = false;
  // Both hands, gliding towards the newest picture. Units: picture heights.
  let shown: P[] | null = null, shown2: P[] | null = null, palm = 0, lift = { x: 0, y: 0 };
  let light: P | null = null, fade = 0, spin = 0, ring = 0, hold = 0;
  let sparks: Spark[] = [], waves: { x: number; y: number; born: number }[] = [];
  const tipsBefore: { x: number; y: number }[] = [];

  function size(c: HTMLCanvasElement) {
    const ratio = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * ratio) || c.height !== Math.round(H * ratio)) { c.width = Math.round(W * ratio); c.height = Math.round(H * ratio); }
    const g = c.getContext("2d")!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, W, H);
    return { g, W, H };
  }
  function spark(x: number, y: number, speed: number, life: number, sizeOf = 1.6) {
    if (calm || sparks.length > 320) return;
    const a = Math.random() * 2 * Math.PI, v = speed * (0.3 + Math.random());
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, born: performance.now(), life: life * (0.6 + Math.random() * 0.6), size: sizeOf * (0.6 + Math.random()), hue: Math.random() });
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
      if (h !== look.chosen && h !== look.second) drawBones(g, h.points.map((q) => ({ x: q.x * W, y: q.y * H })), { tint: "200, 200, 205", alpha: 0.3, glow: false });
    shown = follow(shown, look.chosen, dt); shown2 = follow(shown2, look.second, dt);
    if (shown2) drawBones(g, px(shown2), { tint: LILAC });
    if (!shown) return;
    const p = px(shown), asleep = look.status === "paused";
    drawBones(g, p, { tint: asleep ? "200, 200, 205" : SKY, alpha: asleep ? 0.6 : 1 });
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
    for (const s of previewSparks) glow(g, s.x, s.y - (now - s.born) / 60, 3, SKY, 0.6 * (1 - (now - s.born) / 500));
    g.restore();
  }

  /** The hand on the map. While pointing, the fingertip is on the light, so it touches what it presses. Two fists float around the middle of the map. Returns the places of both. */
  function drawHologram(g: CanvasRenderingContext2D, dt: number): [P, P] | null {
    if (!shown || !light || !look) return null;
    const c = centre(shown), across = Math.hypot(shown[5].x - shown[17].x, shown[5].y - shown[17].y) * 1.3;
    const now = Math.max(Math.hypot(shown[0].x - shown[9].x, shown[0].y - shown[9].y), across);
    palm = palm ? palm + (now - palm) * (1 - Math.exp(-dt * 3)) : now; // smoothed, so the hand does not grow and shrink
    const scale = Math.min(84, Math.max(44, screen.clientHeight * 0.066)) / palm;
    const c2 = shown2 && centre(shown2);
    const tip = c2 ? { x: (c.x + c2.x) / 2, y: (c.y + c2.y) / 2 } : look.pose === "point" ? shown[8] : look.pose === "pinch" ? { x: (shown[4].x + shown[8].x) / 2, y: (shown[4].y + shown[8].y) / 2 } : c;
    const k = 1 - Math.exp(-dt * 12);
    lift.x += (tip.x - c.x - lift.x) * k; lift.y += (tip.y - c.y - lift.y) * k;
    const place = (q: P) => ({ x: light!.x + (q.x - c.x - lift.x) * scale, y: light!.y + (q.y - c.y - lift.y) * scale });
    const asleep = look.status === "paused", alpha = fade * (asleep ? 0.4 : look.faint ? 0.3 : 0.82); // faint: the guide is open, so its words stay readable
    drawBones(g, shown.map(place), { tint: asleep ? "200, 200, 205" : SKY, alpha });
    if (!shown2 || !c2) return null;
    drawBones(g, shown2.map(place), { tint: LILAC, alpha });
    return [place(c), place(c2)];
  }
  /** A living line of light between the two hands. */
  function beam(g: CanvasRenderingContext2D, a: P, b: P, now: number) {
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d;
    for (const [w, alpha, color, phase] of [[7, 0.16, LILAC, 0], [2.5, 0.5, SKY, 1], [1.2, 0.9, "255, 255, 255", 2]] as const) {
      g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, wave = calm ? 0 : Math.sin(Math.PI * t) * Math.sin(t * 9 + now / 130 + phase) * Math.min(12, d * 0.05);
        g.lineTo(a.x + (b.x - a.x) * t + nx * wave, a.y + (b.y - a.y) * t + ny * wave);
      }
      g.lineWidth = w; g.strokeStyle = `rgba(${color}, ${alpha * fade})`; g.stroke();
    }
    glow(g, a.x, a.y, 46, SKY, 0.35 * fade); glow(g, b.x, b.y, 46, LILAC, 0.4 * fade);
    if (Math.random() < 0.5) { const t = Math.random(); spark(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 24, 600); }
  }

  function drawScreen(dt: number, now: number) {
    const { g } = size(screen);
    const want = look?.palm ?? null;
    const visible = !!want && look?.status !== "searching";
    fade += ((visible ? 1 : 0) - fade) * (1 - Math.exp(-dt * 10));
    if (want) {
      const k = 1 - Math.exp(-dt * 16);
      if (!light || fade < 0.02) light = { ...want };
      const before = { ...light };
      light.x += (want.x - light.x) * k; light.y += (want.y - light.y) * k;
      // A trail of light, more when the hand moves faster.
      const moved = Math.hypot(light.x - before.x, light.y - before.y);
      for (let i = 0; i < Math.min(6, moved / 5); i++) spark(before.x + (light.x - before.x) * Math.random(), before.y + (light.y - before.y) * Math.random(), 18, 700, 1.8);
    }
    g.globalCompositeOperation = "lighter";
    // Sparks and waves live on after the hand is gone.
    sparks = sparks.filter((s) => now - s.born < s.life);
    for (const s of sparks) {
      const age = (now - s.born) / s.life;
      s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 1 - dt * 1.5; s.vy *= 1 - dt * 1.5;
      glow(g, s.x, s.y, s.size * 3, s.hue < 0.5 ? SKY : LILAC, 0.75 * (1 - age));
      glow(g, s.x, s.y, s.size, "255, 255, 255", 0.9 * (1 - age));
    }
    waves = waves.filter((w) => now - w.born < 600);
    for (const w of waves) {
      const a = (now - w.born) / 600;
      g.beginPath(); g.arc(w.x, w.y, 14 + 46 * (1 - (1 - a) ** 3), 0, 2 * Math.PI);
      g.lineWidth = 2.5 * (1 - a); g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - a)})`; g.stroke();
    }
    if (!light || fade < 0.01 || !look) return;
    g.globalCompositeOperation = "source-over";
    const other = drawHologram(g, dt);
    g.globalCompositeOperation = "lighter";
    const { x, y } = light, pose = look.pose, asleep = look.status === "paused", f = fade;
    spin += dt * (pose === "open" ? 1.6 : 0.8);
    const goal = asleep ? 12 : pose === "open" ? 30 : HOLDS.includes(pose) ? 24 : 18;
    ring += (goal - ring) * (1 - Math.exp(-dt * 12));
    hold += (look.hold - hold) * (1 - Math.exp(-dt * 20));
    if (asleep) { glow(g, x, y, 22, "200, 200, 205", 0.35 * f); glow(g, x, y, 4, "255, 255, 255", 0.6 * f); return; }
    if (other) beam(g, ...other, now); // energy between two fists
    glow(g, x, y, ring * 2.2, look.target ? LILAC : SKY, (look.target ? 0.5 : 0.32) * f); // halo
    g.beginPath(); g.arc(x, y, ring, 0, 2 * Math.PI);
    g.lineWidth = look.dragging ? 3 : 1.4; g.strokeStyle = `rgba(255,255,255,${(look.dragging ? 0.95 : 0.6) * f})`; g.stroke();
    if (!calm) for (let i = 0; i < 3; i++) { // three small lights circle the ring
      const a = spin + (i * 2 * Math.PI) / 3, d = HOLDS.includes(pose) ? ring * (0.55 + 0.25 * Math.sin(now / 160)) : ring;
      glow(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 5, i === 1 ? LILAC : SKY, 0.9 * f);
      glow(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 1.8, "255, 255, 255", f);
    }
    if (hold > 0.02) { // the press fills up as a ring of light
      g.beginPath(); g.arc(x, y, ring + 7, -Math.PI / 2, -Math.PI / 2 + hold * 2 * Math.PI);
      g.lineWidth = 7; g.strokeStyle = `rgba(${LILAC}, ${0.35 * f})`; g.stroke();
      g.lineWidth = 3; g.strokeStyle = `rgba(255,255,255,${0.95 * f})`; g.stroke();
    }
    glow(g, x, y, 9, "255, 255, 255", (HOLDS.includes(pose) || pose === "open" ? 0.45 : 0.95) * f); // core
  }

  function frame(now: number) {
    raf = 0;
    if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    drawPreview(dt); drawPreviewSparks(now); drawScreen(dt, now);
    const busy = !!look?.chosen || fade > 0.01 || sparks.length > 0 || waves.length > 0 || previewSparks.length > 0;
    if (busy) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  return {
    show(next: Look) { look = next; wake(); },
    /** Something was pressed: a burst of sparks and a wave of light. */
    burst(x: number, y: number) {
      waves.push({ x, y, born: performance.now() });
      for (let i = 0; i < 26; i++) spark(x, y, 160, 750, 2);
      wake();
    },
    stop() { dead = true; cancelAnimationFrame(raf); size(screen); },
  };
}
