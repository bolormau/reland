"use client";
import Link from "next/link";
import { t } from "@/lib/i18n";
import { useLang, useNarrow } from "@/lib/prefs";
import CountUp from "./CountUp";
import Explain from "./Explain";
import { ExpertNote } from "./Expert";
import { Icon } from "./Globe";
import LandChange from "./LandChange";
import { Both, T } from "./T";
import Trend from "./Trend";
import { groupOf, km2, LAST, mainValue, rank, sizeNote, title, trendText, YEAR, type Area } from "./types";

type Props = {
  area: Area; onClose: () => void; comparing: boolean; onCompare: () => void; playing: boolean; onPlay: () => void;
  full: boolean; onFull: (full: boolean) => void; // phones only: folded sheet or full sheet
};

export default function AreaCard({ area, onClose, comparing, onCompare, playing, onPlay, full, onFull }: Props) {
  const lang = useLang();
  const narrow = useNarrow();
  const measured = area.change_status === "growth" || area.change_status === "decline";
  const group = groupOf(area);
  return (
    <aside className={`glass sidebar right${full ? " full" : ""}`} aria-label={title(area, lang)}>
      <header className="side-head">
        {/* On phones the header is a handle: it folds the sheet down to show the map and timeline, or opens it. */}
        {narrow ? (
          <button className="sheet-handle" onClick={() => onFull(!full)} aria-expanded={full} title={t(lang, full ? "collapse" : "expand")}>
            <h2>{title(area, lang)}</h2>
            <span className="peek-line"><b>{mainValue(area)} <T k="km2" /></b> · <T k={group.name} />{measured && <> · <T k="unconfirmed" /></>}</span>
          </button>
        ) : <div className="sheet-handle"><h2>{title(area, lang)}</h2></div>}
        <button className="icon-button" onClick={onClose} aria-label={t(lang, "close")} title={t(lang, "close")}><Icon d="M4 4l10 10M14 4L4 14" /></button>
      </header>
      <div className="side-body">
        {measured ? (
          <>
            <p className="hero">{area.change_km2! > 0 ? "+" : "−"}<CountUp value={Math.abs(area.change_km2!)} digits={2} /><small> <T k="km2" /></small></p>
            <p className="muted"><Both f={(l) => t(l, "inYears", YEAR, LAST, t(l, area.change_km2! > 0 ? "grew" : "shrank"))} /> <span className="tag" title={t(lang, "unconfirmedTip")}><T k="unconfirmed" /></span>{area.size_check && <span className="tag warn-tag"><T k="sizeTag" /></span>}</p>
            {area.size_check && <p className="size-note"><Both f={(l) => sizeNote(area, l)!} /></p>}
          </>
        ) : (
          <>
            <p className="hero">{km2(area.area_km2[YEAR])}<small> <T k="km2" /></small></p>
            <p className="muted"><T k="areaIn" a={[YEAR]} /> <span className="tag"><T k={group.name} /></span></p>
          </>
        )}
        <p className="reason"><b><T k="rankNo" a={[rank(area)]} /></b> <T k={area.size_check ? "sizeWhy" : group.why} />{area.change_status === "unreliable" && <T k="foundOnly" a={[Math.round(100 * area.found_2019!)]} />}</p>
        <ExpertNote id={area.id} />
        {area.trend && <p className="trend-line"><Both f={(l) => trendText(area, l)!} /></p>}

        {area.model_area_km2 && (
          <Trend key={area.id} title={t(lang, "trendTitle")} note={t(lang, "trendNote")} data={area.model_area_km2} digits={1}
            range={area.change_range_km2 ? [Math.max(0, area.model_area_km2[YEAR] + area.change_range_km2[0]), area.model_area_km2[YEAR] + area.change_range_km2[1]] : undefined} />
        )}
        {!area.point_change && <button className="secondary" onClick={onPlay}><T k={playing ? "stop" : "seePhotos"} /></button>}
        {area.point_change && (
          <>
            <LandChange key={`l-${area.id}`} change={area.point_change} />
            {!comparing && <button className="secondary" onClick={onCompare}><T k="seeChange" /></button>}
          </>
        )}
      </div>
      <footer className="side-foot">
        <Explain key={area.id} id={area.id} area={area} />
        <Link className="primary" href={`/areas/${area.id}`}><T k="sheet" /></Link>
      </footer>
    </aside>
  );
}
