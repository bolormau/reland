import type { Area } from "./types";

const pct = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)}%`;

/** What happened to the sampled points. Shares of points, not km², because the model also makes mistakes. */
export default function LandChange({ change: c }: { change: NonNullable<Area["point_change"]> }) {
  const other = Math.max(0, 100 - c.in_stay_pct - c.in_back_pct);
  return (
    <figure className="land">
      <figcaption>Газар сэргэсэн үү?<small>2019 оны хил дотор</small></figcaption>
      <div className="stack" role="img" aria-label={`Хөндөгдсөн хэвээр ${pct(c.in_stay_pct)}, сэргэсэн байж болзошгүй ${pct(c.in_back_pct)}, тодорхойгүй ${pct(other)}`}>
        <i className="stay" style={{ flexGrow: c.in_stay_pct }} /><i className="back" style={{ flexGrow: c.in_back_pct }} /><i className="other" style={{ flexGrow: other }} />
      </div>
      <dl>
        <div><dt><i className="key-dot stay" />Хөндөгдсөн хэвээр</dt><dd>{pct(c.in_stay_pct)}</dd></div>
        <div><dt><i className="key-dot back" />Сэргэсэн байж болзошгүй</dt><dd>{pct(c.in_back_pct)}</dd></div>
        <div className="dim"><dt><i className="key-dot none" />Тодорхойгүй</dt><dd>{pct(other)}</dd></div>
      </dl>
      <figcaption>Шинэ газар хөндсөн үү?<small>хилийн гадна 1 км</small></figcaption>
      <dl>
        <div><dt><i className="key-dot new" />Шинээр хөндөгдсөн</dt><dd>{pct(c.out_new_pct)}</dd></div>
      </dl>
      <p className="land-note">{c.out_new_pct === 0 ? "2023, 2026 онд хоёуланд нь шинэ гэж гарсан цэг алга."
        : `Хэн ч хөндөөгүй газарт AI ${pct(c.ref_new_pct)}-ийг шинэ гэж андуурсан. Энд гарсан хувь ${c.out_new_pct >= 2 * c.ref_new_pct ? "үүнээс их" : "үүнтэй ойролцоо тул найдвартай биш"}.`}</p>
    </figure>
  );
}
