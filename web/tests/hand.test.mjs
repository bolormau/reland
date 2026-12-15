import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { createControl, readPose, TUNING } from "../lib/hand/gesture.ts";
import { ASPECT, hand, seeded } from "./hands.mjs";

const FPS = 30;
const nothing = { target: () => null, grab: () => false };
/** Plays hands to the control like a camera would. `frames(i, ms)` gives the hands of picture i. */
function player(screen = nothing, fps = FPS) {
  const control = createControl();
  let t = 1000;
  return {
    control,
    freeze(ms) { t += ms; },
    play(ms, frames, on = screen) {
      const states = [];
      for (let i = 0, n = Math.round((ms / 1000) * fps); i < n; i++) {
        const h = typeof frames === "function" ? frames(i / Math.max(1, n - 1), i) : frames;
        states.push(control.step(t, Array.isArray(h) ? h : h ? [h] : [], on, ASPECT));
        t += 1000 / fps;
      }
      const actions = states.flatMap((s) => s.actions);
      return { states, actions, last: states.at(-1), of: (type) => actions.filter((a) => a.type === type) };
    },
  };
}
const sum = (list, key) => list.reduce((a, b) => a + b[key], 0);

test("every pose is recognised, also when the hand leans or is far away", () => {
  for (const pose of ["open", "point", "two", "fist", "pinch"])
    for (const tilt of [-0.6, 0, 0.6])
      for (const size of [0.08, 0.2, 0.4]) assert.equal(readPose(hand(pose, 0.5, 0.5, { tilt, size })), pose, `${pose}, tilt ${tilt}, size ${size}`);
});
// Landmarks of real photos, from the MediaPipe test data (Apache 2.0): mediapipe/tasks/testdata/vision/*_landmarks.pbtxt.
test("real recorded hands are read correctly", () => {
  const recorded = JSON.parse(readFileSync(new URL("recorded-hands.json", import.meta.url), "utf8"));
  const list = (l) => l.map(([x, y, z]) => ({ x, y, z }));
  const expected = { fist: "fist", thumb_up: "fist", pointing_up: "point", pointing_up_rotated: "point", victory: "two" };
  assert.deepEqual(Object.keys(recorded).sort(), Object.keys(expected).sort());
  for (const [name, { points, world }] of Object.entries(recorded)) assert.equal(readPose({ points: list(points), world: list(world) }), expected[name], name);
});
test("a half-closed hand is no gesture", () => assert.equal(readPose(hand("open", 0.5, 0.5, { curl: [0.5, 0.5, 0.5, 0.5] })), "none"));

test("an open hand drags the map the way it moves", () => {
  const p = player();
  p.play(600, hand("open", 0.4, 0.5));
  const pans = p.play(600, (k) => hand("open", 0.4 + 0.2 * k, 0.5)).of("pan");
  assert.ok(sum(pans, "dx") > 0.4, `moved ${sum(pans, "dx")}`);
  assert.ok(Math.abs(sum(pans, "dy")) < 0.02);
});
test("a shaking hand does not move the map", () => {
  const p = player(), random = seeded();
  const r = p.play(6000, () => hand("open", 0.5, 0.5, { noise: 0.004, random }));
  assert.equal(r.last.pose, "open");
  assert.equal(r.of("pan").length, 0);
});
test("closing the hand stops the drag, and opening it elsewhere does not make the map jump", () => {
  const p = player();
  p.play(600, hand("open", 0.4, 0.5));
  p.play(400, (k) => hand("open", 0.4 + 0.15 * k, 0.5));
  const back = p.play(600, (k) => hand("fist", 0.55 - 0.25 * k, 0.5));
  assert.ok(Math.abs(sum(back.of("pan"), "dx")) < 0.02);
  assert.equal(p.play(500, hand("open", 0.3, 0.5)).of("pan").length, 0);
});
test("an arm that drops out of the picture does not throw the map", () => {
  const p = player();
  p.play(600, hand("open", 0.5, 0.4));
  const r = p.play(170, (k) => hand("open", 0.5, 0.4 + 0.7 * k));
  assert.ok(sum(r.of("pan"), "dy") < 0.1, `moved ${sum(r.of("pan"), "dy")}`);
});

test("a pinch zooms up and down, turns left and right, and never both", () => {
  for (const [dx, dy, key, sign] of [[0, -0.3, "zoom", 1], [0, 0.3, "zoom", -1], [0.18, 0, "turn", 1], [-0.18, 0, "turn", -1]]) {
    const p = player();
    p.play(600, hand("pinch"));
    const moves = p.play(500, (k) => hand("pinch", 0.5 + dx * k, 0.5 + dy * k)).of("move");
    const other = key === "zoom" ? "turn" : "zoom";
    assert.ok(moves.at(-1)[key] * sign > 0.4, `${key} ${moves.at(-1)[key]}`);
    assert.ok(moves.every((m) => m[other] === 0));
  }
});
test("a pinch that stays in place does nothing, and letting go stops the zoom", () => {
  const p = player(), random = seeded();
  assert.ok(p.play(3000, () => hand("pinch", 0.5, 0.5, { noise: 0.003, random })).of("move").every((m) => m.zoom === 0 && m.turn === 0));
  p.play(300, (k) => hand("pinch", 0.5, 0.5 - 0.15 * k));
  assert.equal(p.play(300, hand("open", 0.5, 0.35)).of("move").length, 0);
});
test("a pinch on a slider drags it without a jump, and lets go", () => {
  const p = player({ target: () => null, grab: () => true });
  const { cursor } = p.play(600, hand("point", 0.5, 0.5)).last;
  const start = p.play(400, hand("pinch", 0.5, 0.5));
  assert.equal(start.last.dragging, true);
  assert.ok(start.of("drag").every((a) => Math.abs(a.at.x - cursor.x) < 0.02));
  const drags = p.play(500, (k) => hand("pinch", 0.5 + 0.12 * k, 0.5)).of("drag");
  assert.ok(drags.at(-1).at.x - cursor.x > 0.12);
  assert.equal(p.play(400, hand("open", 0.62, 0.5)).of("drop").length, 1);
});
test("a hand that disappears while it drags also lets go, once", () => {
  const p = player({ target: () => null, grab: () => true });
  p.play(700, hand("pinch"));
  assert.equal(p.play(1500, null).of("drop").length, 1);
});

const button = { target: () => "play", grab: () => false };
test("pointing presses a control after the hold time, and only once", () => {
  const p = player(button), random = seeded();
  const r = p.play(5000, () => hand("point", 0.5, 0.5, { noise: 0.002, random }));
  assert.equal(r.of("press").length, 1);
  const at = r.states.findIndex((s) => s.actions.some((a) => a.type === "press"));
  assert.ok((at * 1000) / FPS >= TUNING.press, "not before the hold time");
  assert.ok(r.states.some((s) => s.hold > 0.3 && s.hold < 0.7), "the ring fills up");
});
test("a page that freezes does not press anything by itself", () => {
  const p = player(button);
  p.play(700, hand("point"));
  p.freeze(3000);
  assert.equal(p.play(100, hand("point")).of("press").length, 0, "the freeze is not hold time");
  assert.equal(p.play(1000, hand("point")).of("press").length, 1);
  p.freeze(3000);
  assert.equal(p.play(2000, hand("point")).of("press").length, 0, "the freeze is not a second visit");
});
test("moving on restarts the hold time, and empty places are never pressed", () => {
  const p = player();
  assert.equal(p.play(3000, (k) => hand("point", 0.3 + 0.4 * k, 0.5), button).of("press").length, 0);
  assert.equal(p.play(3000, hand("point")).of("press").length, 0);
});
test("the same button can be pressed again after the finger left it", () => {
  const p = player();
  p.play(1500, hand("point"), button);
  p.play(300, hand("point"), nothing);
  assert.equal(p.play(1500, hand("point"), button).of("press").length, 1);
});

test("two fingers step through the years, one step per distance", () => {
  const p = player();
  p.play(600, hand("two", 0.4, 0.5));
  const right = p.play(900, (k) => hand("two", 0.4 + 0.28 * k, 0.5)).of("year");
  assert.deepEqual(right.map((a) => a.by), [1, 1]);
  const left = p.play(600, (k) => hand("two", 0.68 - 0.18 * k, 0.5)).of("year");
  assert.deepEqual(left.map((a) => a.by), [-1]);
});

test("a held fist pauses, an open hand that moves does not wake it, a still one does", () => {
  const p = player();
  assert.equal(p.play(2000, hand("fist")).last.status, "paused");
  const talk = p.play(3000, (k) => hand("open", 0.5 + 0.2 * Math.sin(k * 20), 0.5));
  assert.equal(talk.last.status, "paused");
  assert.equal(talk.actions.length, 0);
  assert.equal(p.play(1000, null).last.status, "paused", "it stays paused when the hand is gone");
  assert.equal(p.play(2000, hand("open")).last.status, "ready");
});
test("a fist straight after a pinch is a fist, so it stops the zoom at once", () => {
  const p = player();
  p.play(600, hand("pinch"));
  p.play(300, (k) => hand("pinch", 0.5, 0.5 - 0.3 * k));
  const r = p.play(400, hand("fist", 0.5, 0.2));
  assert.equal(r.last.pose, "fist");
  assert.equal(r.of("move").length <= 8, true, "the zoom stops within the pose change");
});
test("a short fist does not pause", () => {
  const p = player();
  p.play(600, hand("fist"));
  assert.equal(p.play(500, hand("open")).last.status, "ready");
});

test("a second person does not take over, whatever they do", () => {
  const p = player();
  p.play(600, [hand("open", 0.3, 0.5)]);
  const r = p.play(2000, (k) => [hand("open", 0.75 - 0.2 * k, 0.5, { size: 0.28 }), hand("open", 0.3, 0.5)]);
  assert.equal(r.actions.length, 0);
  assert.ok(Math.abs(r.last.hand.points[9].x - 0.3) < 0.05);
});
test("someone in the background does not take over when the presenter's hand goes down", () => {
  const p = player();
  p.play(600, hand("open", 0.4, 0.5, { size: 0.22 }));
  const r = p.play(3000, (k) => hand("open", 0.4 + 0.3 * k, 0.4, { size: 0.09 }));
  assert.equal(r.actions.length, 0);
  assert.equal(r.last.status, "searching");
  assert.equal(p.play(600, hand("open", 0.7, 0.5, { size: 0.2 })).last.status, "ready", "the presenter comes back anywhere");
});
test("tiny hands and hands seen for a moment are ignored", () => {
  const p = player();
  assert.equal(p.play(1000, hand("open", 0.5, 0.5, { size: 0.03 })).last.status, "searching");
  assert.equal(p.play(150, hand("open")).last.status, "searching");
  assert.equal(p.play(200, null).last.hand, null);
});
test("one missed picture does not lose the hand", () => {
  const p = player();
  p.play(600, hand("open", 0.4, 0.5));
  p.play(100, null);
  assert.equal(p.play(200, hand("open", 0.41, 0.5)).states[0].status, "ready");
});
test("the corners of the screen are a short reach away, and the box follows a hand that goes further", () => {
  for (const [dx, dy, cx, cy] of [[-0.3, -0.34, 0, 0], [0.3, -0.34, 1, 0], [-0.3, 0.34, 0, 1], [0.3, 0.34, 1, 1]]) {
    const p = player();
    assert.deepEqual(p.play(600, hand("point", 0.5, 0.5)).last.cursor, { x: 0.5, y: 0.5 }, "it starts in the middle");
    const { cursor } = p.play(800, (k) => hand("point", 0.5 + dx * k, 0.5 + dy * k)).last;
    assert.ok(Math.abs(cursor.x - cx) < 0.03 && Math.abs(cursor.y - cy) < 0.03, JSON.stringify(cursor));
    p.play(400, (k) => hand("point", 0.5 + dx * (1 + 0.3 * k), 0.5 + dy));
    const back = p.play(500, (k) => hand("point", 0.5 + dx * (1.3 - 0.3 * k), 0.5 + dy)).last.cursor;
    assert.ok(Math.abs(back.x - cx) > 0.1, "coming back moves the cursor at once");
  }
});
test("the same arm movement does the same thing near and far from the camera", () => {
  const moved = (size) => {
    const p = player();
    p.play(600, hand("open", 0.4, 0.5, { size }));
    return sum(p.play(600, (k) => hand("open", 0.4 + size * k, 0.5, { size })).of("pan"), "dx"); // one palm length
  };
  const near = moved(0.3), farther = moved(0.1);
  assert.ok(near > 0.2 && Math.abs(near - farther) / near < 0.15, `${near} ${farther}`);
});
test("a followed hand stays inside the part of the picture that is searched next, also when it moves fast", () => {
  const p = player();
  assert.equal(p.play(200, hand("open", 0.3, 0.5)).last.near, null, "everywhere, until one hand is chosen");
  let near = p.play(400, hand("open", 0.3, 0.5)).last.near;
  for (let i = 1; i <= 15; i++) { // 1.6 picture heights per second
    const h = hand("open", 0.3 + 0.03 * i, 0.5);
    for (const q of h.points) assert.ok(Math.abs(q.x - near.x) * ASPECT < near.r && Math.abs(q.y - near.y) < near.r);
    near = p.play(34, h).last.near;
  }
  assert.equal(p.play(100, null).last.near, null, "everywhere again, as soon as it is missing");
});
test("the gestures also work on a slow computer, with 12 pictures a second", () => {
  const p = player(nothing, 12);
  p.play(900, hand("open", 0.4, 0.5));
  assert.ok(sum(p.play(700, (k) => hand("open", 0.4 + 0.2 * k, 0.5)).of("pan"), "dx") > 0.35);
  p.play(700, hand("two", 0.6, 0.5));
  assert.deepEqual(p.play(1100, (k) => hand("two", 0.6 - 0.28 * k, 0.5)).of("year").map((a) => a.by), [-1, -1]);
  p.play(600, hand("point", 0.45, 0.5), button);
  assert.equal(p.play(1200, hand("point", 0.45, 0.5), button).of("press").length, 1);
  assert.equal(p.play(1800, hand("fist", 0.45, 0.5)).last.status, "paused");
});
test("incomplete data from the model is ignored", () => {
  const p = player();
  assert.equal(p.play(600, { points: [], world: [] }).last.status, "searching");
});
test("the mouse takes over: the slider is dropped and the cursor goes", () => {
  const p = player({ target: () => null, grab: () => true });
  p.play(700, hand("pinch"));
  assert.deepEqual(p.control.release(), [{ type: "drop" }]);
});

test("the model is the file we checked, and the app asks for the library version that is installed", () => {
  const root = new URL("../", import.meta.url);
  const sha = createHash("sha256").update(readFileSync(new URL("public/hand/hand_landmarker.task", root))).digest("hex");
  assert.ok(readFileSync(new URL("public/hand/NOTICE.md", root), "utf8").includes(sha));
  const { version } = JSON.parse(readFileSync(new URL("node_modules/@mediapipe/tasks-vision/package.json", root)));
  assert.ok(readFileSync(new URL("lib/hand/session.ts", root), "utf8").includes(`"/hand/v${version}"`));
  assert.ok(existsSync(new URL(`public/hand/v${version}/vision_bundle.mjs`, root)));
});
