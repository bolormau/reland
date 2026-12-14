import type { ReactNode } from "react";
import { T } from "./T";

type Ring = number[][];
type Props = {
  id: string; year: number; box: [number, number, number, number]; rings: Ring[]; bbox: [number, number, number, number];
  /** Places to mark in red as new mine land, as [lon, lat]. */
  marks?: [number, number][];
  /** A short label in the corner, such as the measured growth. */
  badge?: ReactNode;
  caption?: boolean;
};

/** A yearly satellite image with the mapped 2019 border on it, cut to the area. */
export default function SiteImage({ id, year, box, rings, bbox, marks = [], badge, caption = true }: Props) {
  const [w, s, e, n] = box, k = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const X = (lon: number) => (lon - w) * k * 1000, Y = (lat: number) => (n - lat) * 1000;
  // A 4:3 window around the mine that stays inside the image.
  const W = X(e), H = Y(s), cx = X((bbox[0] + bbox[2]) / 2), cy = Y((bbox[1] + bbox[3]) / 2);
  const width = Math.min(W, (H * 4) / 3, 1.3 * Math.max(X(bbox[2]) - X(bbox[0]), ((Y(bbox[1]) - Y(bbox[3])) * 4) / 3)), height = width * 0.75;
  const left = Math.min(Math.max(0, cx - width / 2), W - width), top = Math.min(Math.max(0, cy - height / 2), H - height);
  const path = rings.map((r) => `M${r.map(([x, y]) => `${X(x).toFixed(2)} ${Y(y).toFixed(2)}`).join("L")}Z`).join("");
  const r = width / 90; // dot size relative to the window, so it reads the same at any zoom
  return (
    <figure>
      <svg viewBox={`${left} ${top} ${width} ${height}`} role="img" aria-label={`Sentinel-2, ${year}`}>
        <image href={`/data/years/${id}-${year}.webp`} width={W} height={H} preserveAspectRatio="none" />
        <path d={path} fill="none" stroke="#000" strokeOpacity="0.5" strokeWidth="3.5" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke="#fff" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        {marks.map(([lon, lat], i) => (
          <circle key={i} className="new-mark" cx={X(lon)} cy={Y(lat)} r={r} fill="#ff3b30" stroke="#fff" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {badge && <span className="img-badge">{badge}</span>}
      {caption && <figcaption><T k="yearLabel" a={[year]} /></figcaption>}
    </figure>
  );
}
