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
  palm: Spot | null; // where the hand is on the screen, in every pose
  near: { x: number; y: number; r: number } | null; // where to look for it in the next picture; null = look everywhere
  cursor: Spot | null; // shown while pointing or pinching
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
  settle: 130, settleOut: 220, // ms a new pose must last; longer to leave a pinch, which flickers most
  press: 850, pressRadius: 0.03, // hold still on one thing; share of the screen
  pause: 900, resume: 900, // hold a fist, hold an open hand still
  // Below, distances are in palms (wrist to middle knuckle, about 9 cm), so the same arm movement does the same thing
  // whether the presenter stands 0.5 or 2 m from the camera.
  box: { w: 5, h: 3.2 }, // the hand moves in this box; it covers the whole screen and follows the hand at its edges
  panDead: 0.15, panGain: 1.3, panRest: 350,
  pinchDead: 0.35, pinchFull: 1.6, // no effect, full speed
  yearStep: 1.1,
  tooFast: 16, // palms per second (about 1.4 m/s): an arm that drops, not a gesture
  edge: 0.03, // a palm this close to the edge of the picture is leaving it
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
  // In a fist the thumb also lies near the index tip, but there every finger is folded tight. A fist always wins: it is the stop.
  if (s.every((v) => v < 0.5)) return "fist";
  if (gap < (was === "pinch" ? 0.6 : 0.34) && s[0] > (was === "pinch" ? 0.35 : 0.42)) return "pinch";
  const up = (i: number, pose: Pose) => s[i] > (was === pose ? 0.8 : 0.88);
  const down = (i: number, pose: Pose) => s[i] < (was === pose ? 0.84 : 0.78);
  if (up(0, "open") && up(1, "open") && up(2, "open") && s[3] > 0.7) return "open";
  if (up(0, "two") && up(1, "two") && down(2, "two") && down(3, "two")) return "two";
  if (up(0, "point") && down(1, "point") && down(2, "point") && down(3, "point")) return "point";
  if ([0, 1, 2, 3].every((i) => down(i, "fist"))) return "fist";
  return "none";
}

/** One Euro filter (Casiez et al., 2012): very smooth while the hand is slow, quick while it moves.
 *  `unit` turns the speed into palms per second, so a far hand is smoothed like a near one. */
function smoother(minCutoff = 0.9, beta = 0.9) {
  let x: number | null = null, dx = 0, last = 0;
  const alpha = (cutoff: number, dt: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
  return (v: number, t: number, unit: number) => {
    if (x === null) { x = v; last = t; return v; }
    const dt = Math.max(0.001, (t - last) / 1000);
    last = t;
    dx += alpha(1, dt) * ((v - x) / dt - dx);
    x += alpha(minCutoff + (beta * Math.abs(dx)) / unit, dt) * (v - x);
    return x;
  };
}

// The middle of the palm. The model is most exact at the palm and least at the fingertips (its model card), so all movement
// comes from here: the cursor does not shake with the finger, and it stays put when the hand changes pose.
const palmOf = (h: Hand): Spot => {
  const p = [0, 5, 9, 13, 17].map((i) => h.points[i]);
  return { x: p.reduce((a, q) => a + q.x, 0) / 5, y: p.reduce((a, q) => a + q.y, 0) / 5 };
};
/** How big the hand looks, as a share of the picture height. The larger of two lengths, so a hand that points at the camera keeps its size. */
const sizeOf = (h: Hand, aspect: number) => {
  const d = (a: number, b: number) => Math.hypot((h.points[a].x - h.points[b].x) * aspect, h.points[a].y - h.points[b].y);
  return Math.max(d(0, 9), d(5, 17) * 1.3);
};

export function createControl() {
  const fresh = (t: number) => ({
    since: t, seen: t, ready: false, at: null as Spot | null, // followed hand, unsmoothed
    smooth: [smoother(), smoother()],
    pose: "none" as Pose, next: "none" as Pose, nextAt: t,
    palm: null as Spot | null, palmT: 0,
    unit: 0, // palm length in the picture, smoothed: x / unit * aspect and y / unit are palms
    box: null as { x: number; y: number } | null, // the middle of the box, in the picture
  });
  let me: ReturnType<typeof fresh> | null = null;
  // Our own clock. When the page freezes for a second, that second was not spent holding still, so it does not count.
  let clock = 0, lastStep: number | null = null;
  let lastSize = 0, lastSeen = -Infinity, aspect = 16 / 9;
  let paused = false;
  let cursor: Spot | null = null, pointedAt = -Infinity;
  let dwell: { key: string; at: Spot; t: number } | null = null, pressed: string | null = null, pressedT = -Infinity, away = 0;
  let pan = { from: null as Spot | null, moving: false, movedAt: 0 };
  let pinch: { from: Spot; cursor: Spot; grabbed: boolean; axis: "zoom" | "turn" | null } | null = null;
  let year: Spot | null = null;
  let still: { at: Spot; t: number } | null = null;

  /** From the picture to palms. */
  const palms = (a: Spot, b: Spot) => ({ x: ((b.x - a.x) * aspect) / me!.unit, y: (b.y - a.y) / me!.unit });
  const far = (a: Spot, b: Spot) => { const d = palms(a, b); return Math.hypot(d.x, d.y); };
  /** From the picture to the screen. The box moves along when the hand pushes against its edge, so every corner can be reached. */
  function toScreen(p: Spot): Spot {
    const w = (K.box.w * me!.unit) / aspect, h = K.box.h * me!.unit;
    const b = (me!.box ??= { ...p });
    b.x = clamp(b.x, p.x - w / 2, p.x + w / 2); b.y = clamp(b.y, p.y - h / 2, p.y + h / 2);
    return { x: clamp((p.x - b.x) / w + 0.5), y: clamp((p.y - b.y) / h + 0.5) };
  }

  /** Forget the running gesture. Returns the drop, when something was held. */
  function letGo(): Action[] {
    const held = pinch?.grabbed;
    pan = { from: null, moving: false, movedAt: 0 }; pinch = null; year = null; still = null; dwell = null;
    return held ? [{ type: "drop" }] : [];
  }

  function choose(hands: Hand[], t: number): Hand | null {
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

  /** One camera picture, taken at `at` ms. `ratio` is its width divided by its height. */
  function step(at: number, hands: Hand[], screen: Screen, ratio = 16 / 9): State {
    clock += lastStep === null ? 0 : Math.min(120, Math.max(1, at - lastStep));
    lastStep = at; aspect = ratio;
    const t = clock;
    const actions: Action[] = [];
    let spot: Spot | null = null;
    const say = (status: Status, hand: Hand | null, hold = 0): State => ({
      status, pose: me?.ready ? me.pose : "none", hand, palm: spot, cursor, hold: clamp(hold), dragging: !!pinch?.grabbed, actions,
      near: me?.ready && hand ? { ...palmOf(hand), r: lastSize * 2.6 + 0.12 } : null,
    });

    const hand = choose(hands.filter((h) => h.points.length === 21 && h.world.length === 21), t);
    if (!hand) {
      if (me && !me.ready) me = null; // seen for a moment only
      if (!me) { cursor = null; pressed = null; }
      away++;
      actions.push(...letGo());
      return say(paused ? "paused" : me ? "ready" : "searching", null);
    }
    me ??= fresh(t);
    const raw = palmOf(hand);
    me.at = raw; me.seen = lastSeen = t; lastSize = sizeOf(hand, aspect);
    me.unit = me.unit ? me.unit + (lastSize - me.unit) * 0.08 : lastSize;
    if (!me.ready) {
      if (t - me.since < K.appear) return say(paused ? "paused" : "searching", hand);
      me.ready = true;
    }

    const [px, py] = me.smooth;
    const palm = { x: px(raw.x, at, me.unit / aspect), y: py(raw.y, at, me.unit) }; // smoothing and speed need the real time between pictures
    const was = me.palm, dt = Math.max(0.001, (at - me.palmT) / 1000);
    me.palm = palm; me.palmT = at;
    const speed = was ? far(was, palm) / dt : 0;
    const leaving = raw.x < K.edge || raw.x > 1 - K.edge || raw.y < K.edge || raw.y > 1 - K.edge;
    spot = toScreen(palm);

    // A new pose counts only after it has lasted a moment. Until then nothing moves, so closing the hand does not drag the map.
    const now = readPose(hand, me.pose);
    if (now !== me.next) { me.next = now; me.nextAt = t; }
    const changing = me.next !== me.pose;
    if (changing && t - me.nextAt >= (me.pose === "pinch" ? K.settleOut : K.settle)) {
      actions.push(...letGo());
      me.pose = me.next;
      if (me.pose !== "point" && me.pose !== "pinch") cursor = null;
    } else if (changing) {
      pan.from = null; dwell = null; still = null;
      return say(paused ? "paused" : "ready", hand);
    }
    if (me.pose !== "point") away++;
    if (leaving || speed > K.tooFast) { actions.push(...letGo()); return say(paused ? "paused" : "ready", hand); }

    const isStill = (radius: number) => {
      if (!still || far(still.at, palm) > radius) still = { at: palm, t };
      return t - still.t;
    };

    if (paused) {
      cursor = null;
      if (me.pose !== "open") { still = null; return say("paused", hand); }
      const held = isStill(0.45) / K.resume;
      if (held < 1) return say("paused", hand, held);
      paused = false; letGo();
      return say("ready", hand);
    }

    if (me.pose === "fist") {
      const held = isStill(0.7) / K.pause;
      if (held >= 1) { paused = true; letGo(); return say("paused", hand); }
      return say("ready", hand, held > 0.25 ? held : 0); // a short fist only lets go of the map
    }

    if (me.pose === "open") {
      if (t - pressedT < K.afterPress) return say("ready", hand);
      pan.from ??= palm;
      const d = palms(pan.from, palm), moved = Math.hypot(d.x, d.y);
      if (!pan.moving) {
        if (moved < K.panDead) return say("ready", hand);
        pan.moving = true; pan.movedAt = t; pan.from = palm; // start from here, without a jump
        return say("ready", hand);
      }
      // Across the whole box is one screen width.
      if (moved > 0.01) { actions.push({ type: "pan", dx: (d.x / K.box.w) * K.panGain * aspect, dy: (d.y / K.box.h) * K.panGain }); pan.from = palm; }
      if (speed > 0.4) pan.movedAt = t;
      else if (t - pan.movedAt > K.panRest) pan.moving = false; // resting again: back behind the dead zone
      return say("ready", hand);
    }

    if (me.pose === "two") {
      year ??= palm;
      const moved = palms(year, palm).x;
      if (Math.abs(moved) >= K.yearStep) { actions.push({ type: "year", by: moved > 0 ? 1 : -1 }); year = palm; }
      return say("ready", hand);
    }

    if (me.pose === "pinch") {
      if (!pinch) {
        // Pinching moves the hand a little, so the pinch takes hold where the hand pointed just before.
        const at = cursor && t - pointedAt < 900 ? cursor : spot;
        pinch = { from: palm, cursor: at, grabbed: screen.grab(at), axis: null };
        cursor = at;
        return say("ready", hand);
      }
      const d = palms(pinch.from, palm);
      if (pinch.grabbed) {
        cursor = { x: clamp(pinch.cursor.x + d.x / K.box.w), y: clamp(pinch.cursor.y + d.y / K.box.h) };
        actions.push({ type: "drag", at: cursor });
        return say("ready", hand);
      }
      cursor = spot;
      // One thing at a time: up and down zooms, left and right turns. Back near the start, the choice is free again.
      if (Math.hypot(d.x, d.y) < K.pinchDead) pinch.axis = null;
      else if (!pinch.axis || Math.abs(pinch.axis === "zoom" ? d.x : d.y) > 2.2 * Math.abs(pinch.axis === "zoom" ? d.y : d.x)) pinch.axis = Math.abs(d.y) > Math.abs(d.x) ? "zoom" : "turn";
      const rate = (v: number) => Math.sign(v) * clamp((Math.abs(v) - K.pinchDead) / (K.pinchFull - K.pinchDead)) ** 1.5;
      actions.push({ type: "move", zoom: pinch.axis === "zoom" ? rate(-d.y) : 0, turn: pinch.axis === "turn" ? rate(d.x) : 0 });
      return say("ready", hand);
    }

    if (me.pose === "point") {
      if (away > 8) pressed = null; // the hand did something else in between, so it is a new press
      away = 0;
      cursor = spot; pointedAt = t;
      const key = screen.target(cursor);
      if (key !== pressed) pressed = null; // after a press the hand must leave before it can press the same thing again
      if (!key || key === pressed) { dwell = null; return say("ready", hand); }
      const moved = dwell ? Math.hypot(cursor.x - dwell.at.x, cursor.y - dwell.at.y) : 0;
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
