import type * as CesiumNS from "cesium";
import { kindOf, rank, type AiPoints, type Area, type Kind } from "./types";

/** Borders, numbered markers and AI dots, drawn on a 2D canvas above the globe.
 *  Cesium does not smooth lines that lie on the ground, so they looked rough. A 2D canvas draws them at full screen resolution. */
export type Overlay = {
  select: (id: string | null) => void;
  showPoints: (ai: AiPoints | null, year: number, change: boolean) => void;
  /** Keeps an HTML element above a dot while the map moves. */
  pin: (dot: number | null, el: HTMLElement | null) => void;
  hit: (x: number, y: number) => { area?: string; dot?: number } | null;
};
type Feature = { properties: { id: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } };
type Place = { carto: CesiumNS.Cartographic; pos: CesiumNS.Cartesian3; x: number; y: number; ok: boolean };

const INK = "#1c1c1e";
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export function createOverlay(C: typeof CesiumNS, v: CesiumNS.Viewer, canvas: HTMLCanvasElement, areas: Area[], features: Feature[]): Overlay {
  const g = canvas.getContext("2d")!;
  const font = getComputedStyle(document.body).fontFamily;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const place = (lon: number, lat: number): Place => {
    const carto = C.Cartographic.fromDegrees(lon, lat, 1200);
    return { carto, pos: C.Cartographic.toCartesian(carto), x: 0, y: 0, ok: false };
  };
  const shapes = areas.map((a) => {
    const polys = features.filter((f) => f.properties.id === a.id)
      .flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][])));
    const [w, s, e, n] = a.bbox;
    return { id: a.id, rank: rank(a), centre: place(a.lon, a.lat), corners: [place(w, s), place(e, n)],
      rings: polys.flatMap((p) => p.map((r) => r.map(([x, y]) => place(x, y)))), path: new Path2D(), big: false };
  }).sort((a, b) => b.rank - a.rank); // draw the highest rank last, so it stays on top

  let selected: string | null = null;
  let ai: AiPoints | null = null;
  let dots: Place[] = [];
  let kinds: Kind[] | null = null; // set only in the change view
  let was: Kind[] | null = null; // the year before, to show what is new
  let fill: number[] = [], from: number[] = [], to: number[] = [];
  let changed = 0, appeared = 0;
  let dirty = true, dead = false;
  let pinned: { dot: number; el: HTMLElement } | null = null;
  const last = new Float64Array(34);

  // Ground heights come from the terrain that is on screen, so lines and dots sit exactly on it.
  // One lookup takes about 3 ms and there can be over a thousand points. All at once they froze the page for seconds,
  // so each frame does a few, and only while the map stands still. The nearest things to look at come first.
  function* points() {
    const W = v.canvas.clientWidth, H = v.canvas.clientHeight;
    const near = (p: Place) => p.ok && p.x > -80 && p.y > -80 && p.x < W + 80 && p.y < H + 80;
    const mine = shapes.filter((s) => s.id === selected);
    for (const s of mine) for (const r of s.rings) yield* r.filter(near);
    for (const s of mine) for (const r of s.rings) yield* r.filter((p) => !near(p)); // a point with a wrong height can be off the screen
    for (const s of shapes) { yield s.centre; yield* s.corners; }
    yield* dots.filter(near);
    for (const s of shapes) if (s.big && s.id !== selected) for (const r of s.rings) yield* r.filter(near);
  }
  let heightTimer: ReturnType<typeof setTimeout> | undefined;
  let work: Iterator<Place> | null = null, again = false, frame = 0, movedAt = 0;
  function refreshSome() {
    frame = 0;
    if (dead || v.isDestroyed()) return;
    const start = performance.now();
    while (work && start - movedAt > 150 && performance.now() - start < 5) {
      const { value: p, done } = work.next();
      if (done) { work = again ? points() : null; again = false; break; }
      const h = v.scene.globe.getHeight(p.carto);
      // While only coarse terrain is loaded, a height can be far below the ground. The land here is above sea level.
      if (h !== undefined && h > 0 && Math.abs(h - p.carto.height) > 0.5) { p.carto.height = h; C.Cartographic.toCartesian(p.carto, undefined, p.pos); dirty = true; }
    }
    if (work) frame = requestAnimationFrame(refreshSome);
  }
  const later = () => {
    clearTimeout(heightTimer);
    heightTimer = setTimeout(() => {
      if (work) again = true; // finish this round first, so new tiles cannot keep the last points waiting for ever
      else work = points();
      if (!frame) frame = requestAnimationFrame(refreshSome);
    }, 150);
  };
  const stopTiles = v.scene.globe.tileLoadProgressEvent.addEventListener(later);

  const m = new C.Matrix4();
  function draw() {
    const W = v.canvas.clientWidth, H = v.canvas.clientHeight, ratio = Math.min(window.devicePixelRatio || 1, 2);
    const now = performance.now();
    const proj = v.camera.frustum.projectionMatrix, view = v.camera.viewMatrix;
    let moved = last[32] !== W || last[33] !== H;
    for (let i = 0; i < 16; i++) {
      if (last[i] !== view[i as 0] || last[16 + i] !== proj[i as 0]) moved = true;
      last[i] = view[i as 0]; last[16 + i] = proj[i as 0];
    }
    last[32] = W; last[33] = H;
    const moving = ai !== null && now - Math.max(changed, appeared) < 1700;
    if (!moved && !dirty && !moving) return;
    if (moved) { movedAt = now; later(); }
    dirty = false;
    if (canvas.width !== Math.round(W * ratio) || canvas.height !== Math.round(H * ratio)) { canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio); }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, W, H);
    C.Matrix4.multiply(proj, view, m);
    const cam = v.camera.positionWC;
    const project = (p: Place) => {
      const { x, y, z } = p.pos;
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      p.ok = w > 0 && x * (cam.x - x) + y * (cam.y - y) + z * (cam.z - z) > 0; // in front of us, and not behind the globe
      p.x = (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2) * W;
      p.y = ((1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2) * H;
    };

    g.lineJoin = "round";
    for (const s of shapes) {
      project(s.centre); s.corners.forEach(project);
      const [a, b] = s.corners;
      s.big = a.ok && b.ok && Math.hypot(a.x - b.x, a.y - b.y) > 44;
      if (!s.big && s.id !== selected) continue;
      s.path = new Path2D();
      for (const r of s.rings) {
        r.forEach(project);
        if (r.some((p) => !p.ok)) continue;
        r.forEach((p, i) => (i ? s.path.lineTo(p.x, p.y) : s.path.moveTo(p.x, p.y)));
        s.path.closePath();
      }
      const on = s.id === selected;
      g.strokeStyle = "rgba(0,0,0,0.28)"; g.lineWidth = on ? 4 : 3; g.stroke(s.path);
      g.strokeStyle = on ? "#fff" : "rgba(255,255,255,0.7)"; g.lineWidth = on ? 1.75 : 1.25; g.stroke(s.path);
    }
    if (ai) {
      const grow = calm ? 1 : (now - appeared) / 1000, turn = calm ? 1 : ease((now - changed) / 600);
      dots.forEach((d, i) => {
        project(d);
        if (!d.ok || d.x < -9 || d.y < -9 || d.x > W + 9 || d.y > H + 9) return;
        fill[i] = from[i] + (to[i] - from[i]) * turn;
        const k = ease(grow * 2 - (i % 60) / 60);
        if (kinds) {
          // Shapes, not colours: filled = new, small grey = still mine, ring = maybe recovered, plus = seen only in 2026.
          const kind = kinds[i];
          if (!kind || k <= 0) return;
          const fresh = was !== null && was[i] !== kind, t = fresh && !calm ? (now - changed - (i % 12) * 35) / 600 : 1;
          if (t <= 0) return;
          const size = k * (fresh ? ease(t) : 1);
          if (fresh && t < 1.6 && kind !== "stay") { // a ring that spreads and fades, so the eye finds what is new this year
            g.beginPath(); g.arc(d.x, d.y, 6 + 16 * ease(t / 1.6), 0, 2 * Math.PI);
            g.lineWidth = 1.25; g.strokeStyle = `rgba(255,255,255,${(0.8 * (1 - t / 1.6)).toFixed(3)})`; g.stroke();
          }
          g.beginPath();
          if (kind === "once") {
            const q = 4.5 * size;
            g.moveTo(d.x - q, d.y); g.lineTo(d.x + q, d.y); g.moveTo(d.x, d.y - q); g.lineTo(d.x, d.y + q);
          } else g.arc(d.x, d.y, (kind === "stay" ? 2.4 : 5.5) * size, 0, 2 * Math.PI);
          if (kind === "back" || kind === "once") { g.lineWidth = 4.2; g.strokeStyle = "rgba(0,0,0,0.6)"; g.stroke(); g.lineWidth = 1.9; g.strokeStyle = "#fff"; g.stroke(); }
          else { g.fillStyle = kind === "new" ? "#fff" : "rgba(205,205,210,0.75)"; g.fill(); g.lineWidth = kind === "new" ? 1.75 : 0.75; g.strokeStyle = "rgba(0,0,0,0.65)"; g.stroke(); }
          if (pinned?.dot === i) { g.beginPath(); g.arc(d.x, d.y, 11, 0, 2 * Math.PI); g.lineWidth = 1.75; g.strokeStyle = "#fff"; g.stroke(); }
          return;
        }
        const r = (2.6 + 1.6 * fill[i]) * k;
        if (r <= 0) return;
        g.beginPath(); g.arc(d.x, d.y, r, 0, 2 * Math.PI);
        g.fillStyle = `rgba(255,255,255,${(0.95 * fill[i]).toFixed(3)})`; g.fill();
        g.lineWidth = 1.1; g.strokeStyle = fill[i] > 0.5 ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.75)"; g.stroke();
        if (pinned?.dot === i) { g.beginPath(); g.arc(d.x, d.y, 10, 0, 2 * Math.PI); g.lineWidth = 1.75; g.strokeStyle = "#fff"; g.stroke(); }
      });
    }
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const s of shapes) {
      if (s.big || !s.centre.ok || (ai && s.id === selected)) continue;
      const top = s.rank <= 10, r = top ? 12 : 4.5;
      g.beginPath(); g.arc(s.centre.x, s.centre.y, r, 0, 2 * Math.PI);
      g.fillStyle = INK; g.fill(); g.lineWidth = 1.25; g.strokeStyle = "#fff"; g.stroke();
      if (top) { g.fillStyle = "#fff"; g.font = `600 12px ${font}`; g.fillText(String(s.rank), s.centre.x, s.centre.y + 0.5); }
    }
    if (pinned) {
      const d = dots[pinned.dot];
      if (d) {
        const x = Math.min(Math.max(d.x, 130), W - 130), below = d.y < 260;
        pinned.el.style.transform = `translate(${x}px, ${d.y + (below ? 18 : -18)}px) translate(-50%, ${below ? "0" : "-100%"})`;
        pinned.el.style.visibility = d.ok ? "visible" : "hidden";
      }
    }
  }
  const stopDraw = v.scene.postRender.addEventListener(draw);
  const destroy = v.destroy.bind(v);
  v.destroy = () => { dead = true; clearTimeout(heightTimer); cancelAnimationFrame(frame); stopTiles(); stopDraw(); return destroy(); };

  return {
    select(id) { selected = id; dirty = true; later(); },
    showPoints(next, year, change) {
      const before = kinds;
      kinds = next && change ? next.points.map((_, i) => kindOf(next, i, year)) : null;
      was = next === ai && kinds ? before : null;
      if ((before === null) !== (kinds === null)) appeared = performance.now();
      const k = next ? Math.max(0, next.years.indexOf(year)) : 0;
      const result = next ? next.points.map((p) => (p.p[k] >= next.cutoff ? 1 : 0)) : [];
      if (next !== ai) {
        ai = next; pinned = null;
        dots = next ? next.points.map((p) => place(p.lon, p.lat)) : [];
        from = result; fill = [...result]; appeared = performance.now();
      } else { from = [...fill]; }
      to = result; changed = performance.now(); dirty = true; later();
    },
    pin(dot, el) { pinned = dot !== null && el ? { dot, el } : null; dirty = true; },
    hit(x, y) {
      if (ai) {
        let best = -1, near = 11;
        dots.forEach((d, i) => { const r = Math.hypot(d.x - x, d.y - y); if (d.ok && r < near && (!kinds || kinds[i])) { near = r; best = i; } });
        if (best >= 0) return { dot: best };
      }
      for (let i = shapes.length - 1; i >= 0; i--) {
        const s = shapes[i];
        if (!s.big && s.centre.ok && Math.hypot(s.centre.x - x, s.centre.y - y) < 16) return { area: s.id };
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      const s = shapes.find((q) => q.big && q.id !== selected && g.isPointInPath(q.path, x, y));
      return s ? { area: s.id } : null;
    },
  };
}
