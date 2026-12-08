import Link from "next/link";
import CountUp from "./CountUp";
import Explain from "./Explain";
import { Icon } from "./Globe";
import Trend from "./Trend";
import { changeText, km2, lastYear, rank, title, YEAR, type Area } from "./types";

export default function AreaCard({ area, onClose }: { area: Area; onClose: () => void }) {
  const last = lastYear(area);
  const measured = area.change_status === "growth" || area.change_status === "decline";
  const parts = area.priority_parts;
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
            <p className="muted">{YEAR}–{last} оны өөрчлөлт <span className="tag">Урьдчилсан</span></p>
          </>
        ) : (
          <>
            <p className="hero">{km2(area.area_km2[YEAR])}<small> км²</small></p>
            <p className="muted">{YEAR} оны талбай <span className="tag">{changeText(area)}</span></p>
          </>
        )}

        {area.model_area_km2 && (
          <Trend key={`a-${area.id}`} title="Уурхайн талбай" note="км², 90%-ийн хязгаартай" data={area.model_area_km2} digits={1}
            range={area.change_range_km2 ? [Math.max(0, area.model_area_km2[YEAR] + area.change_range_km2[0]), area.model_area_km2[YEAR] + area.change_range_km2[1]] : undefined} />
        )}
        {area.veg_ratio && <Trend key={`v-${area.id}`} title="Ургамал" note="тасархай = хөндөөгүй газар" data={area.veg_ratio} line={1} digits={2} />}

        {parts && (
          <details className="why">
            <summary>Яагаад {rank(area)}-р байрт байна вэ?</summary>
            {([["Тэлэлт", parts.growth, 0.5], ["Ургамал бага", parts.vegetation, 0.3], ["Хэмжээ", parts.size, 0.2]] as const).map(([label, v, max]) => (
              <div key={label} className="meter">
                <span>{label}</span><span>{Math.round(v * 100)}<small> / {max * 100}</small></span>
                <span className="bar" aria-hidden><i style={{ width: `${(v / max) * 100}%` }} /></span>
              </div>
            ))}
          </details>
        )}
      </div>
      <footer className="side-foot">
        <Explain key={area.id} id={area.id} />
        <Link className="primary" href={`/areas/${area.id}`}>Шалгалтын хуудас</Link>
      </footer>
    </aside>
  );
}
