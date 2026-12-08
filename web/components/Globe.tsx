"use client";
import type * as CesiumNS from "cesium";
import { useEffect, useRef, useState } from "react";
import { rank, title, type Area } from "./types";

declare global {
  interface Window { Cesium?: typeof CesiumNS; CESIUM_BASE_URL?: string }
}

const INK = "#1c1c1e";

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

/** A map dot, drawn at 3x so it stays sharp. The top 10 carry their rank. */
function dot(n: number | null) {
  const c = document.createElement("canvas");
  c.width = c.height = n ? 72 : 36;
  const x = c.getContext("2d")!, r = c.width / 2;
  x.beginPath(); x.arc(r, r, r - 3, 0, 2 * Math.PI);
  x.fillStyle = INK; x.fill();
  x.lineWidth = 4; x.strokeStyle = "#fff"; x.stroke();
  if (n) {
    x.fillStyle = "#fff"; x.font = "600 36px -apple-system, BlinkMacSystemFont, sans-serif";
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(n), r, r + 2);
  }
  return c;
}

type Props = { areas: Area[]; selectedId: string | null; onSelect: (id: string | null) => void };

export default function Globe({ areas, selectedId, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const viewer = useRef<CesiumNS.Viewer | null>(null);
  const placed = useRef(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;
    let v: CesiumNS.Viewer | null = null;
    (async () => {
      const C = await loadCesium();
      if (cancelled || !box.current) return;
      v = new C.Viewer(box.current, {
        baseLayer: new C.ImageryLayer(new C.UrlTemplateImageryProvider({
          url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          maximumLevel: 18, credit: "Imagery © Esri, Maxar, Earthstar Geographics",
        })),
        animation: false, timeline: false, geocoder: false, homeButton: false, sceneModePicker: false,
        baseLayerPicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
        skyBox: false, skyAtmosphere: false,
      });
      viewer.current = v;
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
      const toPositions = (ring: number[][]) => C.Cartesian3.fromDegreesArray(ring.flatMap(([x, y]) => [x, y]));
      for (const f of geo.features) {
        const polys: number[][][][] = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
        for (const [outer, ...holes] of polys) {
          v.entities.add({
            properties: { areaId: f.properties.id },
            polygon: { hierarchy: new C.PolygonHierarchy(toPositions(outer), holes.map((h) => new C.PolygonHierarchy(toPositions(h)))), material: C.Color.WHITE.withAlpha(0.12) },
            // A white line with a dark edge stays visible on both sand and coal.
            polyline: { positions: toPositions(outer), width: 4.5, clampToGround: true, material: new C.PolylineOutlineMaterialProperty({ color: C.Color.WHITE, outlineColor: C.Color.fromCssColorString(INK), outlineWidth: 1.5 }) },
          });
        }
      }
      // Seen from far away the borders are too small, so each area also has a dot.
      for (const a of areas) {
        const top = rank(a) <= 10;
        v.entities.add({
          id: `dot-${a.id}`, name: title(a), properties: { areaId: a.id },
          position: C.Cartesian3.fromDegrees(a.lon, a.lat),
          billboard: {
            image: dot(top ? rank(a) : null), width: top ? 24 : 12, height: top ? 24 : 12,
            eyeOffset: new C.Cartesian3(0, 0, rank(a) * 400), // higher ranks stay on top
            disableDepthTestDistance: Infinity, distanceDisplayCondition: new C.DistanceDisplayCondition(60_000),
          },
        });
      }
      const areaAt = (p: CesiumNS.Cartesian2) => v!.scene.pick(p)?.id?.properties?.areaId?.getValue() as string | undefined;
      v.screenSpaceEventHandler.setInputAction((e: { position: CesiumNS.Cartesian2 }) => onSelect(areaAt(e.position) ?? null), C.ScreenSpaceEventType.LEFT_CLICK);
      v.screenSpaceEventHandler.setInputAction((e: { endPosition: CesiumNS.Cartesian2 }) => {
        v!.canvas.style.cursor = areaAt(e.endPosition) ? "pointer" : "grab";
      }, C.ScreenSpaceEventType.MOUSE_MOVE);
      setState("ready");
    })().catch((e) => { console.error(e); if (!cancelled) setState("error"); });
    return () => { cancelled = true; viewer.current = null; placed.current = false; v?.destroy(); };
  }, [areas, onSelect]);

  useEffect(() => {
    const v = viewer.current, C = window.Cesium;
    if (state !== "ready" || !v || !C) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = areas.find((x) => x.id === selectedId);
    const [w, s, e, n] = a ? a.bbox : [99.2, 41.6, 107.9, 45.2];
    const sphere = C.BoundingSphere.fromRectangle3D(C.Rectangle.fromDegrees(w, s, e, n));
    const range = a ? Math.max(sphere.radius * 3.2, 5_000) : sphere.radius * 2.6;
    const offset = new C.HeadingPitchRange(0, C.Math.toRadians(a ? -55 : -80), range);
    if (!placed.current || reduce) {
      // The first view is set at once. A flight from Cesium's default position can end up in the wrong place.
      v.camera.cancelFlight();
      v.camera.viewBoundingSphere(sphere, offset);
      v.camera.lookAtTransform(C.Matrix4.IDENTITY);
      placed.current = true;
    } else {
      v.camera.flyToBoundingSphere(sphere, { duration: a ? 1.6 : 1.2, offset });
    }
  }, [selectedId, state, areas]);

  return (
    <div className="globe">
      <div ref={box} className="globe-canvas" />
      {state !== "ready" && (
        <p className="map-status" role="status">{state === "loading" ? "Газрын зургийг ачаалж байна" : "Газрын зураг ачаалсангүй. Хуудсаа дахин ачаална уу."}</p>
      )}
    </div>
  );
}
