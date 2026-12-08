import { coords, km2, title, YEAR, type Area } from "./types";

const PENDING = "Тооцоолж байна";

export default function AreaCard({ area, total, onClose }: { area: Area; total: number; onClose: () => void }) {
  const value = area.area_km2[YEAR];
  const share = (100 * value) / total;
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

      <p className="hero">{km2(value)}<small> км²</small></p>
      <p className="muted">{YEAR} онд зурагласан уурхайн талбай</p>

      <dl className="facts">
        <div><dt>Аймгийн уурхайн талбайд эзлэх хувь</dt><dd>{share < 0.1 ? "<0.1" : share.toFixed(1)}%</dd></div>
        <div><dt>Талбайн өөрчлөлт</dt>{area.change_pct === null ? <dd className="pending">{PENDING}</dd> : <dd>{area.change_pct.toFixed(1)}%</dd>}</div>
        <div><dt>Ургамлын сэргэлтийн дохио</dt>{area.ndvi_recovery === null ? <dd className="pending">{PENDING}</dd> : <dd>{area.ndvi_recovery.toFixed(2)}</dd>}</div>
        <div><dt>AI тайлбар</dt><dd className="pending">Бэлтгэж байна</dd></div>
      </dl>

      <a className="primary" target="_blank" rel="noreferrer"
         href={`https://www.google.com/maps/dir/?api=1&destination=${area.lat},${area.lon}`}>
        Очих чиглэл харах
      </a>
      <p className="source">Хилийн эх сурвалж: Maus et al. (2022). Суурь зураг өөр оных байж болно.{area.name && " Нэрийг мэргэжилтэн хараахан баталгаажуулаагүй."}</p>
    </aside>
  );
}
