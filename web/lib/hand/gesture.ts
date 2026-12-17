/** Hand control, the thinking part: hand positions go in, map actions come out.
 *  No camera, browser or map code here, so made-up hands can test it (tests/hand.test.mjs).
 *
 *  Coordinates: x and y run from 0 to 1 across the camera picture, already mirrored, so the presenter's right is the screen's right. */
export type Point = { x: number; y: number; z: number };
export type Hand = {
  points: Point[]; // the 21 MediaPipe landmarks in the picture
  world: Point[]; // the same landmarks in metres, so a tilted finger still has its real length
};
export type Pose = "open" | "point" | "pinch" | "two" | "three" | "fist" | "like" | "none";
export type Spot = { x: number; y: number }; // on the screen, 0 to 1
export type Action =
  | { type: "pan"; dx: number; dy: number } // share of the screen height
  | { type: "grab"; zoom: number; turn: number } // the map is held: zoom in e-folds, turn in degrees. Sent in every picture, also when nothing moves
  | { type: "split"; dx: number } // the comparison line, share of the screen width
  | { type: "press"; at: Spot }
  | { type: "drag"; at: Spot } // moves what the pinch took hold of
  | { type: "drop" }
  | { type: "year"; by: 1 | -1 };
type Room = { x: number; y: number; z: number };
export type Status = "searching" | "ready" | "paused";
export type State = {
  status: Status;
  pose: Pose; // the recognised gesture, after the hold time
  hand: Hand | null; // the one hand that is followed
  second: Hand | null; // the other hand, while both hold the map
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
  settle: 130, settleOut: 220, // ms a new pose must last; longer to leave a grip, which flickers most
  press: 850, pressRadius: 0.03, // hold still on one thing; share of the screen
  like: 450, // hold a thumbs-up to stop, and again to go on
  // Below, distances are in palms (wrist to middle knuckle, about 9 cm), so the same arm movement does the same thing
  // whether the presenter stands 0.5 or 2 m from the camera.
  box: { w: 5, h: 3.2 }, // the hand moves in this box; it covers the whole screen and follows the hand at its edges
  // An open hand: sideways and up or down moves the map, closer and farther zooms. Zoom in e-folds per palm (0.75 = twice as close).
  panDead: 0.15, depthDead: 0.35, panGain: 1.3, depthGain: 0.75, panRest: 350,
  lens: 1.35, farthest: 1.4, // a laptop camera sees about 40 degrees up and down; beyond 1.4 m the distance is too shaky to use in full
  grabDead: 0.18, grabTurn: 32, // a fist turns the map, in degrees per palm
  // Both fists: like a wheel in the air. Pulled apart to twice the distance = a bit more than twice as close. The map turns as far as the hands.
  duoDead: 0.2, duoZoom: 1.3, duoLook: 5, duoLost: 350, // look for the second hand in every 5th picture; ms it may be missing
  splitDead: 0.12, splitReach: 3, // palms for the whole width of the screen
  yearStep: 0.5,
  tooFast: 16, // palms per second (about 1.4 m/s): an arm that drops, not a gesture
  edge: 0.03, // a palm this close to the edge of the picture is leaving it
  afterPress: 500,
} as const;
const K = TUNING;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const PALM = 0.092; // metres, wrist to middle knuckle
/** Distance to the camera in metres. It compares the palm in the picture with the same palm in metres, so a tilted hand does not look farther away. */
function distance(h: Hand, aspect: number) {
  const at = [0, 1, 5, 9, 13, 17];
  const spread = (list: Point[], k: number) => {
    const cx = at.reduce((a, i) => a + list[i].x, 0) / at.length, cy = at.reduce((a, i) => a + list[i].y, 0) / at.length;
    return Math.sqrt(at.reduce((a, i) => a + ((list[i].x - cx) * k) ** 2 + (list[i].y - cy) ** 2, 0));
  };
  return (K.lens * spread(h.world, 1)) / Math.max(1e-4, spread(h.points, aspect));
}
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
  // A thumbs-up is a fist with the thumb away from the fingers and above everything else.
  const top = Math.min(...[0, 5, 6, 7, 8, 9, 10, 13, 14, 17, 18].map((i) => w[i].y)), like = was === "like";
  const folded: Pose = dist(w[4], w[6]) / palm > (like ? 0.45 : 0.55) && (top - w[4].y) / palm > (like ? 0.08 : 0.18) ? "like" : "fist";
  // In a fist the thumb also lies near the index tip, but there every finger is folded tight.
  if (s.every((v) => v < 0.5)) return folded;
  if (gap < (was === "pinch" ? 0.6 : 0.34) && s[0] > (was === "pinch" ? 0.35 : 0.42)) return "pinch";
  const up = (i: number, pose: Pose) => s[i] > (was === pose ? 0.8 : 0.88);
  const down = (i: number, pose: Pose) => s[i] < (was === pose ? 0.84 : 0.78);
  // Three fingers: most people cannot fold the little finger all the way, so half-bent is enough, or the thumb that holds it down.
  const three = was === "three", held = Math.min(dist(w[4], w[18]), dist(w[4], w[19]), dist(w[4], w[20])) / palm < (three ? 0.5 : 0.4);
  const bent = s[3] < (three ? 0.9 : 0.84) || (s[3] < s[2] - (three ? 0.04 : 0.08) && s[3] < 0.92) || held;
  if (up(0, "three") && up(1, "three") && s[2] > (three ? 0.78 : 0.84) && bent) return "three";
  if (up(0, "open") && up(1, "open") && up(2, "open") && !bent) return "open";
  if (up(0, "two") && up(1, "two") && down(2, "two") && down(3, "two")) return "two";
  if (up(0, "point") && down(1, "point") && down(2, "point") && down(3, "point")) return "point";
  if ([0, 1, 2, 3].every((i) => down(i, folded))) return folded;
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
    depth: smoother(0.8, 0.5), room: { x: 0, y: 0, z: 0 },
    unit: 0, // palm length in the picture, smoothed: x / unit * aspect and y / unit are palms
    box: null as { x: number; y: number } | null, // the middle of the box, in the picture
  });
  let me: ReturnType<typeof fresh> | null = null;
  // Our own clock. When the page freezes for a second, that second was not spent holding still, so it does not count.
  let clock = 0, lastStep: number | null = null;
  let lastSize = 0, lastSeen = -Infinity, aspect = 16 / 9;
  let paused = false, likeAt: number | null = null, liked = false;
  let cursor: Spot | null = null, pointedAt = -Infinity;
  let dwell: { key: string; at: Spot; t: number } | null = null, pressed: string | null = null, pressedT = -Infinity, away = 0;
  // The open hand. `lean` remembers which way it went in the last moment, to tell moving from zooming.
  const idle = () => ({ last: null as Room | null, lean: { x: 0, y: 0, z: 0 }, does: null as "pan" | "zoom" | null, movedAt: 0 });
  let pan = idle();
  let pinch: { from: Spot; cursor: Spot; grabbed: boolean } | null = null; // a pinch on a slider or a list
  // The map in a fist.
  let grab: { last: number; lean: number; turning: boolean } | null = null;
  let duo: { at: Spot; seen: number; since: number; smooth: ReturnType<typeof smoother>[]; gap: number; angle: number; from: { gap: number; angle: number }; started: boolean } | null = null;
  let looks = 0; // pictures since the grip began
  let year: { from: Spot; far: Spot; by: 1 | -1 | 0 } | null = null; // far: the furthest point in this direction
  let line: { last: Spot; started: boolean } | null = null;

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
    pan = idle(); pinch = null; grab = null; duo = null; looks = 0; year = null; line = null; dwell = null;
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

  /** The other hand of the presenter: also closed, about as big, and within the reach of two arms. */
  function other(hands: Hand[], main: Hand, palm: Spot, t: number, at: number): { hand: Hand; palm: Spot } | null {
    let best: Hand | null = null, near = Infinity;
    for (const h of hands) {
      if (h === main) continue;
      const p = palmOf(h), size = sizeOf(h, aspect), pose = readPose(h, duo ? "fist" : "none");
      const d = duo ? far(duo.at, p) : far(palm, p);
      if ((pose !== "fist" && pose !== "pinch") || size < me!.unit * 0.6 || size > me!.unit * 1.7 || d > (duo ? 3 : 11) || far(palm, p) < 0.7) continue;
      if (d < near) { near = d; best = h; }
    }
    if (!best) { if (duo && t - duo.seen > K.duoLost) { duo = null; grab = null; } return null; }
    const raw = palmOf(best);
    duo ??= { at: raw, seen: t, since: t, smooth: [smoother(), smoother()], gap: 0, angle: 0, from: { gap: 0, angle: 0 }, started: false };
    duo.at = raw; duo.seen = t;
    const [sx, sy] = duo.smooth;
    return { hand: best, palm: { x: sx(raw.x, at, me!.unit / aspect), y: sy(raw.y, at, me!.unit) } };
  }

  /** One camera picture, taken at `at` ms. `ratio` is its width divided by its height. */
  function step(at: number, hands: Hand[], screen: Screen, ratio = 16 / 9): State {
    clock += lastStep === null ? 0 : Math.min(120, Math.max(1, at - lastStep));
    lastStep = at; aspect = ratio;
    const t = clock;
    const actions: Action[] = [];
    let spot: Spot | null = null, second: Hand | null = null, wide = false;
    const say = (status: Status, hand: Hand | null, hold = 0): State => ({
      status, pose: me?.ready ? me.pose : "none", hand, second, palm: spot, cursor, hold: clamp(hold), dragging: !!pinch?.grabbed, actions,
      near: me?.ready && hand && !wide ? { ...palmOf(hand), r: lastSize * 2.6 + 0.12 } : null,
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
    // Where the hand is in the room, in palms. A hand that comes closer also slides outwards in the picture; in the room it does not.
    const metres = distance(hand, aspect), reach = Math.min(metres, K.farthest) / PALM;
    const near = me.depth(Math.log(metres), at, 1 / reach), perPicture = Math.exp(near) / K.lens / PALM;
    const room = { x: (palm.x - 0.5) * aspect * perPicture, y: (palm.y - 0.5) * perPicture, z: near };
    const speed = was ? far(was, palm) / dt : 0;
    const leaving = raw.x < K.edge || raw.x > 1 - K.edge || raw.y < K.edge || raw.y > 1 - K.edge;
    spot = toScreen(palm);

    // A new pose counts only after it has lasted a moment. Until then nothing moves, so closing the hand does not drag the map.
    const now = readPose(hand, me.pose);
    if (now !== me.next) { me.next = now; me.nextAt = t; }
    const changing = me.next !== me.pose;
    if (changing && t - me.nextAt >= (me.pose === "pinch" || me.pose === "fist" ? K.settleOut : K.settle)) {
      actions.push(...letGo());
      me.pose = me.next;
      if (me.pose !== "point" && me.pose !== "pinch") cursor = null;
    } else if (changing) {
      pan.last = null; dwell = null; wide = !!duo;
      return say(paused ? "paused" : "ready", hand);
    }
    if (me.pose !== "point") away++;
    if (leaving || speed > K.tooFast) { actions.push(...letGo()); return say(paused ? "paused" : "ready", hand); }

    // Thumbs-up: everything stops. Once more, and it goes on. In between the presenter can talk with both hands.
    if (me.pose === "like") {
      cursor = null;
      likeAt ??= t;
      const held = (t - likeAt) / K.like;
      if (liked) return say(paused ? "paused" : "ready", hand);
      if (held < 1) return say(paused ? "paused" : "ready", hand, held);
      liked = true; paused = !paused;
      return say(paused ? "paused" : "ready", hand);
    }
    likeAt = null; liked = false;
    if (paused) { cursor = null; return say("paused", hand); }

    if (me.pose === "fist" || (me.pose === "pinch" && !pinch)) {
      if (me.pose === "pinch" && !grab) { // a pinch first tries to take hold of a slider or a list. It takes hold where the hand pointed just before.
        const on = cursor && t - pointedAt < 900 ? cursor : spot;
        if (screen.grab(on)) { pinch = { from: palm, cursor: on, grabbed: true }; cursor = on; return say("ready", hand); }
      }
      cursor = null;
      const two = other(hands, hand, palm, t, at);
      // One hand is followed closely. To find the second one, now and then the whole picture is searched.
      wide = !!duo || looks++ % K.duoLook === 0;
      if (duo) {
        grab = null;
        if (!two) { actions.push({ type: "grab", zoom: 0, turn: 0 }); return say("ready", hand); }
        second = two.hand;
        const d = palms(palm, two.palm), gap = Math.max(0.5, Math.hypot(d.x, d.y));
        let angle = (Math.atan2(d.y, d.x) * 180) / Math.PI;
        while (duo.gap && angle - duo.angle > 180) angle -= 360;
        while (duo.gap && angle - duo.angle < -180) angle += 360;
        if (!duo.gap || t - duo.since < K.settle) { duo.gap = gap; duo.angle = angle; duo.from = { gap, angle }; }
        // It starts only after a real movement, and from there, without a jump.
        else if (!duo.started && (Math.abs(gap - duo.from.gap) > K.duoDead || Math.abs(angle - duo.from.angle) > 6)) { duo.started = true; duo.gap = gap; duo.angle = angle; }
        const on = duo.started;
        actions.push({ type: "grab", zoom: on ? Math.log(gap / duo.gap) * K.duoZoom : 0, turn: on ? duo.angle - angle : 0 }); // the map turns with the hands
        duo.gap = gap; duo.angle = angle;
        return say("ready", hand);
      }
      if (!grab) { grab = { last: room.x, lean: 0, turning: false }; actions.push({ type: "grab", zoom: 0, turn: 0 }); return say("ready", hand); }
      const dx = room.x - grab.last;
      grab.last = room.x;
      grab.lean = grab.lean * Math.exp(-dt / 0.35) + dx;
      if (Math.abs(grab.lean) > K.grabDead) grab.turning = true;
      actions.push({ type: "grab", zoom: 0, turn: grab.turning ? dx * K.grabTurn : 0 });
      return say("ready", hand);
    }

    if (me.pose === "open") {
      if (t - pressedT < K.afterPress) return say("ready", hand);
      if (!pan.last) { pan.last = room; return say("ready", hand); }
      const d = { x: room.x - pan.last.x, y: room.y - pan.last.y, z: (room.z - pan.last.z) * reach }, fade = Math.exp(-dt / 0.35);
      pan.last = room;
      pan.lean = { x: pan.lean.x * fade + d.x, y: pan.lean.y * fade + d.y, z: pan.lean.z * fade + d.z };
      // One thing at a time, whichever is clearly larger: an arm that swings sideways also comes a little closer, and that must not zoom.
      const across = Math.hypot(pan.lean.x, pan.lean.y), deep = Math.abs(pan.lean.z);
      if (Math.max(across, deep / 2) > 0.1) pan.movedAt = t;
      else if (t - pan.movedAt > K.panRest) pan.does = null; // resting again: back behind the dead zone
      const was = pan.does;
      if (deep > K.depthDead && deep > across * (was === "pan" ? 1.6 : 1)) pan.does = "zoom";
      else if (across > K.panDead && across > deep * (was === "zoom" ? 1.6 : 1)) pan.does = "pan";
      if (pan.does !== was) return say("ready", hand); // start from here, without a jump
      // Across the whole box is one screen width.
      if (pan.does === "pan" && Math.hypot(d.x, d.y) > 0.003) actions.push({ type: "pan", dx: (d.x / K.box.w) * K.panGain * aspect, dy: (d.y / K.box.h) * K.panGain });
      if (pan.does === "zoom") actions.push({ type: "grab", zoom: -d.z * K.depthGain, turn: 0 });
      return say("ready", hand);
    }

    if (me.pose === "two") { // the comparison line, from anywhere: no need to catch it
      line ??= { last: palm, started: false };
      const dx = palms(line.last, palm).x;
      if (!line.started && Math.abs(dx) < K.splitDead) return say("ready", hand);
      if (line.started) actions.push({ type: "split", dx: dx / K.splitReach });
      line = { last: palm, started: true };
      return say("ready", hand);
    }

    if (me.pose === "three") {
      year ??= { from: palm, far: palm, by: 0 };
      if (palms(year.far, palm).x * year.by > 0) year.far = palm;
      const on = palms(year.from, palm).x, back = palms(year.far, palm).x;
      if (Math.abs(on) >= K.yearStep && (!year.by || Math.sign(on) === year.by)) {
        const by = on > 0 ? 1 : -1;
        actions.push({ type: "year", by });
        year = { from: { x: year.from.x + (by * K.yearStep * me.unit) / aspect, y: palm.y }, far: palm, by }; // what is left counts for the next year
      } else if (year.by && Math.abs(back) >= K.yearStep) { // turned around: counted from the turning point
        actions.push({ type: "year", by: year.by === 1 ? -1 : 1 });
        year = { from: palm, far: palm, by: year.by === 1 ? -1 : 1 };
      }
      return say("ready", hand);
    }

    if (me.pose === "pinch" && pinch) {
      const d = palms(pinch.from, palm);
      cursor = { x: clamp(pinch.cursor.x + d.x / K.box.w), y: clamp(pinch.cursor.y + d.y / K.box.h) };
      actions.push({ type: "drag", at: cursor });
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
