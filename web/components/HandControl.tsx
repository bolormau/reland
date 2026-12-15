"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createControl, type Action, type Hand, type Pose, type Spot, type State } from "@/lib/hand/gesture";
import { startSession, type Problem, type Session } from "@/lib/hand/session";
import { t, type Key } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import { Icon, type MapHandle } from "./Globe";
import { createMagic } from "./HandMagic";
import { T } from "./T";

const NAMES: Record<Pose, Key> = { open: "gOpen", point: "gPoint", pinch: "gPinch", two: "gTwo", fist: "gFist", none: "gNone" };
const GUIDE: [Pose, Key, Key][] = [
  ["open", "gOpen", "gOpenDo"], ["pinch", "gPinch", "gPinchDo"], ["point", "gPoint", "gPointDo"],
  ["pinch", "gGrab", "gGrabDo"], ["two", "gTwo", "gTwoDo"], ["fist", "gFist", "gFistDo"],
];
const PROBLEMS: Record<Problem, Key> = { denied: "handDenied", noCamera: "handNoCamera", busy: "handBusy", unsupported: "handUnsupported", failed: "handFailed", ended: "handEnded" };
/** Where to look around the finger for something to press, so a small marker does not need a perfect aim. */
const AROUND: [number, number][] = [[0, 0], ...[15, 30].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((i): [number, number] => [r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4)]))];
const TURN = 55; // degrees per second at full speed
const ZOOM = 1.5; // e-folds per second at full speed, about 4.5 times closer

const HandIcon = () => <Icon d="M6 10V4.2a1.1 1.1 0 012.2 0V8.500M8.2 8V3a1.1 1.1 0 012.2 0v5.500M10.4 8.500V4a1.1 1.1 0 012.2 0v5M12.6 9V6a1.1 1.1 0 012.2 0v5c0 3-1.9 5.2-4.8 5.2-2.4 0-3.5-1-4.7-3.200L3.5 10c-.5-1 .8-1.9 1.6-1L6 10.2" />;
/** A small drawing of a pose, in the same lines as the preview. */
function PoseIcon({ pose }: { pose: Pose }) {
  const up = { open: [1, 1, 1, 1], point: [1, 0, 0, 0], two: [1, 1, 0, 0], fist: [0, 0, 0, 0], none: [0, 0, 0, 0], pinch: [0, 1, 1, 1] }[pose];
  const x = [13, 18, 23, 27.5], top = [6, 4, 6, 10];
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M13 22l-1 8 4 6h9l3-7-.5-7z" fill="currentColor" fillOpacity="0.14" />
      {x.map((v, i) => (pose === "pinch" && i === 0 ? null : <path key={v} d={up[i] ? `M${v} 22L${v + (i - 1.2) * 1.3} ${top[i]}` : `M${v} 22v-4.500h2.500v4`} />))}
      {pose === "pinch" && <circle cx="6.5" cy="12.5" r="4.2" strokeWidth="1.6" />}
      <path d={pose === "open" ? "M12 29L4 20" : pose === "pinch" ? "M12 29L5 23 6 15M13 22v-8L8 11" : "M12 29l1-4 7 0"} />
    </svg>
  );
}

type Props = {
  map: React.RefObject<MapHandle | null>;
  onYear: (by: 1 | -1) => boolean; // false when no mine is selected, so there are no years
};

export default function HandControl({ map, onYear }: Props) {
  const lang = useLang();
  const [mode, setMode] = useState<"off" | "starting" | "on" | Problem>("off");
  const [view, setView] = useState<{ status: State["status"]; pose: Pose; resting: boolean }>({ status: "searching", pose: "none", resting: false });
  const [dark, setDark] = useState(false);
  const [guide, setGuide] = useState(false);
  const [needMine, setNeedMine] = useState(0);
  const session = useRef<Session | null>(null);
  const video = useRef<HTMLVideoElement>(null), sketch = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement>(null), frame = useRef<HTMLDivElement>(null);
  const now = useRef({ onYear, guide });
  useEffect(() => { now.current = { onYear, guide }; });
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

  useEffect(() => { if (!needMine) return; const timer = setTimeout(() => setNeedMine(0), 3000); return () => clearTimeout(timer); }, [needMine]);
  useEffect(() => { if (!running) { setGuide(false); setNeedMine(0); setDark(false); } }, [running]);

  const start = useCallback(() => {
    const control = createControl();
    const names = new WeakMap<Element, string>();
    let count = 0, raf = 0, last = performance.now(), restUntil = 0, shown = "";
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pan = { x: 0, y: 0 }, fling = { x: 0, y: 0, t: 0 }, rate = { zoom: 0, turn: 0 }, want = { zoom: 0, turn: 0, t: 0 };
    let held: { kind: "split" | "years" | "scroll"; el?: Element; y: number } | null = null;
    setView({ status: "searching", pose: "none", resting: false });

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
    function act(a: Action) {
      if (a.type === "press") { const p = px(a.at); magic.burst(p.x, p.y); return find(a.at)?.press(); }
      if (a.type === "drag") return drag(a.at);
      if (a.type === "drop") { held = null; return; }
      if (now.current.guide) return; // practice: the map waits until the guide is closed
      if (a.type === "pan") {
        const x = a.dx * innerHeight, y = a.dy * innerHeight, t = performance.now(), gap = Math.min(100, Math.max(16, t - fling.t)) / 1000;
        pan.x += x; pan.y += y;
        // How fast the hand moved the map, so the map can glide on a little when the hand stops: like a sheet on ice.
        fling.x = fling.x * 0.5 + (x / gap) * 0.5; fling.y = fling.y * 0.5 + (y / gap) * 0.5; fling.t = t;
      }
      if (a.type === "move") { want.zoom = a.zoom; want.turn = a.turn; want.t = performance.now(); }
      if (a.type === "year" && !now.current.onYear(a.by)) setNeedMine((n) => n + 1);
    }

    const magic = createMagic(sketch.current!, glow.current!);
    /** The light on the map, and a frame around the control it would press. */
    function point(s: State | null, hands: Hand[] = []) {
      const f = frame.current;
      const at = s?.cursor ?? s?.palm ?? null, aiming = !!s?.cursor && !s.dragging;
      const target = aiming && at ? find(at) : null;
      magic.show({ hands, chosen: s?.hand ?? null, pose: s?.pose ?? "none", status: s?.status ?? "searching", palm: at && px(at), hold: s?.hold ?? 0, dragging: !!s?.dragging, target: !!target || (s?.pose === "point" && !!at && hold(at) !== null) });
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
      want.zoom = want.turn = 0;
      if (s?.pose === "fist" || s?.pose === "pinch" || s?.status === "paused") fling.x = fling.y = 0; // a fist stops the map at once
      s?.actions.forEach(act);
      point(s, hands);
      if (sketch.current) sketch.current.dataset.ms = ms.toFixed(1); // read by the speed check in web/README.md
      const next = { status: s?.status ?? "ready", pose: s?.pose ?? "none", resting } as const, key = JSON.stringify(next);
      if (key !== shown) { shown = key; setView(next); }
      return s?.near ?? null;
    };

    // The camera sees about 30 pictures a second and the map draws 60, so the map glides between them.
    const glide = (t: number) => {
      raf = requestAnimationFrame(glide);
      const dt = Math.min(0.05, (t - last) / 1000), k = 1 - Math.exp(-dt * 12);
      last = t;
      if (performance.now() - want.t > 400) want.zoom = want.turn = 0; // no news from the camera: stop
      // Speeds build up and die down gently, so zooming and turning start and stop softly.
      const ease = (now: number, goal: number) => now + (goal - now) * (1 - Math.exp(-dt * (Math.abs(goal) > Math.abs(now) ? 6 : 4)));
      rate.zoom = ease(rate.zoom, want.zoom); rate.turn = ease(rate.turn, want.turn);
      if (!calm && performance.now() - fling.t > 90 && Math.hypot(fling.x, fling.y) > 40) {
        pan.x += fling.x * dt; pan.y += fling.y * dt;
        fling.x *= Math.exp(-dt * 3.5); fling.y *= Math.exp(-dt * 3.5);
      }
      const dx = pan.x * k, dy = pan.y * k;
      pan.x -= dx; pan.y -= dy;
      if (Math.abs(dx) + Math.abs(dy) < 0.05 && Math.abs(rate.zoom) + Math.abs(rate.turn) < 0.01) return;
      map.current?.nudge({ dx, dy, scale: Math.exp(-rate.zoom * ZOOM * dt), turn: rate.turn * TURN * dt });
    };
    raf = requestAnimationFrame(glide);

    // The mouse, touch and keyboard always win: the hand waits until they have been quiet for a moment.
    const rest = (e: Event) => {
      if (!e.isTrusted || (e.type === "pointermove" && !(e as PointerEvent).buttons)) return;
      restUntil = performance.now() + 1500;
      control.release().forEach(act);
      held = null; pan.x = pan.y = fling.x = fling.y = rate.zoom = rate.turn = want.zoom = want.turn = 0;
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
    : view.status === "searching" ? (dark ? "handDark" : "handSearching") : NAMES[view.pose];
  return (
    <>
      <button className={`glass hand-toggle${running ? " on" : ""}`} data-nohand onClick={toggle} aria-pressed={running} aria-label={label} title={label}><HandIcon /><span><T k={running ? "handOffShort" : "handOn"} /></span></button>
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
        <section className="glass hand-guide" aria-label={t(lang, "handGuide")}>
          <h2><T k="handGuide" /></h2>
          <ul>
            {GUIDE.map(([pose, name, what]) => (
              <li key={name} className={view.status === "ready" && view.pose === pose ? "now" : undefined}>
                <PoseIcon pose={pose} /><div><b><T k={name} /></b><span><T k={what} /></span></div>
              </li>
            ))}
          </ul>
          <p className="muted"><T k="handPrivacy" /></p>
          <button className="primary" onClick={() => showGuide(false)}><T k="handBegin" /></button>
        </section>
      )}
      {running && <><div ref={frame} className="hand-frame" hidden aria-hidden /><canvas ref={glow} className="hand-magic" aria-hidden /></>}
    </>
  );
}
