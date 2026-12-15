import type { Hand, Pose, Status } from "@/lib/hand/gesture";

/** The look of hand control: a glowing hand in the preview, and a light that follows the hand on the map.
 *  Both are drawn at the screen's frame rate and glide between camera pictures, so they never jump.
 *  With reduced motion there are no sparks or trails. */
export type Look = {
  hands: Hand[]; chosen: Hand | null; pose: Pose; status: Status;
  palm: { x: number; y: number } | null; // page pixels, where the light is
  hold: number; dragging: boolean; target: boolean; // something under the light that can be pressed
};
type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; hue: number };

const FINGERS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [0, 9, 10, 11, 12], [0, 13, 14, 15, 16], [0, 17, 18, 19, 20]];
const KNUCKLES = [5, 9, 13, 17];
const TIPS = [4, 8, 12, 16, 20];
const SKY = "125, 211, 252", LILAC = "196, 181, 253";

/** A soft line through the joints: each corner becomes a curve, so the hand looks supple, not like sticks. */
function curve(g: CanvasRenderingContext2D, p: { x: number; y: number }[]) {
  g.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2);
  const end = p[p.length - 1];
  g.lineTo(end.x, end.y);
}
function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgba(${color}, ${a})`); f.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill();
}

export function createMagic(preview: HTMLCanvasElement, screen: HTMLCanvasElement) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let look: Look | null = null, raf = 0, last = performance.now(), dead = false;
  let shown: { x: number; y: number }[] | null = null; // the preview hand, gliding towards the newest picture
  let light: { x: number; y: number } | null = null, fade = 0, spin = 0, ring = 0, hold = 0;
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

  function drawPreview(dt: number) {
    const { g, W, H } = size(preview);
    if (!look) return;
    g.lineCap = g.lineJoin = "round";
    for (const h of look.hands) { // other hands: a faint grey outline, so the presenter sees they are ignored
      if (h === look.chosen) continue;
      g.beginPath();
      for (const f of FINGERS) curve(g, f.map((i) => ({ x: h.points[i].x * W, y: h.points[i].y * H })));
      g.lineWidth = 1; g.strokeStyle = "rgba(255,255,255,0.28)"; g.stroke();
    }
    const h = look.chosen;
    if (!h) { shown = null; return; }
    const target = h.points.map((p) => ({ x: p.x * W, y: p.y * H }));
    const k = 1 - Math.exp(-dt * 22);
    if (!shown) shown = target.map((p) => ({ ...p }));
    else shown.forEach((p, i) => { p.x += (target[i].x - p.x) * k; p.y += (target[i].y - p.y) * k; });
    const p = shown, asleep = look.status === "paused", color = asleep ? "200, 200, 205" : SKY;
    g.save();
    g.globalCompositeOperation = "lighter";
    const lines = () => { g.beginPath(); for (const f of FINGERS) curve(g, f.map((i) => p[i])); curve(g, KNUCKLES.map((i) => p[i])); };
    lines(); g.lineWidth = 9; g.strokeStyle = `rgba(${color}, 0.16)`; g.stroke(); // wide soft glow
    lines(); g.lineWidth = 4; g.strokeStyle = `rgba(${asleep ? color : LILAC}, 0.32)`; g.stroke();
    lines(); g.lineWidth = 1.6; g.strokeStyle = asleep ? "rgba(235,235,240,0.7)" : "rgba(255,255,255,0.95)"; g.stroke(); // bright core
    for (const i of TIPS) glow(g, p[i].x, p[i].y, 7, color, 0.9);
    for (const i of [0, ...KNUCKLES]) glow(g, p[i].x, p[i].y, 3.5, color, 0.6);
    if (look.pose === "pinch" && !asleep) { // a small light where thumb and finger meet
      const x = (p[4].x + p[8].x) / 2, y = (p[4].y + p[8].y) / 2;
      glow(g, x, y, 14, LILAC, 0.9); glow(g, x, y, 5, "255, 255, 255", 1);
    }
    g.restore();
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
    const { x, y } = light, pose = look.pose, asleep = look.status === "paused", f = fade;
    spin += dt * (pose === "open" ? 1.6 : 0.8);
    const goal = pose === "open" ? 30 : pose === "fist" || asleep ? 12 : pose === "pinch" ? 16 : 20;
    ring += (goal - ring) * (1 - Math.exp(-dt * 12));
    hold += (look.hold - hold) * (1 - Math.exp(-dt * 20));
    if (asleep) { glow(g, x, y, 22, "200, 200, 205", 0.35 * f); glow(g, x, y, 4, "255, 255, 255", 0.6 * f); return; }
    glow(g, x, y, ring * 2.2, look.target ? LILAC : SKY, (look.target ? 0.5 : 0.32) * f); // halo
    g.beginPath(); g.arc(x, y, ring, 0, 2 * Math.PI);
    g.lineWidth = look.dragging ? 3 : 1.4; g.strokeStyle = `rgba(255,255,255,${(look.dragging ? 0.95 : 0.6) * f})`; g.stroke();
    if (!calm && pose !== "fist") for (let i = 0; i < 3; i++) { // three small lights circle the ring
      const a = spin + (i * 2 * Math.PI) / 3, d = pose === "pinch" ? ring * (0.55 + 0.25 * Math.sin(now / 160)) : ring;
      glow(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 5, i === 1 ? LILAC : SKY, 0.9 * f);
      glow(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 1.8, "255, 255, 255", f);
    }
    if (hold > 0.02) { // the press fills up as a ring of light
      g.beginPath(); g.arc(x, y, ring + 7, -Math.PI / 2, -Math.PI / 2 + hold * 2 * Math.PI);
      g.lineWidth = 7; g.strokeStyle = `rgba(${LILAC}, ${0.35 * f})`; g.stroke();
      g.lineWidth = 3; g.strokeStyle = `rgba(255,255,255,${0.95 * f})`; g.stroke();
    }
    glow(g, x, y, 9, "255, 255, 255", (pose === "fist" ? 0.5 : 0.95) * f); // core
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
