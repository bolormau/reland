import type { Metadata } from "next";
import Link from "next/link";
import { getAreas } from "@/components/data";
import { inGroups, km2, LAST, mainValue, rank, title, YEAR } from "@/components/types";

export const metadata: Metadata = { title: "Бүсүүд" };

export default function Areas() {
  const groups = inGroups(getAreas());
  const total = groups.reduce((n, g) => n + g.areas.length, 0);
  return (
    <main className="page">
      <h1>Уурхайн {total} бүс</h1>
      <p className="lead">Шалгах дарааллаар нь бүлэглэсэн. Бие биеэсээ 2 км орчмын дотор байрлах талбайг нэг бүс гэж үзсэн.</p>
      <div className="split" role="img" aria-label={groups.map((g) => `${g.name}: ${g.areas.length}`).join(", ")}>
        {groups.map((g) => <div key={g.status} className={g.status} style={{ flexGrow: g.areas.length }}><b>{g.areas.length}</b><span>{g.name}</span></div>)}
      </div>
      {groups.map((g) => (
        <section className="panel" key={g.status}>
          <h2>{g.name}</h2>
          <p className="muted">{g.why}</p>
          <div className="table-wrap">
            <table>
              <thead><tr>
                <th className="narrow-col">№</th><th>Бүс</th><th className="num">{YEAR} оны талбай, км²</th>
                {g.status === "growth" && <><th className="num">{LAST} он хүртэлх тэлэлт, км²</th><th className="num">90%-ийн хязгаар</th></>}
                {g.areas[0].point_change && <><th className="num">Хөндөгдсөн хэвээр</th><th className="num">Сэргэсэн байж болзошгүй</th></>}
                {g.status === "unreliable" && <th className="num">AI таньсан хувь</th>}
              </tr></thead>
              <tbody>
                {g.areas.map((a) => (
                  <tr key={a.id}>
                    <td className="muted">{rank(a)}</td>
                    <td><Link href={`/areas/${a.id}`}>{title(a)}</Link></td>
                    <td className="num">{km2(a.area_km2[YEAR])}</td>
                    {g.status === "growth" && <><td className="num"><b>{mainValue(a)}</b></td><td className="num muted">{km2(a.change_range_km2![0])} – {km2(a.change_range_km2![1])}</td></>}
                    {a.point_change && <><td className="num">{Math.round(a.point_change.in_stay_pct)}%</td><td className="num">{a.point_change.in_back_pct}%</td></>}
                    {g.status === "unreliable" && <td className="num">{Math.round(100 * a.found_2019!)}%</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <p className="source">Бүх өөрчлөлтийг хиймэл дагуулын зургаас тооцсон, газар дээр нь батлаагүй. «Хөндөгдсөн хэвээр» ба «Сэргэсэн байж болзошгүй» нь 2019 оны хил доторх 150 цэгт эзлэх хувь.</p>
    </main>
  );
}
