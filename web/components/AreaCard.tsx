import Link from "next/link";
import Explain from "./Explain";
import { changeText, coords, km2, lastYear, PENDING, title, YEAR, type Area } from "./types";

export default function AreaCard({ area, onClose }: { area: Area; onClose: () => void }) {
  const last = lastYear(area);
  const pending = area.change_status === undefined;
  return (
    <aside className="glass card" aria-live="polite" aria-label={title(area)}>
      <header className="card-head">
        <div>
          <h2>{title(area)}</h2>
          <p className="muted">{coords(area)}</p>
        </div>
        <button className="icon-button" onClick={onClose} aria-label="Хаах">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M2 2l10 10M12 2L2 12" /></svg>
        </button>
      </header>

      <p className="hero">{km2(area.area_km2[YEAR])}<small> км²</small></p>
      <p className="muted">{YEAR} онд зурагласан уурхайн талбай</p>

      <dl className="facts">
        <div><dt>{last ? `${YEAR}–${last} оны өөрчлөлт` : "Талбайн өөрчлөлт"}</dt><dd className={pending ? "pending" : ""}>{changeText(area)}</dd></div>
        <div>
          <dt>Ургамлын түвшин</dt>
          {last ? <dd>{area.veg_ratio![last].toFixed(2)}<small> (жишиг газар = 1)</small></dd> : <dd className="pending">{PENDING}</dd>}
        </div>
      </dl>

      {!pending && <Explain key={area.id} id={area.id} />}
      <Link className="primary" href={`/areas/${area.id}`}>Шалгалтын хуудас нээх</Link>
      <p className="source">
        Хилийн эх сурвалж: Maus et al. (2022). Суурь зураг өөр оных байж болно.{!pending && " Өөрчлөлтийн тооцоо урьдчилсан."}
        {area.name && " Нэрийг мэргэжилтэн хараахан баталгаажуулаагүй."}
      </p>
    </aside>
  );
}
