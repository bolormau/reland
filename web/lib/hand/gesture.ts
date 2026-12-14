/** Hand control, the thinking part: hand positions go in, map actions come out.
 *  No camera, browser or map code here, so made-up hands can test it (tests/hand.test.mjs).
 *
 *  Coordinates: x and y run from 0 to 1 across the camera picture, already mirrored, so the presenter's right is the screen's right. */
export type Point = { x: number; y: number; z: number };
export type Hand = {
  points: Point[]; // the 21 MediaPipe landmarks in the picture
  world: Point[]; // the same landmarks in metres, so a tilted finger still has its real length
};
export type Pose = "open" | "point" | "pinch" | "two" | "fist" | "none";
export type Spot = { x: number; y: number }; // on the screen, 0 to 1
export type Action =
  | { type: "pan"; dx: number; dy: number } // share of the screen height
  | { type: "move"; zoom: number; turn: number } // speed, -1 to 1; without this action the speed is 0
  | { type: "press"; at: Spot }
  | { type: "drag"; at: Spot } // moves what the pinch took hold of
  | { type: "drop" }
  | { type: "year"; by: 1 | -1 };
export type Status = "searching" | "ready" | "paused";
export type State = {
  status: Status;
  pose: Pose; // the recognised gesture, after the hold time
  hand: Hand | null; // the one hand that is followed
  near: { x: number; y: number; r: number } | null; // where to look for it in the next picture; null = look everywhere
  cursor: Spot | null;
  hold: number; // 0 to 1: the press, pause or resume that is filling up
  dragging: boolean;
  actions: Action[];
};
/** What the screen knows and the hand does not. */
export type Screen = {
  target: (at: Spot) => string | null; // a name for the thing that a press would hit
  grab: (at: Spot) => boolean; // true when a pinch here takes hold of a slider or a list
};

export const TUNING = {
  minPalm: 0.055, // palm length as a share of the picture height; smaller hands are too far away or someone in the background
  appear: 250, // ms a hand must be seen before it counts
  lost: 600, // ms the followed hand may be missing before we let it go
  remember: 10_000, // ms during which a much smaller hand cannot take over
  settle: 130, // ms a new pose must last
  press: 850, pressRadius: 0.035, // hold still on one thing
  pause: 900, resume: 900, // hold a fist, hold an open hand still
  panDead: 0.014, panGain: 1.7, panRest: 350,
  pinchDead: 0.035, pinchFull: 0.17, // share of the picture height: no effect, full speed
  yearStep: 0.11,
  tooFast: 3, // picture heights per second: an arm that drops, not a gesture
  edge: 0.03, // a palm this close to the edge is leaving the picture
  zone: { left: 0.2, right: 0.8, top: 0.12, bottom: 0.6 }, // this part of the picture covers the whole screen, so nobody has to reach far
  afterPress: 500,
} as const;
const K = TUNING;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** 1 = a straight finger, under 0.7 = folded. Finger 1 is the index, 4 the little finger. */
function straight(w: Point[], finger: number) {
  const b = 1 + finger * 4;
  const length = dist(w[b], w[b + 1]) + dist(w[b + 1], w[b + 2]) + dist(w[b + 2], w[b + 3]);
  return length ? dist(w[b], w[b + 3]) / length : 0;
}

/** The pose of one hand in one picture. `was` gives each pose a little grip, so it does not flicker on the limit. */
export function readPose({ world: w }: Hand, was: Pose = "none"): Pose {
  const palm = dist(w[0], w[9]);
  if (!palm) return "none";
  const s = [1, 2, 3, 4].map((f) => straight(w, f));
  const gap = dist(w[4], w[8]) / palm;
  // In a fist the thumb also lies near the index tip, but there the index finger is folded.
  if (gap < (was === "pinch" ? 0.5 : 0.32) && s[0] > (was === "pinch" ? 0.45 : 0.55)) return "pinch";
  const up = (i: number, pose: Pose) => s[i] > (was === pose ? 0.8 : 0.88);
  const down = (i: number, pose: Pose) => s[i] < (was === pose ? 0.84 : 0.78);
  if (up(0, "open") && up(1, "open") && up(2, "open") && s[3] > 0.7) return "open";
  if (up(0, "two") && up(1, "two") && down(2, "two") && down(3, "two")) return "two";
  if (up(0, "point") && down(1, "point") && down(2, "point") && down(3, "point")) return "point";
  if ([0, 1, 2, 3].every((i) => down(i, "fist"))) return "fist";
  return "none";
}

/** One Euro filter (Casiez et al., 2012): smooth while the hand is slow, quick while it moves. */
function smoother(minCutoff = 1.3, beta = 6) {
  let x: number | null = null, dx = 0, last = 0;
  const alpha = (cutoff: number, dt: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
  return (v: number, t: number) => {
    if (x === null) { x = v; last = t; return v; }
    const dt = Math.max(0.001, (t - last) / 1000);
    last = t;
    dx += alpha(1, dt) * ((v - x) / dt - dx);
    x += alpha(minCutoff + beta * Math.abs(dx), dt) * (v - x);
    return x;
  };
}

const palmOf = (h: Hand): Spot => {
  const p = [0, 5, 9, 13, 17].map((i) => h.points[i]);
  return { x: p.reduce((a, q) => a + q.x, 0) / 5, y: p.reduce((a, q) => a + q.y, 0) / 5 };
};
/** How big the hand looks, as a share of the picture height. The larger of two lengths, so a hand that points at the camera keeps its size. */
const sizeOf = (h: Hand, aspect: number) => {
  const d = (a: number, b: number) => Math.hypot((h.points[a].x - h.points[b].x) * aspect, h.points[a].y - h.points[b].y);
  return Math.max(d(0, 9), d(5, 17) * 1.3);
};
const toScreen = (p: Spot): Spot => ({
  x: clamp((p.x - K.zone.left) / (K.zone.right - K.zone.left)),
  y: clamp((p.y - K.zone.top) / (K.zone.bottom - K.zone.top)),
});

export function createControl() {
  const fresh = (t: number) => ({
    since: t, seen: t, ready: false, at: null as Spot | null, // followed hand
    smooth: [smoother(), smoother(), smoother(), smoother()],
    pose: "none" as Pose, next: "none" as Pose, nextAt: t, poseAt: t,
    palm: null as Spot | null, palmT: 0,
  });
  let me: ReturnType<typeof fresh> | null = null;
  // Our own clock. When the page freezes for a second, that second was not spent holding still, so it does not count.
  let clock = 0, lastStep: number | null = null;
  let lastSize = 0, lastSeen = -Infinity;
  let paused = false;
  let cursor: Spot | null = null, pointedAt = -Infinity;
  let dwell: { key: string; at: Spot; t: number } | null = null, pressed: string | null = null, pressedT = -Infinity;
  let pan = { from: null as Spot | null, moving: false, movedAt: 0 };
  let pinch: { from: Spot; cursor: Spot; grabbed: boolean; axis: "zoom" | "turn" | null } | null = null;
  let year: Spot | null = null;
  let still: { at: Spot; t: number } | null = null;

  /** Forget the running gesture. Returns the drop, when something was held. */
  function letGo(): Action[] {
    const held = pinch?.grabbed;
    pan = { from: null, moving: false, movedAt: 0 }; pinch = null; year = null; still = null; dwell = null;
    return held ? [{ type: "drop" }] : [];
  }

  function choose(hands: Hand[], t: number, aspect: number): Hand | null {
    if (me?.at) { // keep the hand we have: the nearest one, and only if it can be the same hand
      const at = me.at, reach = 0.18 + Math.min(0.2, (t - me.seen) / 2000);
      let best: Hand | null = null, near = reach;
      for (const h of hands) {
        const p = palmOf(h), d = Math.hypot((p.x - at.x) * aspect, p.y - at.y), size = sizeOf(h, aspect);
        if (d < near && size > lastSize * 0.55 && size < lastSize * 1.8) { near = d; best = h; }
      }
      if (best || t - me.seen < K.lost) return best;
      me = null;
    }
    const floor = Math.max(K.minPalm, t - lastSeen < K.remember ? lastSize * 0.6 : 0);
    const size = (h: Hand) => sizeOf(h, aspect);
    return hands.filter((h) => size(h) >= floor).sort((a, b) => size(b) - size(a))[0] ?? null; // the largest is the closest: the presenter
  }

  /** One camera picture, taken at `at` ms. `aspect` is its width divided by its height. */
  function step(at: number, hands: Hand[], screen: Screen, aspect = 16 / 9): State {
    clock += lastStep === null ? 0 : Math.min(120, Math.max(1, at - lastStep));
    lastStep = at;
    const t = clock;
    const actions: Action[] = [];
    const say = (status: Status, hand: Hand | null, hold = 0): State => ({ status, pose: me?.ready ? me.pose : "none", hand, near: me?.ready && hand ? { ...palmOf(hand), r: lastSize * 2.6 + 0.12 } : null, cursor, hold: clamp(hold), dragging: !!pinch?.grabbed, actions });

    const hand = choose(hands.filter((h) => h.points.length === 21 && h.world.length === 21), t, aspect);
    if (!hand) {
      if (me && !me.ready) me = null; // seen for a moment only
      if (!me) { cursor = null; pressed = null; }
      actions.push(...letGo());
      return say(paused ? "paused" : me ? "ready" : "searching", null);
    }
    me ??= fresh(t);
    const raw = palmOf(hand);
    me.at = raw; me.seen = lastSeen = t; lastSize = sizeOf(hand, aspect);
    if (!me.ready) {
      if (t - me.since < K.appear) return say(paused ? "paused" : "searching", hand);
      me.ready = true;
    }

    const [px, py, cx, cy] = me.smooth;
    const palm = { x: px(raw.x, at), y: py(raw.y, at) }; // speed and smoothing need the real time between pictures
    const tip = { x: cx(hand.points[8].x, at), y: cy(hand.points[8].y, at) };
    const was = me.palm, dt = Math.max(0.001, (at - me.palmT) / 1000);
    me.palm = palm; me.palmT = at;
    const speed = was ? Math.hypot((palm.x - was.x) * aspect, palm.y - was.y) / dt : 0;
    const leaving = raw.x < K.edge || raw.x > 1 - K.edge || raw.y < K.edge || raw.y > 1 - K.edge;

    // A new pose counts only after it has lasted a moment. Until then nothing moves, so closing the hand does not drag the map.
    const now = readPose(hand, me.pose);
    if (now !== me.next) { me.next = now; me.nextAt = t; }
    const changing = me.next !== me.pose;
    if (changing && t - me.nextAt >= K.settle) {
      actions.push(...letGo());
      me.pose = me.next; me.poseAt = t;
      if (me.pose !== "point" && me.pose !== "pinch") cursor = null;
    } else if (changing) {
      pan.from = null; dwell = null; still = null;
      return say(paused ? "paused" : "ready", hand);
    }
    if (leaving || speed > K.tooFast) { actions.push(...letGo()); return say(paused ? "paused" : "ready", hand); }

    const isStill = (radius: number) => {
      if (!still || Math.hypot((palm.x - still.at.x) * aspect, palm.y - still.at.y) > radius) still = { at: palm, t };
      return t - still.t;
    };

    if (paused) {
      cursor = null;
      if (me.pose !== "open") { still = null; return say("paused", hand); }
      const held = isStill(0.05) / K.resume;
      if (held < 1) return say("paused", hand, held);
      paused = false; letGo();
      return say("ready", hand);
    }

    if (me.pose === "fist") {
      const held = isStill(0.08) / K.pause;
      if (held >= 1) { paused = true; letGo(); return say("paused", hand); }
      return say("ready", hand, held > 0.25 ? held : 0); // a short fist only lets go of the map
    }

    if (me.pose === "open") {
      if (t - pressedT < K.afterPress) return say("ready", hand);
      pan.from ??= palm;
      const dx = (palm.x - pan.from.x) * aspect, dy = palm.y - pan.from.y, far = Math.hypot(dx, dy);
      if (!pan.moving) {
        if (far < K.panDead) return say("ready", hand);
        pan.moving = true; pan.movedAt = t; pan.from = palm; // start from here, without a jump
        return say("ready", hand);
      }
      if (far > 0.0015) { actions.push({ type: "pan", dx: dx * K.panGain, dy: dy * K.panGain }); pan.from = palm; }
      if (speed > 0.05) pan.movedAt = t;
      else if (t - pan.movedAt > K.panRest) pan.moving = false; // resting again: back behind the dead zone
      return say("ready", hand);
    }

    if (me.pose === "two") {
      year ??= palm;
      const moved = (palm.x - year.x) * aspect;
      if (Math.abs(moved) >= K.yearStep) { actions.push({ type: "year", by: moved > 0 ? 1 : -1 }); year = palm; }
      return say("ready", hand);
    }

    if (me.pose === "pinch") {
      if (!pinch) {
        // The index finger moves when it meets the thumb, so the pinch takes hold where the finger pointed just before.
        const mid = { x: (hand.points[4].x + hand.points[8].x) / 2, y: (hand.points[4].y + hand.points[8].y) / 2 };
        const at = cursor && t - pointedAt < 900 ? cursor : toScreen(mid);
        pinch = { from: palm, cursor: at, grabbed: screen.grab(at), axis: null };
        cursor = at;
        return say("ready", hand);
      }
      const dx = (palm.x - pinch.from.x) * aspect, dy = palm.y - pinch.from.y;
      if (pinch.grabbed) {
        cursor = {
          x: clamp(pinch.cursor.x + (palm.x - pinch.from.x) / (K.zone.right - K.zone.left)),
          y: clamp(pinch.cursor.y + dy / (K.zone.bottom - K.zone.top)),
        };
        actions.push({ type: "drag", at: cursor });
        return say("ready", hand);
      }
      // One thing at a time: up and down zooms, left and right turns. Coming back to the middle frees the choice again.
      if (Math.hypot(dx, dy) < K.pinchDead) pinch.axis = null;
      else pinch.axis ??= Math.abs(dy) > Math.abs(dx) ? "zoom" : "turn";
      const rate = (v: number) => Math.sign(v) * clamp((Math.abs(v) - K.pinchDead) / (K.pinchFull - K.pinchDead)) ** 1.4;
      actions.push({ type: "move", zoom: pinch.axis === "zoom" ? rate(-dy) : 0, turn: pinch.axis === "turn" ? rate(dx) : 0 });
      return say("ready", hand);
    }

    if (me.pose === "point") {
      if (t - pointedAt > 1000) pressed = null; // came back after a while, so it is a new press
      cursor = toScreen(tip); pointedAt = t;
      const key = screen.target(cursor);
      if (key !== pressed) pressed = null; // after a press the finger must leave before it can press the same thing again
      if (!key || key === pressed) { dwell = null; return say("ready", hand); }
      const moved = dwell ? Math.hypot((cursor.x - dwell.at.x) * aspect, cursor.y - dwell.at.y) : 0;
      if (!dwell || dwell.key !== key || moved > K.pressRadius) dwell = { key, at: cursor, t };
      const held = (t - dwell.t) / K.press;
      if (held >= 1) {
        actions.push({ type: "press", at: cursor });
        pressed = key; pressedT = t; dwell = null;
        return say("ready", hand, 1);
      }
      return say("ready", hand, held);
    }
    return say("ready", hand);
  }

  return {
    step,
    /** The mouse, touch or keyboard took over: drop everything the hand was doing. */
    release(): Action[] { const a = letGo(); cursor = null; return a; },
  };
}
