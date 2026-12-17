// Finds hands in camera pictures, away from the main thread, so the map stays smooth.
// Pictures come in from the page and only numbers (landmarks) go back. Nothing is stored.

// The library reports usage numbers to Google. We do not need that, so this worker may only talk to our own site.
// The Content-Security-Policy in next.config.ts blocks it a second time, in the browser itself.
const load = self.fetch.bind(self);
self.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), self.location.href);
  return url.origin === self.location.origin ? load(input, init) : Promise.resolve(new Response(null, { status: 204 }));
};

// Two finders. "choose" looks for two hands, so the app can pick the presenter. That searches the whole picture every time.
// "follow" keeps one known hand, with the rest of the picture blacked out. It is nearly twice as fast, and nobody else can get in.
let choose = null, follow = null, canvas = null, pen = null;
function only(picture, { x, y, r }) {
  canvas ??= new OffscreenCanvas(picture.width, picture.height);
  if (canvas.width !== picture.width || canvas.height !== picture.height) { canvas.width = picture.width; canvas.height = picture.height; }
  pen ??= canvas.getContext("2d");
  const w = picture.width, h = picture.height, half = r * h, left = (1 - x) * w - half, top = y * h - half; // x comes mirrored
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.beginPath(); pen.rect(left, top, 2 * half, 2 * half); pen.clip();
  pen.drawImage(picture, 0, 0);
  pen.restore();
  return canvas;
}
self.onmessage = async ({ data }) => {
  if (data.type === "start") {
    try {
      const { FilesetResolver, HandLandmarker } = await import(`${data.lib}/vision_bundle.mjs`);
      const files = await FilesetResolver.forVisionTasks(`${self.location.origin}${data.lib}/wasm`, true);
      const { default: loader } = await import(files.wasmLoaderPath);
      const make = (numHands, sure) => (self.ModuleFactory = loader, HandLandmarker).createFromOptions(files, { // the library clears the loader after each use
        baseOptions: { modelAssetPath: data.model, delegate: "CPU" }, // the graphics card is busy with the map, and was slower in our test
        runningMode: "VIDEO", numHands, minHandDetectionConfidence: sure, minHandPresenceConfidence: sure, minTrackingConfidence: sure,
      });
      // A hand with its edge to the camera is hard to see. At 0.4 it was found in 48 of 72 test pictures, at 0.6 in 25.
      // The known hand may be that uncertain. A new one must be clearer, so the background is not taken for a hand.
      choose = await make(2, 0.5);
      follow = await make(1, 0.4);
      self.postMessage({ type: "ready" });
    } catch (e) {
      self.postMessage({ type: "failed", message: String(e?.message ?? e) });
    }
    return;
  }
  const { picture, t, near } = data;
  try {
    const began = performance.now();
    const { landmarks, worldLandmarks } = near ? follow.detectForVideo(only(picture, near), t) : choose.detectForVideo(picture, t);
    // Mirrored here, so that the rest of the app thinks in screen directions.
    const points = (list) => list.map(({ x, y, z }) => ({ x: 1 - x, y, z }));
    const metres = (list) => list.map(({ x, y, z }) => ({ x: -x, y, z }));
    self.postMessage({ type: "hands", t, ms: performance.now() - began, hands: landmarks.map((l, i) => ({ points: points(l), world: metres(worldLandmarks[i] ?? []) })) });
  } catch (e) {
    self.postMessage({ type: "failed", message: String(e?.message ?? e) });
  } finally {
    picture.close();
  }
};
