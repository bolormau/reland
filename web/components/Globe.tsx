"use client";
import type * as CesiumNS from "cesium";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import DotCard from "./DotCard";
import { T } from "./T";
import { createOverlay, type Overlay } from "./overlay";
import type { AiPoints, Area } from "./types";

declare global {
  interface Window { Cesium?: typeof CesiumNS; CESIUM_BASE_URL?: string }
}

function loadCesium(): Promise<typeof CesiumNS> {
  if (window.Cesium) return Promise.resolve(window.Cesium);
  window.CESIUM_BASE_URL = "/cesium";
  if (!document.getElementById("cesium-css")) {
    const css = Object.assign(document.createElement("link"), { id: "cesium-css", rel: "stylesheet", href: "/cesium/Widgets/widgets.css" });
    document.head.append(css);
  }
  return new Promise((resolve, reject) => {
    let script = document.getElementById("cesium-js") as HTMLScriptElement | null;
    if (!script) {
      script = Object.assign(document.createElement("script"), { id: "cesium-js", src: "/cesium/Cesium.js" });
      document.head.append(script);
    }
    script.addEventListener("load", () => resolve(window.Cesium!));
    script.addEventListener("error", () => reject(new Error("Cesium failed to load")));
  });
}

const REGION: [number, number, number, number] = [99.2, 41.6, 107.9, 45.2];
/** Cesium's field of view is vertical on a portrait screen, so the wide region needs more distance to fit across a phone. */
const portrait = (v: CesiumNS.Viewer) => Math.max(1, (0.8 * v.canvas.clientHeight) / v.canvas.clientWidth);

/** Before/after: a frame cut by a line, the left half shaded, with a handle on the line. */
export const SplitIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden>
    <rect x="2" y="3.5" width="16" height="13" rx="3" stroke="currentColor" strokeWidth="1.6" />
    <path d="M5 3.5h5v13H5a3 3 0 01-3-3v-7a3 3 0 013-3z" fill="currentColor" fillOpacity="0.35" />
    <path d="M10 1.5v17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="10" cy="10" r="2.6" fill="currentColor" />
  </svg>
);
export const Icon = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

/** What hand control can do with the map. Positions are in page pixels. */
export type MapHandle = {
  nudge: (by: { dx: number; dy: number; scale: number; turn: number }) => void; // drag in pixels, distance factor, degrees
  at: (x: number, y: number) => string | null; // a name for the mine or AI dot that a press would hit
  press: (x: number, y: number) => void;
  splitX: () => number | null;
  setSplit: (x: number) => void;
};
/** Hand control cannot carry the map further away than this: west, south, east, north. */
const AROUND_REGION = [96, 40, 111, 47] as const;

type Props = {
  handle?: React.Ref<MapHandle>;
  areas: Area[]; selectedId: string | null; onSelect: (id: string | null) => void;
  onFocusArea: (id: string) => void; // the user moved the map onto another area
  year: number | null; // null = the sharpest photo available
  ai: AiPoints | null; // the model result for each point, shown in the AI view
  aiYear: number;
  change: boolean; // show what happened to each point instead of one year
  boxes: Record<string, [number, number, number, number]>; // where each yearly image sits
  onYearLoaded: (year: number | null) => void;
  onYearFailed: () => void;
  compare: boolean; // 2019 left of a draggable line, 2025 right of it
  onCompare: (on: boolean) => void;
};
const PAIR = [2019, 2025] as const;

export default function Globe({ handle, areas, selectedId, onSelect, onFocusArea, year, ai, aiYear, change, boxes, onYearLoaded, onYearFailed, compare, onCompare }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const viewer = useRef<CesiumNS.Viewer | null>(null);
  const overlay = useRef<Overlay | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const placed = useRef(false);
  const flying = useRef(false);
  const inPlace = useRef<string | null>(null); // selected by moving the map, so the camera must stay where it is
  const now = useRef({ selectedId, onFocusArea });
  useEffect(() => { now.current = { selectedId, onFocusArea }; });
  const yearLayer = useRef<CesiumNS.ImageryLayer | null>(null);
  const [flat, setFlat] = useState(false);
  const pair = useRef<CesiumNS.ImageryLayer[]>([]);
  const [split, setSplit] = useState(0.5);
  const [pairReady, setPairReady] = useState(false);
  const [hint, setHint] = useState(false);
  const anim = useRef(0);
  /** Moves the split line with an ease-out, like a wipe. Instant with reduced motion. */
  function sweep(from: number, to: number, ms = 1100) {
    cancelAnimationFrame(anim.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setSplit(to);
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 4);
      setSplit(from + (to - from) * e);
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }
  const [heading, setHeading] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const lang = useLang();

  useEffect(() => {
    let cancelled = false;
    let v: CesiumNS.Viewer | null = null;
    (async () => {
      const C = await loadCesium();
      if (cancelled || !box.current || !canvas.current) return;
      v = new C.Viewer(box.current, {
        baseLayer: new C.ImageryLayer(new C.UrlTemplateImageryProvider({
          url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          maximumLevel: 17, // level 18 is missing at most of our mines and shows grey tiles
          credit: "Imagery © Esri, Vantor, Earthstar Geographics",
        })),
        animation: false, timeline: false, geocoder: false, homeButton: false, sceneModePicker: false,
        baseLayerPicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
        skyBox: false, skyAtmosphere: false, msaaSamples: 2,
        // Draw at the screen's real resolution. Cesium's default is half of it on Retina screens.
        useBrowserRecommendedResolution: false,
      });
      viewer.current = v;
      // 1.5x is sharp on Retina screens and clearly faster than 2x. The atmosphere effect halved the frame rate.
      const ratio = window.devicePixelRatio || 1;
      v.resolutionScale = Math.min(1, 1.5 / ratio);
      v.scene.globe.maximumScreenSpaceError = ratio > 1 ? 1.33 : 2;
      v.scene.globe.showGroundAtmosphere = false;
      v.scene.fog.enabled = false;
      v.scene.screenSpaceCameraController.minimumZoomDistance = 500;
      v.scene.screenSpaceCameraController.maximumZoomDistance = 2_500_000;
      C.ArcGISTiledElevationTerrainProvider.fromUrl("https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer")
        .then((t) => { if (!cancelled && v) v.terrainProvider = t; })
        .catch(() => { /* The map still works without hills. */ });
      v.camera.percentageChanged = 0.02;
      v.camera.changed.addEventListener(() => { if (v) setHeading(C.Math.toDegrees(v.camera.heading)); });
      // Place names, an idea from Шүрэнцэцэг's first prototype.
      v.imageryLayers.addImageryProvider(new C.UrlTemplateImageryProvider({
        url: "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        maximumLevel: 18, credit: "Place names © Esri",
      }));
      v.scene.backgroundColor = C.Color.fromCssColorString("#1c1c1e");
      v.scene.globe.baseColor = C.Color.fromCssColorString("#3a3632");
      v.screenSpaceEventHandler.removeInputAction(C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

      const geo = await fetch("/data/mines.geojson").then((r) => r.json());
      if (cancelled) return;
      const o = createOverlay(C, v, canvas.current!, areas, geo.features);
      overlay.current = o;
      v.screenSpaceEventHandler.setInputAction((e: { position: CesiumNS.Cartesian2 }) => {
        const hit = o.hit(e.position.x, e.position.y);
        setPicked(hit?.dot ?? null);
        if (hit?.area) onSelect(hit.area);
      }, C.ScreenSpaceEventType.LEFT_CLICK);
      v.screenSpaceEventHandler.setInputAction((e: { endPosition: CesiumNS.Cartesian2 }) => {
        v!.canvas.style.cursor = o.hit(e.endPosition.x, e.endPosition.y) ? "pointer" : "grab";
      }, C.ScreenSpaceEventType.MOUSE_MOVE);
      // When the map stops, the card shows the area in the middle of the screen.
      v.camera.moveEnd.addEventListener(() => {
        if (!v || v.isDestroyed() || flying.current || !placed.current) return;
        const ray = v.camera.getPickRay(new C.Cartesian2(v.canvas.clientWidth / 2, v.canvas.clientHeight / 2));
        const ground = ray && v.scene.globe.pick(ray, v.scene);
        if (!ground) return;
        const { longitude, latitude } = C.Cartographic.fromCartesian(ground);
        const lon = C.Math.toDegrees(longitude), lat = C.Math.toDegrees(latitude), range = C.Cartesian3.distance(v.camera.positionWC, ground);
        const here = areas.filter(({ bbox: [w, s, e, n] }) => lon >= w && lon <= e && lat >= s && lat <= n);
        const { selectedId: current, onFocusArea: focus } = now.current;
        if (!here.length || here.some((a) => a.id === current)) return;
        const size = (a: Area) => C.BoundingSphere.fromRectangle3D(C.Rectangle.fromDegrees(...a.bbox)).radius;
        const a = here.reduce((x, y) => (size(y) < size(x) ? y : x));
        if (range > Math.max(size(a) * 6, 9_000)) return; // still too far away to be looking at it
        inPlace.current = a.id;
        focus(a.id);
      });
      setState("ready");
    })().catch((e) => { console.error(e); if (!cancelled) setState("error"); });
    return () => { cancelled = true; viewer.current = null; overlay.current = null; yearLayer.current = null; placed.current = false; flying.current = false; v?.destroy(); };
  }, [areas, onSelect]);

  useEffect(() => {
    const v = viewer.current, C = window.Cesium;
    if (state !== "ready" || !v || !C) return;
    const stay = selectedId !== null && inPlace.current === selectedId;
    inPlace.current = null;
    if (stay) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = areas.find((x) => x.id === selectedId);
    const [w, s, e, n] = a ? a.bbox : REGION;
    const sphere = C.BoundingSphere.fromRectangle3D(C.Rectangle.fromDegrees(w, s, e, n));
    const range = a ? Math.max(sphere.radius * 3.2, 5_000) : sphere.radius * 2.6 * portrait(v);
    const offset = new C.HeadingPitchRange(0, C.Math.toRadians(flat ? -90 : a ? -55 : -80), range);
    if (!placed.current || reduce) {
      // The first view is set at once. A flight from Cesium's default position can end up in the wrong place.
      v.camera.cancelFlight();
      v.camera.viewBoundingSphere(sphere, offset);
      v.camera.lookAtTransform(C.Matrix4.IDENTITY);
      placed.current = true;
    } else {
      const landed = () => { flying.current = false; };
      v.camera.flyToBoundingSphere(sphere, { duration: a ? 1.6 : 1.2, offset, complete: landed, cancel: landed });
      flying.current = true; // after the call, because it cancels an earlier flight first
    }
    // The 2D/3D button moves the camera by itself, so it is not a reason to fly again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, state, areas]);

  useEffect(() => { overlay.current?.select(selectedId); setPicked(null); }, [selectedId, state]);
  useEffect(() => { overlay.current?.showPoints(ai, aiYear, change); if (!ai) setPicked(null); }, [ai, aiYear, change, state]);
  useEffect(() => { overlay.current?.pin(picked, card.current); }, [picked, state]);

  // Yearly Sentinel-2 images, saved in the app. The old year stays underneath until the new one is ready, so the map never flashes.
  useEffect(() => {
    const v = viewer.current, C = window.Cesium;
    if (state !== "ready" || !v || !C) return;
    const swap = (next: CesiumNS.ImageryLayer | null) => {
      if (yearLayer.current) v.imageryLayers.remove(yearLayer.current);
      yearLayer.current = next;
    };
    const box = selectedId && boxes[selectedId];
    if (year === null || !box) { swap(null); onYearLoaded(null); return; }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    C.SingleTileImageryProvider.fromUrl(`/data/years/${selectedId}-${year}.webp`, { rectangle: C.Rectangle.fromDegrees(...box) })
      .then((provider) => {
        if (cancelled || v.isDestroyed()) return;
        const layer = new C.ImageryLayer(provider);
        v.imageryLayers.add(layer, v.imageryLayers.length - 1); // below the place names
        const old = yearLayer.current;
        yearLayer.current = layer;
        timer = setTimeout(() => onYearLoaded(year), 350);
        if (old) setTimeout(() => { if (!v.isDestroyed()) v.imageryLayers.remove(old); }, 350);
      })
      .catch(() => { if (!cancelled) onYearFailed(); });
    return () => { cancelled = true; clearTimeout(timer); };
  }, [year, selectedId, state, boxes, onYearLoaded, onYearFailed]);

  // Before/after: Cesium draws the 2019 image left of scene.splitPosition and the 2025 image right of it.
  useEffect(() => {
    const v = viewer.current, C = window.Cesium;
    if (state !== "ready" || !v || !C) return;
    const clear = () => { if (!v.isDestroyed()) pair.current.forEach((l) => v.imageryLayers.remove(l)); pair.current = []; setPairReady(false); };
    const b = selectedId && boxes[selectedId];
    if (!compare || !b) { clear(); return; }
    let cancelled = false;
    Promise.all(PAIR.map((y) => C.SingleTileImageryProvider.fromUrl(`/data/years/${selectedId}-${y}.webp`, { rectangle: C.Rectangle.fromDegrees(...b) })))
      .then((providers) => {
        if (cancelled || v.isDestroyed()) return;
        clear();
        v.scene.splitPosition = 0.995; // start with 2019 everywhere, then wipe 2025 in from the right
        setSplit(0.995);
        pair.current = providers.map((p, i) => {
          const layer = new C.ImageryLayer(p);
          layer.splitDirection = i === 0 ? C.SplitDirection.LEFT : C.SplitDirection.RIGHT;
          v.imageryLayers.add(layer, v.imageryLayers.length - 1); // below the place names
          return layer;
        });
        setPairReady(true);
        setHint(true);
        sweep(0.995, 0.5);
      })
      .catch(() => { if (!cancelled) onCompare(false); });
    return () => { cancelled = true; clear(); };
  }, [compare, selectedId, state, boxes, onCompare]);
  useEffect(() => { const v = viewer.current; if (v && !v.isDestroyed()) v.scene.splitPosition = split; }, [split, state, pairReady]);
  // Comparing reads best from straight above, so the camera eases into a top view.
  useEffect(() => {
    if (!compare || state !== "ready") return;
    orbit({ pitch: -Math.PI / 2 });
    setFlat(true);
  }, [compare, state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!hint) return; const t = setTimeout(() => setHint(false), 4000); return () => clearTimeout(t); }, [hint]);

  /** Drags the split line; the map under the rest of the screen keeps working. */
  function drag(e: React.PointerEvent<HTMLElement>) {
    cancelAnimationFrame(anim.current);
    setHint(false);
    const el = e.currentTarget, rect = box.current!.getBoundingClientRect();
    el.setPointerCapture(e.pointerId);
    const move = (x: number) => setSplit(Math.min(0.98, Math.max(0.02, (x - rect.left) / rect.width)));
    move(e.clientX);
    const onMove = (ev: PointerEvent) => move(ev.clientX);
    const stop = () => { el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerup", stop); el.removeEventListener("pointercancel", stop); };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", stop);
    el.addEventListener("pointercancel", stop);
  }

  // Hand control. The view is kept here while the hand moves, so small errors do not add up into a drift.
  const rig = useRef<{ lon: number; lat: number; range: number; heading: number; pitch: number; height: number; heightAt: number; t: number } | null>(null);
  useImperativeHandle(handle, () => {
    const local = (x: number, y: number) => { const r = box.current!.getBoundingClientRect(); return [x - r.left, y - r.top] as const; };
    return {
      nudge({ dx, dy, scale, turn }) {
        const v = viewer.current, C = window.Cesium;
        if (!v || !C || v.isDestroyed() || flying.current || !placed.current) return;
        const t = performance.now(), camera = v.camera;
        if (!rig.current || t - rig.current.t > 200) {
          camera.cancelFlight();
          const ray = camera.getPickRay(new C.Cartesian2(v.canvas.clientWidth / 2, v.canvas.clientHeight / 2));
          const ground = ray && v.scene.globe.pick(ray, v.scene);
          if (!ground) return;
          const c = C.Cartographic.fromCartesian(ground);
          // Straight down has no heading to turn, so the hand works a hair's breadth away from it.
          rig.current = { lon: c.longitude, lat: c.latitude, range: C.Cartesian3.distance(camera.positionWC, ground), heading: camera.heading, pitch: Math.max(camera.pitch, C.Math.toRadians(-89.9)), height: c.height, heightAt: t, t };
        }
        const g = rig.current, limit = v.scene.screenSpaceCameraController, rad = C.Math.toRadians;
        g.t = t;
        const metres = (2 * g.range * Math.tan((camera.frustum as CesiumNS.PerspectiveFrustum).fovy! / 2)) / v.canvas.clientHeight;
        const right = -dx * metres, ahead = (dy * metres) / Math.max(0.35, Math.sin(-g.pitch)), sin = Math.sin(g.heading), cos = Math.cos(g.heading);
        const R = C.Ellipsoid.WGS84.maximumRadius, [w, s, e, n] = AROUND_REGION;
        g.lon = C.Math.clamp(g.lon + (right * cos + ahead * sin) / (R * Math.cos(g.lat)), rad(w), rad(e));
        g.lat = C.Math.clamp(g.lat + (ahead * cos - right * sin) / R, rad(s), rad(n));
        g.range = C.Math.clamp(g.range * scale, limit.minimumZoomDistance, limit.maximumZoomDistance);
        g.heading += rad(turn);
        // A height lookup is slow, so a few a second are enough. The view eases to the new height, without a step.
        if (t - g.heightAt > 250) { g.heightAt = t; g.height += ((v.scene.globe.getHeight(new C.Cartographic(g.lon, g.lat)) ?? g.height) - g.height) * 0.5; }
        camera.lookAt(C.Cartesian3.fromRadians(g.lon, g.lat, g.height), new C.HeadingPitchRange(g.heading, g.pitch, g.range));
        camera.lookAtTransform(C.Matrix4.IDENTITY);
      },
      at(x, y) { const hit = overlay.current?.hit(...local(x, y)); return hit ? hit.area ?? `dot-${hit.dot}` : null; },
      press(x, y) { const hit = overlay.current?.hit(...local(x, y)); if (!hit) return; setPicked(hit.dot ?? null); if (hit.area) onSelect(hit.area); },
      splitX() { const r = box.current?.getBoundingClientRect(); return compare && pairReady && r ? r.left + split * r.width : null; },
      setSplit(x) { const r = box.current?.getBoundingClientRect(); if (!r) return; cancelAnimationFrame(anim.current); setHint(false); setSplit(Math.min(0.98, Math.max(0.02, (x - r.left) / r.width))); },
    };
  }, [onSelect, compare, pairReady, split]);

  /** Turns or tilts the camera around the point in the middle of the screen. */
  function orbit(next: { heading?: number; pitch?: number; scale?: number }) {
    const v = viewer.current, C = window.Cesium;
    if (!v || !C) return;
    const mid = new C.Cartesian2(v.canvas.clientWidth / 2, v.canvas.clientHeight / 2);
    const ray = v.camera.getPickRay(mid);
    const target = ray && v.scene.globe.pick(ray, v.scene);
    if (!target) return;
    const range = C.Cartesian3.distance(v.camera.position, target) * (next.scale ?? 1);
    const limit = v.scene.screenSpaceCameraController;
    v.camera.flyToBoundingSphere(new C.BoundingSphere(target, 0), {
      duration: 0.45,
      offset: new C.HeadingPitchRange(next.heading ?? v.camera.heading, next.pitch ?? v.camera.pitch,
        Math.min(Math.max(range, limit.minimumZoomDistance), limit.maximumZoomDistance)),
    });
  }
  function home() {
    const v = viewer.current, C = window.Cesium;
    if (!v || !C) return;
    onSelect(null);
    const sphere = C.BoundingSphere.fromRectangle3D(C.Rectangle.fromDegrees(...REGION));
    v.camera.flyToBoundingSphere(sphere, { duration: 1.2, offset: new C.HeadingPitchRange(0, C.Math.toRadians(flat ? -90 : -80), sphere.radius * 2.6 * portrait(v)) });
  }

  return (
    <div className="globe">
      <div ref={box} className="globe-canvas" />
      <canvas ref={canvas} className="overlay" aria-hidden />
      <div ref={card} className="dot-anchor">
        {ai && picked !== null && selectedId && <DotCard key={`${picked}-${aiYear}`} id={selectedId} ai={ai} index={picked} year={aiYear} onClose={() => setPicked(null)} />}
      </div>
      {compare && pairReady && (
        <div className="map-split" style={{ left: `${split * 100}%` }}>
          <span className="compare-tag left">{PAIR[0]}</span>
          <span className="compare-tag right">{PAIR[1]}</span>
          {hint && <span className="split-hint" aria-hidden><T k="dragHint" /></span>}
          <button className={`map-split-handle${hint ? " hinting" : ""}`} role="slider" aria-label={t(lang, "compareAria")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(split * 100)}
            onPointerDown={drag}
            onKeyDown={(e) => { const d = e.key === "ArrowLeft" ? -0.05 : e.key === "ArrowRight" ? 0.05 : 0; if (d) { e.preventDefault(); setSplit((s) => Math.min(0.98, Math.max(0.02, s + d))); } }}>
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M8 6l-5 5 5 5M14 6l5 5-5 5" /></svg>
          </button>
        </div>
      )}
      <div className="map-tools">
        <div className="glass tool-group">
          <button onClick={() => orbit({ scale: 0.5 })} aria-label={t(lang, "zoomIn")} title={t(lang, "zoomIn")}><Icon d="M9 3v12M3 9h12" /></button>
          <button onClick={() => orbit({ scale: 2 })} aria-label={t(lang, "zoomOut")} title={t(lang, "zoomOut")}><Icon d="M3 9h12" /></button>
        </div>
        <div className="glass tool-group">
          <button onClick={() => { orbit({ pitch: ((flat ? -50 : -90) * Math.PI) / 180 }); setFlat(!flat); }} title={t(lang, flat ? "view3d" : "viewTop")} aria-label={t(lang, flat ? "view3d" : "viewTop")}>{flat ? "3D" : "2D"}</button>
          <button onClick={() => orbit({ heading: 0 })} aria-label={t(lang, "north")} title={t(lang, "north")}>
            <span style={{ display: "grid", transform: `rotate(${-heading}deg)` }}><Icon d="M9 2l4 13-4-3-4 3z" /></span>
          </button>
          <button onClick={home} aria-label={t(lang, "home")} title={t(lang, "home")}><Icon d="M3 7V3h4M11 3h4v4M15 11v4h-4M7 15H3v-4" /></button>
        </div>
      </div>
      {state !== "ready" && (
        <p className="map-status" role="status">{t(lang, state === "loading" ? "mapLoading" : "mapFailed")}</p>
      )}
    </div>
  );
}
