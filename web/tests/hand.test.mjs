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
  for (const pose of ["open", "point", "two", "side", "fist", "like", "ok"])
    for (const tilt of [-0.6, 0, 0.6])
      for (const size of [0.08, 0.2, 0.4]) assert.equal(readPose(hand(pose, 0.5, 0.5, { tilt, size })), pose, `${pose}, tilt ${tilt}, size ${size}`);
});
// Landmarks of real photos, from the MediaPipe test data (Apache 2.0): mediapipe/tasks/testdata/vision/*_landmarks.pbtxt.
test("real recorded hands are read correctly", () => {
  const recorded = JSON.parse(readFileSync(new URL("recorded-hands.json", import.meta.url), "utf8"));
  const list = (l) => l.map(([x, y, z]) => ({ x, y, z }));
  const expected = { fist: "fist", thumb_up: "like", pointing_up: "point", pointing_up_rotated: "point", victory: "two" };
  assert.deepEqual(Object.keys(recorded).sort(), Object.keys(expected).sort());
  for (const [name, { points, world }] of Object.entries(recorded)) assert.equal(readPose({ points: list(points), world: list(world) }), expected[name], name);
});
test("a hand with its edge to the camera is not an open hand, and halfway it is no gesture", () => {
  for (const turned of [1, -1]) {
    for (const yaw of [0, 0.3, 0.6]) assert.equal(readPose(hand("open", 0.5, 0.5, { yaw: yaw * turned })), "open", `${yaw * turned}`);
    for (const yaw of [1.2, 1.4, 1.57]) assert.equal(readPose(hand("side", 0.5, 0.5, { yaw: yaw * turned }), "open"), "side", `${yaw * turned}`);
    assert.equal(readPose(hand("open", 0.5, 0.5, { yaw: 0.85 * turned })), "none");
  }
  for (const pose of ["fist", "point", "two"]) assert.notEqual(readPose(hand(pose, 0.5, 0.5, { yaw: 1.4 })), "side", pose);
});
test("a relaxed open hand stays open", () => {
  for (const curl of [[1, 1, 1, 1], [0.9, 0.9, 0.9, 0.85], [0.95, 0.95, 0.9, 0.8]]) assert.equal(readPose(hand("open", 0.5, 0.5, { curl })), "open", `${curl}`);
});
test("OK needs three raised fingers: a pinch with a closed hand does not finish", () => {
  assert.equal(readPose(hand("ok", 0.5, 0.5, { curl: [0.6, 1, 1, 1] })), "ok");
  assert.notEqual(readPose(hand("ok", 0.5, 0.5, { curl: [0.55, 0.3, 0.2, 0.2] })), "ok");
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
  assert.equal(r.of("grab").length, 0, "and it does not zoom");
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

/** How big a hand looks (palm length in the picture) at a distance in metres. */
const at = (metres) => (TUNING.lens * 0.092) / metres;
/** A hand `x`, `y` metres from the middle of the picture. A hand that comes closer also slides outwards in the picture. */
const inRoom = (pose, x, y, metres, more) => hand(pose, 0.5 + (x * TUNING.lens) / metres / ASPECT, 0.5 + (y * TUNING.lens) / metres, { size: at(metres), ...more });
test("an open hand zooms in when it comes closer and out when it goes away, and the map does not slide", () => {
  for (const [x, y] of [[0, 0], [0.18, 0.08]]) // at the side it also slides outwards in the picture
    for (const dz of [-0.14, 0.14]) {
      const p = player();
      p.play(600, inRoom("open", x, y, 0.7));
      const r = p.play(900, (k) => inRoom("open", x, y, 0.7 + dz * Math.min(1, k * 1.4)));
      assert.ok(-sum(r.of("grab"), "zoom") * Math.sign(dz) > 0.45, `${sum(r.of("grab"), "zoom")}`);
      assert.ok(Math.abs(sum(r.of("pan"), "dx")) + Math.abs(sum(r.of("pan"), "dy")) < 0.03);
    }
});
test("an arm that swings sideways moves the map and does not zoom, although the hand comes a little closer", () => {
  const p = player();
  p.play(600, inRoom("open", -0.15, 0, 0.7));
  const r = p.play(900, (k) => inRoom("open", -0.15 + 0.3 * k, 0, 0.7 - 0.07 * Math.sin(k * Math.PI)));
  assert.ok(sum(r.of("pan"), "dx") > 0.8, `${sum(r.of("pan"), "dx")}`);
  assert.ok(Math.abs(sum(r.of("grab"), "zoom")) < 0.02);
});
test("a push that is not quite straight still zooms, because a laptop camera looks up a little", () => {
  const p = player();
  p.play(600, inRoom("open", 0, 0, 0.7));
  assert.ok(sum(p.play(900, (k) => inRoom("open", 0, -0.06 * k, 0.7 - 0.16 * k)).of("grab"), "zoom") > 0.6);
});
test("the same push zooms about the same near and far", () => {
  const pushed = (m) => { const p = player(); p.play(700, inRoom("open", 0, 0, m)); return sum(p.play(900, (k) => inRoom("open", 0, 0, m - 0.15 * Math.min(1, k * 1.5))).of("grab"), "zoom"); };
  const near = pushed(0.6), far = pushed(1.3);
  assert.ok(Math.abs(near - far) / near < 0.3, `${near} ${far}`);
});
test("the zoom stays with the open hand: it stops when the hand stops, and goes back when the hand goes back", () => {
  const p = player();
  p.play(600, inRoom("open", 0, 0, 0.7));
  const there = p.play(600, (k) => inRoom("open", 0, 0, 0.7 - 0.15 * k));
  const rest = p.play(1500, inRoom("open", 0, 0, 0.55));
  assert.ok(Math.abs(sum(rest.actions.slice(15), "zoom")) < 0.03, "still");
  const back = p.play(1200, (k) => inRoom("open", 0, 0, 0.55 + 0.15 * Math.min(1, k * 2)));
  const total = sum([...there.of("grab"), ...rest.of("grab"), ...back.of("grab")], "zoom");
  assert.ok(Math.abs(total) < 0.35, `${total}`);
});
test("one open hand can zoom first and move the map after that", () => {
  const p = player();
  p.play(600, inRoom("open", 0, 0, 0.7));
  p.play(600, (k) => inRoom("open", 0, 0, 0.7 - 0.12 * k));
  p.play(400, inRoom("open", 0, 0, 0.58));
  assert.ok(sum(p.play(700, (k) => inRoom("open", 0.15 * k, 0, 0.58)).of("pan"), "dx") > 0.3);
});
test("a fist turns the map left and right, and never zooms or moves it", () => {
  for (const pose of ["fist"])
    for (const [dx, dy, dz] of [[0.12, 0, 0], [-0.12, 0, 0], [0, 0.12, 0], [0, 0, -0.15]]) {
      const p = player();
      p.play(600, inRoom(pose, 0.05, 0, 0.7));
      const r = p.play(800, (k) => inRoom(pose, 0.05 + dx * k, dy * k, 0.7 + dz * k));
      const turn = sum(r.of("grab"), "turn");
      assert.ok(dx ? turn * Math.sign(dx) > 22 : Math.abs(turn) < 4, `${pose} ${dx} ${dy} ${dz}: ${turn}`);
      assert.ok(r.of("grab").every((g) => g.zoom === 0));
      assert.equal(r.of("pan").length, 0);
    }
});
test("a shaking grip that stays in place does nothing", () => {
  for (const pose of ["fist"]) {
    const p = player(), random = seeded();
    assert.ok(p.play(3000, () => hand(pose, 0.5, 0.5, { noise: 0.003, random })).of("grab").every((g) => g.zoom === 0 && g.turn === 0), pose);
  }
});
test("letting go ends the grip", () => {
  const p = player();
  p.play(600, hand("fist"));
  p.play(300, (k) => hand("fist", 0.5, 0.5, { size: 0.2 + 0.04 * k }));
  assert.equal(p.play(300, hand("open", 0.5, 0.5, { size: 0.24 })).of("grab").length, 0);
});

test("a second hand never joins in", () => {
  const p = player();
  p.play(900, [hand("fist", 0.35, 0.5), hand("fist", 0.65, 0.5)]);
  assert.ok(p.play(900, (k) => [hand("fist", 0.35, 0.5), hand("fist", 0.65 + 0.2 * k, 0.5)]).of("grab").every((g) => g.zoom === 0 && g.turn === 0));
});
test("a fist right after pointing at a slider or a list drags it without a jump, and lets go", () => {
  const p = player({ target: () => null, grab: () => true });
  const { cursor } = p.play(600, hand("point", 0.5, 0.5)).last;
  const start = p.play(400, hand("fist", 0.5, 0.5));
  assert.equal(start.last.dragging, true);
  assert.ok(start.of("drag").every((a) => Math.abs(a.at.x - cursor.x) < 0.02));
  const r = p.play(500, (k) => hand("fist", 0.5 + 0.12 * k, 0.5));
  assert.ok(r.of("drag").at(-1).at.x - cursor.x > 0.12);
  assert.equal(r.of("grab").length, 0, "the map does not turn");
  assert.equal(p.play(400, hand("open", 0.62, 0.5)).of("drop").length, 1);
});
test("a fist that did not point first turns the map, also when the light is over a list", () => {
  const p = player({ target: () => null, grab: () => true });
  p.play(600, hand("open"));
  const r = p.play(900, (k) => hand("fist", 0.5 + 0.1 * k, 0.5));
  assert.equal(r.of("drag").length, 0);
  assert.ok(r.of("grab").length > 0);
});
test("a hand that disappears while it drags also lets go, once", () => {
  const p = player({ target: () => null, grab: () => true });
  p.play(600, hand("point"));
  p.play(500, hand("fist"));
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

test("two fingers move the comparison line from anywhere, with a short reach and without shaking", () => {
  const p = player(), random = seeded();
  assert.equal(p.play(2000, () => hand("two", 0.4, 0.5, { noise: 0.003, random })).of("split").length, 0);
  const r = p.play(600, (k) => hand("two", 0.4 + 0.2 * k, 0.5)); // 1.8 palms, about 16 cm
  assert.ok(sum(r.of("split"), "dx") > 0.45, `${sum(r.of("split"), "dx")}`);
  assert.equal(r.of("year").length, 0);
});
test("a hand held sideways steps through the years, one for every half palm, and does not move the map", () => {
  for (const yaw of [1.4, -1.4]) { // the left and the right hand
    const p = player();
    p.play(600, hand("side", 0.4, 0.5, { yaw }));
    const years = (from, to, ms) => { const r = p.play(ms, (k) => hand("side", from + (to - from) * Math.min(1, k * 1.4), 0.5, { yaw })); assert.equal(r.of("pan").length + r.of("grab").length, 0); return r.of("year").map((a) => a.by); };
    assert.deepEqual(years(0.4, 0.58, 1200), [1, 1, 1]); // 1.6 palms, about 14 cm
    assert.deepEqual(years(0.58, 0.46, 1200), [-1, -1]);
    assert.deepEqual(years(0.46, 0.46, 1200), []);
  }
});
test("turning the open hand sideways and back changes no year and hardly moves the map", () => {
  const p = player();
  p.play(600, hand("open"));
  const there = p.play(500, (k) => hand("open", 0.5, 0.5, { yaw: 1.4 * k })), stay = p.play(500, hand("side")), back = p.play(500, (k) => hand("open", 0.5, 0.5, { yaw: 1.4 * (1 - k) })), rest = p.play(500, hand("open"));
  assert.equal(stay.last.pose, "side");
  assert.equal(rest.last.pose, "open");
  const all = [there, stay, back, rest].flatMap((r) => r.actions);
  assert.equal(all.filter((a) => a.type === "year").length, 0);
  assert.ok(Math.abs(sum(all.filter((a) => a.type === "pan"), "dx")) < 0.06);
  assert.ok(Math.abs(sum(all.filter((a) => a.type === "grab"), "zoom")) < 0.15);
});

test("OK finishes, so the presenter can talk with both hands, and a thumbs-up starts again", () => {
  const p = player();
  assert.equal(p.play(1500, hand("ok")).last.status, "paused");
  for (const pose of ["open", "fist", "two", "side", "point", "ok"]) {
    const talk = p.play(1200, (k) => hand(pose, 0.5 + 0.1 * Math.sin(k * 12), 0.5), button);
    assert.equal(talk.last.status, "paused", pose);
    assert.equal(talk.actions.length, 0, pose);
  }
  assert.equal(p.play(1000, null).last.status, "paused", "it stays finished when the hand is gone");
  const r = p.play(2500, hand("like"));
  assert.equal(r.last.status, "ready", "started, also when the thumb stays up");
  assert.equal(r.of("start").length, 1);
});
test("a thumbs-up while it works stops nothing", () => {
  const p = player();
  p.play(600, hand("open"));
  const r = p.play(2000, hand("like"));
  assert.equal(r.last.status, "ready");
  assert.equal(r.actions.length, 0);
});
test("an OK or a thumb for a moment does nothing", () => {
  const p = player();
  p.play(600, hand("open"));
  p.play(350, hand("ok"));
  assert.equal(p.play(500, hand("open")).last.status, "ready");
  p.play(1500, hand("ok"));
  p.play(350, hand("like"));
  assert.equal(p.play(500, hand("open")).last.status, "paused");
});
test("while the guide is open OK is only practised, and a thumbs-up starts", () => {
  const p = player({ ...nothing, practice: true });
  const ok = p.play(1500, hand("ok"));
  assert.equal(ok.last.status, "ready");
  assert.equal(ok.last.pose, "ok");
  assert.equal(p.play(1500, hand("like")).of("start").length, 1);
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
  p.play(700, hand("side", 0.6, 0.5));
  assert.deepEqual(p.play(1100, (k) => hand("side", 0.6 - 0.13 * k, 0.5)).of("year").map((a) => a.by), [-1, -1]);
  p.play(600, hand("point", 0.45, 0.5), button);
  assert.equal(p.play(1200, hand("point", 0.45, 0.5), button).of("press").length, 1);
  assert.equal(p.play(1800, hand("ok", 0.45, 0.5)).last.status, "paused");
});
test("incomplete data from the model is ignored", () => {
  const p = player();
  assert.equal(p.play(600, { points: [], world: [] }).last.status, "searching");
});
test("the mouse takes over: the slider is dropped and the cursor goes", () => {
  const p = player({ target: () => null, grab: () => true });
  p.play(600, hand("point"));
  p.play(500, hand("fist"));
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
