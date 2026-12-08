import { Icon } from "./Globe";
import { measuredYear, type Area, type Photo } from "./types";

export type Mode = "photo" | "ai" | "change";
/** null is the sharpest photo. The model was run for three years only. */
export const STOPS: Record<Mode, (number | null)[]> = { photo: [2019, 2020, 2021, 2022, 2023, 2024, 2025, null], ai: [2019, 2023, 2026], change: [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026] };

type Props = {
  mode: Mode; stop: number | null; loading: boolean; playing: boolean; photo?: Photo; area: Area;
  onMode: (m: Mode) => void; onStop: (s: number | null) => void; onPlay: () => void;
};

export default function Timeline({ mode, stop, loading, playing, photo, area, onMode, onStop, onPlay }: Props) {
  const stops = STOPS[mode], n = stops.length, at = Math.max(0, stops.indexOf(stop));
  const centre = (i: number) => `${((i + 0.5) / n) * 100}%`;
  const sharp = stop === null || stop === 2026;
  const measured = measuredYear(stop ?? 2026);
  return (
    <div className="glass timeline">
      {mode === "change" && stop !== null && area.model_area_km2 && (
        <p className="replay" aria-live="polite">
          <b>{stop}</b>
          <span>{stop === measured ? <>AI хэмжсэн талбай <b>{area.model_area_km2[measured].toFixed(1)} км²</b></> : `Зураг ${stop} оных, цэгүүд ${measured} оны хэмжилт`}</span>
        </p>
      )}
      <div className="timeline-row">
        <div className="switch" role="group" aria-label="Харагдац">
          <button aria-pressed={mode === "photo"} onClick={() => onMode("photo")}>Зураг</button>
          <button aria-pressed={mode === "ai"} onClick={() => onMode("ai")}>AI харах</button>
          {area.point_change && <button aria-pressed={mode === "change"} onClick={() => onMode("change")}>Өөрчлөлт</button>}
        </div>
        <button className="play" onClick={onPlay} aria-label={playing ? "Зогсоох" : "Жил жилээр тоглуулах"} title={playing ? "Зогсоох" : "Жил жилээр тоглуулах"}>
          <Icon d={playing ? "M6 4v10M12 4v10" : "M6 3.5l8 5.5-8 5.5z"} />
        </button>
        <div className="track" role="group" aria-label="Он" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
          <span className="rail" style={{ left: centre(0), right: centre(0) }} aria-hidden />
          <span className="rail done" style={{ left: centre(0), width: `${(at / n) * 100}%` }} aria-hidden />
          <span className={`thumb${loading ? " loading" : ""}`} style={{ left: centre(at) }} aria-hidden />
          {stops.map((s) => <button key={s ?? "sharp"} className={mode === "change" && s === measuredYear(s ?? 0) ? "measured" : undefined} aria-pressed={s === stop} onClick={() => onStop(s)}>{s ?? "Тод зураг"}</button>)}
        </div>
      </div>
      <p className="legend">
        <span><i className="key-line" />2019 оны хил</span>
        {mode === "ai" && <><span><i className="key-dot full" />AI: уурхай</span><span><i className="key-dot" />AI: уурхай биш</span><span>Цэг дээр дарж үзээрэй</span></>}
        {mode === "change" && <>
          <span><i className="key-dot stay" />Хөндөгдсөн хэвээр</span><span><i className="key-dot new" />Шинээр хөндөгдсөн</span>
          <span><i className="key-dot back" />Сэргэсэн байж болзошгүй</span><span><i className="key-plus" />Зөвхөн 2026 онд илэрсэн</span>
        </>}
        {sharp && photo && <span>Зураг: {photo.date}</span>}
        {!sharp && <span>Sentinel-2 · EOxCloudless by EOX (Copernicus {stop})</span>}
      </p>
    </div>
  );
}
