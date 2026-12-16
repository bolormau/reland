"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createControl, type Action, type Hand, type Pose, type Spot, type State } from "@/lib/hand/gesture";
import { startSession, type Problem, type Session } from "@/lib/hand/session";
import { t, type Key } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import { Icon, type MapHandle } from "./Globe";
import { createMagic } from "./HandMagic";
import { T } from "./T";

const NAMES: Record<Pose, Key> = { open: "gOpen", point: "gPoint", pinch: "gPinch", two: "gTwo", three: "gThree", fist: "gFist", like: "gLike", none: "gNone" };
type Drawing = Exclude<Pose, "none"> | "both";
const GUIDE: [Drawing, Key, Key][] = [
  ["open", "gOpen", "gOpenDo"], ["fist", "gFist", "gFistDo"], ["both", "gBoth", "gBothDo"], ["point", "gPoint", "gPointDo"],
  ["two", "gTwo", "gTwoDo"], ["three", "gThree", "gThreeDo"], ["pinch", "gPinch", "gPinchDo"], ["like", "gLike", "gLikeDo"],
];
const PROBLEMS: Record<Problem, Key> = { denied: "handDenied", noCamera: "handNoCamera", busy: "handBusy", unsupported: "handUnsupported", failed: "handFailed", ended: "handEnded" };
/** Where to look around the finger for something to press, so a small marker does not need a perfect aim. */
const AROUND: [number, number][] = [[0, 0], ...[15, 30].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((i): [number, number] => [r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4)]))];
/** The map follows the hand, and glides on a little after it lets go. Speed at which it is still gliding, and how quickly that fades. */
const GLIDE = { x: [40, 3.5], y: [40, 3.5], zoom: [0.12, 4.5], turn: [5, 2.2] } as const;
type Axis = keyof typeof GLIDE;
const AXES = Object.keys(GLIDE) as Axis[];
const zero = (): Record<Axis, number> => ({ x: 0, y: 0, zoom: 0, turn: 0 });

/** Hand and thumb: the shapes of Lucide (ISC licence), like the other icons drawn with one round line. */
const HAND = "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.500V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.800 0-4.500-.860-5.990-2.340l-3.600-3.600a2 2 0 0 1 2.830-2.820L7 15";
const LIKE = "M7 10v12M15 5.880L14 10h5.830a2 2 0 0 1 1.920 2.560l-2.330 8A2 2 0 0 1 17.500 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.760a2 2 0 0 0 1.790-1.110L12 2a3.130 3.130 0 0 1 3 3.880Z";
const HandIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={HAND} /></svg>;
/** Simple drawings of the gestures: fingers are round lines on a palm. */
function PoseIcon({ pose }: { pose: Drawing }) {
  const svg = (children: React.ReactNode) => <svg width="44" height="44" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>;
  if (pose === "open") return svg(<g transform="translate(6 6) scale(1.33)" strokeWidth="1.35"><path d={HAND} /></g>);
  if (pose === "like") return svg(<g transform="translate(7 5) scale(1.28)" strokeWidth="1.4"><path d={LIKE} /></g>);
  const fist = <path d="M4 12V8.500a2.500 2.500 0 015 0 2.500 2.500 0 015 0 2.500 2.500 0 015 0 2.500 2.500 0 015 0V17a8 8 0 01-8 8h-3a9 9 0 01-9-9v-1.500A2.500 2.500 0 016.500 12H13a2.500 2.500 0 010 5H9.500M9 8.500V12M14 8.500v3.700M19 8.500V14" />;
  if (pose === "fist") return svg(<><g transform="translate(8 8)">{fist}</g><path d="M22 2.500v5M19.500 5L22 2.500 24.500 5M22 41.500v-5M19.500 39l2.500 2.500 2.500-2.500" /></>);
  if (pose === "both") return svg(<><g transform="translate(1 13) scale(.66)" strokeWidth="2.6">{fist}</g><g transform="translate(43 13) scale(-.66 .66)" strokeWidth="2.6">{fist}</g><path d="M17 8H5M8 5L5 8l3 3M27 8h12M36 5l3 3-3 3" /></>);
  if (pose === "pinch") return svg(<><path d="M19 20V8.500a2.500 2.500 0 015 0V20M24 19V10a2.500 2.500 0 015 0v11M29 20v-6a2.500 2.500 0 015 0v13a12 12 0 01-12 12c-5 0-8-2-10-6l-3.500-8C6 19 6 15 9.500 12.500" /><path d="M19 22c-3-1-5-3.500-6-7" /><circle cx="11.500" cy="11" r="4" /></>);
  const up = { point: 1, two: 2, three: 3 }[pose];
  return svg(<>
    {[0, 1, 2, 3].map((i) => { const x = 13 + i * 5, top = i < up ? [7, 4, 7][i] : 20; return <path key={i} d={`M${x} 24V${top + 2.5}a2.500 2.500 0 015 0V24`} />; })}
    <path d="M33 24v5a11 11 0 01-11 11h-1a11 11 0 01-11-11v-2.500A2.500 2.500 0 0112.500 24H20a2.500 2.500 0 010 5h-4" />
  </>);
}

type Props = {
  map: React.RefObject<MapHandle | null>;
  onYear: (by: 1 | -1) => boolean; // false when no mine is selected, so there are no years
  onCompare: () => boolean; // opens the comparison; false when no mine is selected
};

export default function HandControl({ map, onYear, onCompare }: Props) {
  const lang = useLang();
  const [mode, setMode] = useState<"off" | "starting" | "on" | Problem>("off");
  const [view, setView] = useState<{ status: State["status"]; pose: Pose; both: boolean; resting: boolean }>({ status: "searching", pose: "none", both: false, resting: false });
  const [dark, setDark] = useState(false);
  const [guide, setGuide] = useState(false);
  const [needMine, setNeedMine] = useState(0);
  const session = useRef<Session | null>(null);
  const video = useRef<HTMLVideoElement>(null), sketch = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement>(null), frame = useRef<HTMLDivElement>(null);
  const now = useRef({ onYear, onCompare, guide });
  useEffect(() => { now.current = { onYear, onCompare, guide }; });
  const running = mode === "starting" || mode === "on";

  function showGuide(open: boolean) {
    setGuide(open);
    if (!open) try { localStorage.setItem("handGuide", "seen"); } catch {}
  }
  function toggle() {
    if (running) return setMode("off");
    let seen = false;
    try { seen = localStorage.getItem("handGuide") === "seen"; } catch {}
    setGuide(!seen);
    setMode("starting");
  }

  useEffect(() => {
    if (!guide) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); showGuide(false); } }; // the map also listens to Escape
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [guide]);
  useEffect(() => { if (!needMine) return; const timer = setTimeout(() => setNeedMine(0), 3000); return () => clearTimeout(timer); }, [needMine]);
  useEffect(() => { if (!running) { setGuide(false); setNeedMine(0); setDark(false); } }, [running]);

  const start = useCallback(() => {
    const control = createControl();
    const names = new WeakMap<Element, string>();
    let count = 0, raf = 0, last = performance.now(), restUntil = 0, shown = "";
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // left: what the hand asked for and the map has not done yet. speed: of the hand, so the map can glide on when it lets go.
    let left = zero(), speed = zero(), gripped = false;
    const since = zero();
    const halt = () => { left = zero(); speed = zero(); };
    const slide = { on: false, at: 0, to: 0, asked: -Infinity, ready: 0 }; // the comparison line
    let held: { kind: "split" | "years" | "scroll"; el?: Element; y: number } | null = null;
    setView({ status: "searching", pose: "none", both: false, resting: false });

    const px = (at: Spot) => ({ x: at.x * (innerWidth - 1), y: at.y * (innerHeight - 1) });
    /** The control or the mine under the finger. */
    function find(at: Spot): { name: string; press: () => void; el?: Element } | null {
      const p = px(at), first = document.elementFromPoint(p.x, p.y);
      if (first?.closest(".hand-panel, .nav")) return null;
      const onMap = first?.closest(".globe-canvas");
      for (const [dx, dy] of AROUND) {
        const x = p.x + dx, y = p.y + dy, el = document.elementFromPoint(x, y);
        // Links lead away from the map and the split handle is dragged, so neither can be pressed.
        const button = el?.closest<HTMLButtonElement>(".app button:not(:disabled, [role=slider], [data-nohand])");
        if (button && (!now.current.guide || button.closest(".hand-guide"))) {
          if (!names.has(button)) names.set(button, `button-${++count}`);
          return { name: names.get(button)!, press: () => button.click(), el: button };
        }
        const here = onMap && !now.current.guide && el?.closest(".globe-canvas") ? map.current?.at(x, y) : null;
        if (here) return { name: here, press: () => map.current?.press(x, y) };
      }
      return null;
    }
    /** The slider or list under the finger that a pinch can take hold of. */
    function hold(at: Spot): typeof held {
      if (now.current.guide) return null;
      const p = px(at), line = map.current?.splitX();
      const el = document.elementFromPoint(p.x, p.y);
      const track = document.querySelector(".app .track"), r = track?.getBoundingClientRect();
      if (track && r?.width && p.x > r.left - 16 && p.x < r.right + 16 && p.y > r.top - 20 && p.y < r.bottom + 20) return { kind: "years", el: track, y: p.y };
      if (line != null && Math.abs(p.x - line) < 48 && (el?.closest(".globe"))) return { kind: "split", y: p.y };
      const list = el?.closest(".app .list, .app .side-body");
      return list ? { kind: "scroll", el: list, y: p.y } : null;
    }
    function drag(at: Spot) {
      const p = px(at);
      if (held?.kind === "split") map.current?.setSplit(p.x);
      if (held?.kind === "scroll") { held.el!.scrollTop -= (p.y - held.y) * 1.5; held.y = p.y; }
      if (held?.kind === "years") {
        const buttons = [...held.el!.querySelectorAll("button")];
        const off = (b: Element) => { const r = b.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - p.x); };
        const near = buttons.reduce((a, b) => (off(b) < off(a) ? b : a), buttons[0]);
        if (near && near.getAttribute("aria-pressed") !== "true") near.click();
      }
    }
    function push(axis: Axis, by: number) {
      const t = performance.now(), gap = Math.min(100, Math.max(16, t - since[axis])) / 1000;
      left[axis] += by; speed[axis] += (by / gap - speed[axis]) * 0.4; since[axis] = t;
    }
    /** Two fingers move the comparison line. If the comparison is closed, they open it first. */
    function slideBy(by: number) {
      const t = performance.now(), x = map.current?.splitX();
      if (x == null) {
        slide.on = false;
        if (t - slide.asked > 4000) { slide.asked = t; slide.ready = Infinity; if (!now.current.onCompare()) setNeedMine((n) => n + 1); }
        return;
      }
      if (slide.ready === Infinity) slide.ready = t + 1150; // the line first sweeps in by itself
      if (t < slide.ready) return;
      if (!slide.on) { slide.on = true; slide.at = slide.to = x; }
      slide.to = Math.min(innerWidth * 0.98, Math.max(innerWidth * 0.02, slide.to + by));
    }
    function act(a: Action) {
      if (a.type === "press") { const p = px(a.at); magic.burst(p.x, p.y); return find(a.at)?.press(); }
      if (a.type === "drag") return drag(a.at);
      if (a.type === "drop") { held = null; return; }
      if (now.current.guide) return; // practice: the map waits until the guide is closed
      if (a.type === "pan") { push("x", a.dx * innerHeight); push("y", a.dy * innerHeight); }
      if (a.type === "grab") { push("zoom", a.zoom); push("turn", a.turn); }
      if (a.type === "split") slideBy(a.dx * innerWidth);
      if (a.type === "year" && !now.current.onYear(a.by)) setNeedMine((n) => n + 1);
    }

    const magic = createMagic(sketch.current!, glow.current!);
    /** The light on the map, and a frame around the control it would press. */
    function point(s: State | null, hands: Hand[] = [], aspect = 16 / 9) {
      const f = frame.current;
      const at = s?.second ? { x: 0.5, y: 0.45 } : s?.cursor ?? s?.palm ?? null, aiming = !!s?.cursor && !s.dragging;
      const target = aiming && at ? find(at) : null;
      magic.show({ hands, chosen: s?.hand ?? null, second: s?.second ?? null, aspect, pose: s?.pose ?? "none", status: s?.status ?? "searching", palm: at && px(at), hold: s?.hold ?? 0, dragging: !!s?.dragging, faint: now.current.guide, target: !!target || (s?.pose === "point" && !!at && hold(at) !== null) });
      if (glow.current) glow.current.dataset.at = at ? `${Math.round(px(at).x)},${Math.round(px(at).y)}` : ""; // read by the browser checks
      if (!f) return;
      f.hidden = !target?.el;
      if (!target?.el) return;
      const r = target.el.getBoundingClientRect();
      Object.assign(f.style, { left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px`, borderRadius: getComputedStyle(target.el).borderRadius });
    }

    const onHands = (hands: Hand[], at: number, aspect: number, ms: number) => {
      const resting = performance.now() < restUntil;
      const s = resting ? null : control.step(at, hands, { target: (p) => find(p)?.name ?? null, grab: (p) => { held = hold(p); return held !== null; } }, aspect);
      const grips = s?.pose === "fist" || s?.pose === "pinch";
      if (s?.pose === "like" || s?.status === "paused" || (grips && !gripped)) halt(); // a thumbs-up or a new grip catches the map while it glides
      gripped = grips;
      s?.actions.forEach(act);
      point(s, hands, aspect);
      if (sketch.current) sketch.current.dataset.ms = ms.toFixed(1); // read by the speed check in web/README.md
      const next = { status: s?.status ?? "ready", pose: s?.pose ?? "none", both: !!s?.second, resting } as const, key = JSON.stringify(next);
      if (key !== shown) { shown = key; setView(next); }
      return s?.near ?? null;
    };

    // The camera sees about 30 pictures a second and the map draws 60, so the map glides between them.
    const glide = (t: number) => {
      raf = requestAnimationFrame(glide);
      const dt = Math.min(0.05, (t - last) / 1000), k = 1 - Math.exp(-dt * 14), step = zero(), clock = performance.now();
      last = t;
      let busy = false;
      for (const axis of AXES) {
        const [least, fade] = GLIDE[axis];
        if (!calm && clock - since[axis] > 60 && Math.abs(speed[axis]) > least) { left[axis] += speed[axis] * dt; speed[axis] *= Math.exp(-dt * fade); }
        step[axis] = left[axis] * k; left[axis] -= step[axis];
        if (Math.abs(step[axis]) > (axis === "zoom" ? 0.0001 : 0.02)) busy = true;
      }
      if (slide.on) {
        slide.at += (slide.to - slide.at) * k;
        if (map.current?.splitX() == null || Math.abs(slide.to - slide.at) < 0.3) slide.on = false;
        else map.current.setSplit(slide.at);
      }
      if (busy) map.current?.nudge({ dx: step.x, dy: step.y, scale: Math.exp(-step.zoom), turn: step.turn });
    };
    raf = requestAnimationFrame(glide);

    // The mouse, touch and keyboard always win: the hand waits until they have been quiet for a moment.
    const rest = (e: Event) => {
      if (!e.isTrusted || (e.type === "pointermove" && !(e as PointerEvent).buttons)) return;
      restUntil = performance.now() + 1500;
      control.release().forEach(act);
      held = null; slide.on = false; halt();
      point(null);
    };
    const inputs = ["pointerdown", "pointermove", "wheel", "keydown"];
    inputs.forEach((n) => window.addEventListener(n, rest, { capture: true, passive: true }));

    const s = startSession({ video: video.current!, onHands, onLight: setDark, onReady: () => setMode("on"), onProblem: setMode });
    return { stop() { s.stop(); magic.stop(); cancelAnimationFrame(raf); inputs.forEach((n) => window.removeEventListener(n, rest, { capture: true })); } };
  }, [map]);

  useEffect(() => {
    if (!running) return;
    session.current = start();
    return () => { session.current?.stop(); session.current = null; };
  }, [running, start]);

  const problem = !running && mode !== "off" ? PROBLEMS[mode as Problem] : null;
  const label = t(lang, running ? "handOff" : "handOn");
  const line: Key = mode === "starting" ? "handStarting" : needMine ? "handNeedMine" : view.resting ? "handResting" : view.status === "paused" ? "handPaused"
    : view.status === "searching" ? (dark ? "handDark" : "handSearching") : view.both ? "gBoth" : NAMES[view.pose];
  return (
    <>
      <button className={`glass hand-toggle${running ? " on" : ""}`} data-nohand onClick={toggle} aria-pressed={running} aria-label={label} title={label}><HandIcon /></button>
      {mode !== "off" && (
        <section className="glass hand-panel" aria-label={t(lang, "handOn")}>
          {problem ? (
            <div className="hand-problem" role="alert">
              <p><T k={problem} /></p>
              <p className="muted"><T k="handBackup" /></p>
              <div className="hand-actions">
                {mode !== "unsupported" && <button className="secondary" onClick={() => setMode("starting")}><T k="handRetry" /></button>}
                <button className="secondary" onClick={() => setMode("off")}><T k="close" /></button>
              </div>
            </div>
          ) : (
            <>
              <div className={`hand-view${view.status === "paused" ? " paused" : ""}`}>
                <video ref={video} muted playsInline aria-hidden />
                <canvas ref={sketch} aria-hidden />
                <button className="hand-help" data-nohand onClick={() => showGuide(!guide)} aria-expanded={guide} aria-label={t(lang, "handGuide")} title={t(lang, "handGuide")}>?</button>
              </div>
              <p className="hand-line" role={mode === "starting" || view.status !== "ready" ? "status" : undefined}><T k={line} /></p>
            </>
          )}
        </section>
      )}
      {running && guide && (
        <>
        <div className="hand-away" onClick={() => showGuide(false)} aria-hidden />
        <section className="glass hand-guide" role="dialog" aria-label={t(lang, "handGuide")}>
          <h2><T k="handGuide" /></h2>
          <ul>
            {GUIDE.map(([pose, name, what]) => (
              <li key={name} className={view.status === "ready" && (view.both ? "both" : view.pose) === pose ? "now" : undefined}>
                <PoseIcon pose={pose} /><div><b><T k={name} /></b><span><T k={what} /></span></div>
              </li>
            ))}
          </ul>
          <p className="muted"><T k="handPrivacy" /></p>
          <button className="primary" onClick={() => showGuide(false)}><T k="handBegin" /></button>
        </section>
        </>
      )}
      {running && <><div ref={frame} className="hand-frame" hidden aria-hidden /><canvas ref={glow} className="hand-magic" aria-hidden /></>}
    </>
  );
}
