"use client";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import { Icon, SplitIcon } from "./Globe";
import { T } from "./T";
import { MEASURED, measuredYear, type Area, type Photo } from "./types";

export type Mode = "photo" | "ai" | "change";
/** The stops of each view. null is the sharpest photo. The AI view has one stop per year the model was run for. */
export const stopsFor = (mode: Mode, aiYears: number[] = MEASURED): (number | null)[] =>
  mode === "photo" ? [2019, 2020, 2021, 2022, 2023, 2024, 2025, null] : mode === "ai" ? [...aiYears].sort((a, b) => a - b) : [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

type Props = {
  mode: Mode; stop: number | null; loading: boolean; playing: boolean; photo?: Photo; area: Area; aiYears: number[];
  onMode: (m: Mode) => void; onStop: (s: number | null) => void; onPlay: () => void;
  split?: boolean; // the map shows the 2019/2025 swipe, so no single year is selected
  onSplit?: () => void;
};

export default function Timeline({ mode, stop, loading, playing, photo, area, aiYears, onMode, onStop, onPlay, split = false, onSplit }: Props) {
  const stops = stopsFor(mode, aiYears), n = stops.length, at = Math.max(0, stops.indexOf(stop));
  const centre = (i: number) => `${((i + 0.5) / n) * 100}%`;
  const sharp = stop === null || stop === 2026;
  const measured = measuredYear(stop ?? 2026, aiYears);
  const measuredArea = area.model_area_km2?.[measured];
  const lang = useLang();
  return (
    <div className={`glass timeline${split ? " splitting" : ""}`}>
      {mode === "change" && stop !== null && (stop !== measured || measuredArea != null) && (
        <p className="replay" aria-live="polite">
          <b>{stop}</b>
          <span>{stop === measured ? <><T k="aiMeasured" /> <b>{measuredArea!.toFixed(1)} <T k="km2" /></b></> : <T k="replayNote" a={[stop, measured]} />}</span>
        </p>
      )}
      {onSplit && (
        <button className={`split-pill${split ? " on" : ""}`} onClick={onSplit} aria-pressed={split} aria-label={t(lang, split ? "compareOff" : "compareOn")}>
          <SplitIcon size={17} />
          <span>{split ? <T k="compareOff" /> : <T k="compareOn" />}</span>
        </button>
      )}
      <div className="timeline-row">
        <div className="switch" role="group" aria-label={t(lang, "view")}>
          <button aria-pressed={mode === "photo"} onClick={() => onMode("photo")}><T k="vPhoto" /></button>
          <button aria-pressed={mode === "ai"} onClick={() => onMode("ai")}><T k="vAi" /></button>
          {area.point_change && <button aria-pressed={mode === "change"} onClick={() => onMode("change")}><T k="vChange" /></button>}
        </div>
        <button className="play" onClick={onPlay} aria-label={t(lang, playing ? "stop" : "playYears")} title={t(lang, playing ? "stop" : "playYears")}>
          <Icon d={playing ? "M6 4v10M12 4v10" : "M6 3.5l8 5.5-8 5.5z"} />
        </button>
        <div className="track" role="group" aria-label={t(lang, "year")} style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
          <span className="rail" style={{ left: centre(0), right: centre(0) }} aria-hidden />
          <span className="rail done" style={{ left: centre(0), width: `${(at / n) * 100}%` }} aria-hidden />
          <span className={`thumb${loading ? " loading" : ""}`} style={{ left: centre(at) }} aria-hidden />
          {stops.map((s) => <button key={s ?? "sharp"} className={mode === "change" && s !== null && aiYears.includes(s) ? "measured" : undefined} aria-pressed={!split && s === stop} onClick={() => onStop(s)}>{s === null ? <><span className="y-full"><T k="sharpest" /></span><span className="y-short"><T k="sharpestShort" /></span></> : <><span className="y-full">{s}</span><span className="y-short" aria-hidden>’{String(s).slice(2)}</span></>}</button>)}
        </div>
      </div>
      <div className="legend">
        <ul className="legend-keys">
          <li><i className="sw"><i className="key-line" /></i><T k="border2019" /></li>
          {mode === "ai" && <><li><i className="sw"><i className="key-dot full" /></i><T k="aiMine" /></li><li><i className="sw"><i className="key-dot" /></i><T k="aiNotMine" /></li></>}
          {mode === "change" && <>
            <li><i className="sw"><i className="key-dot new" /></i><T k="kNew" /></li><li><i className="sw"><i className="key-dot stay" /></i><T k="kStay" /></li>
            <li><i className="sw"><i className="key-dot back" /></i><T k="kBack" /></li><li><i className="sw"><i className="key-plus" /></i><T k="kOnce" /></li>
          </>}
        </ul>
        <p className="legend-src">
          {mode === "ai" && <span className="hint"><T k="tapPoint" /> · </span>}
          {split && <T k="splitNote" />}
          {!split && sharp && photo && <T k="photoDate" a={[photo.date]} />}
          {!split && !sharp && <>Sentinel-2 · EOxCloudless by EOX (Copernicus {stop})</>}
        </p>
      </div>
    </div>
  );
}
