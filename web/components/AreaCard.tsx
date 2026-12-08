import Link from "next/link";
import CountUp from "./CountUp";
import Explain from "./Explain";
import { Icon } from "./Globe";
import LandChange from "./LandChange";
import Trend from "./Trend";
import { groupOf, km2, LAST, rank, title, YEAR, type Area } from "./types";

type Props = { area: Area; onClose: () => void; comparing: boolean; onCompare: () => void; playing: boolean; onPlay: () => void };

export default function AreaCard({ area, onClose, comparing, onCompare, playing, onPlay }: Props) {
  const measured = area.change_status === "growth" || area.change_status === "decline";
  const group = groupOf(area);
  return (
    <aside className="glass sidebar right" aria-label={title(area)}>
      <header className="side-head">
        <h2>{title(area)}</h2>
        <button className="icon-button" onClick={onClose} aria-label="Хаах" title="Хаах"><Icon d="M4 4l10 10M14 4L4 14" /></button>
      </header>
      <div className="side-body">
        {measured ? (
          <>
            <p className="hero">{area.change_km2! > 0 ? "+" : "−"}<CountUp value={Math.abs(area.change_km2!)} digits={2} /><small> км²</small></p>
            <p className="muted">{YEAR}–{LAST} онд {area.change_km2! > 0 ? "тэлсэн" : "багассан"} <span className="tag" title="Хиймэл дагуулын зургаас тооцсон. Газар дээр нь батлаагүй.">Батлаагүй</span></p>
          </>
        ) : (
          <>
            <p className="hero">{km2(area.area_km2[YEAR])}<small> км²</small></p>
            <p className="muted">{YEAR} оны талбай <span className="tag">{group.name}</span></p>
          </>
        )}
        <p className="reason"><b>Дугаар {rank(area)}.</b> {group.why}{area.change_status === "unreliable" && ` 2019 оны уурхайн ${Math.round(100 * area.found_2019!)}%-ийг л таньсан.`}</p>

        {area.model_area_km2 && (
          <Trend key={area.id} title="Уурхайн талбай" note="км², 90%-ийн хязгаартай" data={area.model_area_km2} digits={1}
            range={area.change_range_km2 ? [Math.max(0, area.model_area_km2[YEAR] + area.change_range_km2[0]), area.model_area_km2[YEAR] + area.change_range_km2[1]] : undefined} />
        )}
        {!area.point_change && <button className="secondary" onClick={onPlay}>{playing ? "Зогсоох" : "2019–2025 оны зургийг харах"}</button>}
        {area.point_change && (
          <>
            <LandChange key={`l-${area.id}`} change={area.point_change} />
            {!comparing && <button className="secondary" onClick={onCompare}>Өөрчлөлтийг жил жилээр харах</button>}
          </>
        )}
      </div>
      <footer className="side-foot">
        <Explain key={area.id} id={area.id} />
        <Link className="primary" href={`/areas/${area.id}`}>Шалгалтын хуудас</Link>
      </footer>
    </aside>
  );
}
