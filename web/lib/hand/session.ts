import type { Hand } from "./gesture";

/** Must match the installed @mediapipe/tasks-vision version (a test checks it). */
const LIB = "/hand/v1.4.0";
const MODEL = "/hand/hand_landmarker.task";
const TRIES = 3; // new hand finders in a row before we give up
const MIN_GAP = 30; // ms between pictures, so at most about 30 a second, like the camera

export type Problem = "denied" | "noCamera" | "busy" | "unsupported" | "failed" | "offline" | "ended";
export type Session = { stop: () => void };
/** The place of the followed hand: the next picture is searched only there. r is a share of the picture height. */
export type Near = { x: number; y: number; r: number } | null;
type Options = {
  video: HTMLVideoElement;
  onReady: () => void;
  onHands: (hands: Hand[], t: number, aspect: number, ms: number) => Near;
  onLight: (dark: boolean) => void;
  onProblem: (p: Problem) => void;
};

/** What went wrong with the camera, in words the app can explain. */
export function cameraProblem(e: unknown): Problem {
  const name = (e as { name?: string } | null)?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "noCamera";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return "unsupported";
}
export const supported = () =>
  window.isSecureContext && !!navigator.mediaDevices?.getUserMedia && typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof WebAssembly !== "undefined" && typeof createImageBitmap !== "undefined";

/** Starts the camera and the hand finder. Both stop with stop(), and after any problem. */
export function startSession({ video, onReady, onHands, onLight, onProblem }: Options): Session {
  let over = false, stream: MediaStream | null = null, worker: Worker | null = null;
  let near: Near = null, ready = false, waiting = 0, last = 0, stuck = 0, asked = 0, tries = 0, good = 0, frame = 0, watch: ReturnType<typeof setInterval> | undefined;

  function stop() {
    over = true;
    cancelAnimationFrame(frame);
    clearInterval(watch);
    worker?.terminate();
    stream?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  }
  const fail = (p: Problem) => { if (!over) { stop(); onProblem(p); } };

  function loop() {
    if (over) return;
    frame = requestAnimationFrame(loop);
    look();
  }
  async function look() {
    const t = Math.max(performance.now(), last + 1); // the finder stops for good when two pictures have the same time
    // One picture at a time: a slow computer gets fewer pictures, never a queue.
    if (!ready || waiting || t - last < MIN_GAP || video.readyState < 2 || !video.videoWidth) return;
    waiting = last = t;
    try {
      const picture = await createImageBitmap(video);
      if (over) return picture.close();
      if (!ready) { waiting = 0; return picture.close(); } // a new finder is on its way
      worker!.postMessage({ type: "picture", picture, t, near }, [picture]);
    } catch { waiting = 0; } // the camera had no picture yet
  }

  function watchLight() {
    const small = Object.assign(document.createElement("canvas"), { width: 32, height: 18 });
    const g = small.getContext("2d", { willReadFrequently: true });
    watch = setInterval(() => {
      // Counted in ticks, not on the clock: a laptop that slept, or a hidden page, is not a finder that hangs.
      stuck = (ready ? waiting && waiting === asked : true) && !document.hidden ? stuck + 1 : 0; // still the same picture
      asked = waiting;
      if (stuck > (ready ? 8 : 40)) return again("no answer");
      if (!g || video.readyState < 2) return;
      g.drawImage(video, 0, 0, 32, 18);
      const d = g.getImageData(0, 0, 32, 18).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      onLight(sum / (d.length / 4) < 40);
    }, 1000);
  }

  /** One wrong answer must not end a demo: start a new finder, with the camera still on. */
  async function again(why: string) {
    if (over) return;
    console.warn("Hand control starts again:", why);
    worker?.terminate();
    ready = false; waiting = stuck = good = 0; near = null;
    if (++tries <= TRIES) { await new Promise((ok) => setTimeout(ok, 300 * tries)); return find(); }
    // Is the site itself gone, or only the finder?
    fail(await fetch("/hand/worker.mjs", { cache: "no-store" }).then((r) => r.ok, () => false) ? "failed" : "offline");
  }
  function find() {
    if (over) return;
    const mine = (worker = new Worker("/hand/worker.mjs", { type: "module" }));
    mine.onerror = () => { if (mine === worker) again("the worker did not load"); };
    mine.onmessage = ({ data }) => {
      if (over || mine !== worker) return;
      if (data.type === "failed") return again(data.message);
      if (data.type === "ready") { ready = true; stuck = 0; return onReady(); }
      waiting = 0;
      if (++good > 100) tries = 0; // it works again
      near = onHands(data.hands, data.t, video.videoWidth / video.videoHeight || 16 / 9, data.ms);
      look(); // the next picture at once, without waiting for the screen
    };
    mine.postMessage({ type: "start", lib: LIB, model: MODEL });
  }

  (async () => {
    if (!supported()) return fail("unsupported");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 }, facingMode: "user" } });
      if (over) return s.getTracks().forEach((track) => track.stop()); // switched off while the browser was asking
      stream = s;
      s.getVideoTracks()[0]?.addEventListener("ended", () => fail("ended"));
      video.srcObject = s;
      video.play().catch(() => { /* Stopped before it could play. */ });
    } catch (e) { return fail(cameraProblem(e)); }
    try {
      find();
      watchLight();
      loop();
    } catch (e) { console.error(e); fail("failed"); }
  })();
  return { stop };
}
