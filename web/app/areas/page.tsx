import type { Metadata } from "next";
import Link from "next/link";
import { getAreas } from "@/components/data";
import { byRank, changeText, hasPriority, km2, lastYear, PENDING, rank, title, YEAR } from "@/components/types";

export const metadata: Metadata = { title: "Бүсүүд" };

export default function Areas() {
  const areas = byRank(getAreas());
  return (
    <main className="page">
      <h1>Уурхайн бүсүүд</h1>
      <p className="lead">
        Бие биеэсээ 2 км орчмын дотор байрлах уурхайн талбайг нэг бүс гэж үзсэн.{" "}
        {hasPriority(areas) ? "Шалгах дарааллаар эрэмбэлсэн." : `${YEAR} оны талбайгаар эрэмбэлсэн.`}
      </p>
      <div className="panel table-wrap">
        <table>
          <thead><tr><th>№</th><th>Бүс</th><th className="num">{YEAR} он, км²</th><th>Өөрчлөлт</th><th className="num">Ургамлын түвшин</th></tr></thead>
          <tbody>
            {areas.map((a) => {
              const last = lastYear(a);
              return (
                <tr key={a.id}>
                  <td className="muted">{rank(a)}</td>
                  <td><Link href={`/areas/${a.id}`}>{title(a)}</Link></td>
                  <td className="num">{km2(a.area_km2[YEAR])}</td>
                  <td className={a.change_status === "growth" ? "" : "muted"}>{changeText(a)}</td>
                  <td className="num">{last ? a.veg_ratio![last].toFixed(2) : <span className="muted">{PENDING}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="source">Ургамлын түвшин: бүсийн доторх NDVI-г 2–5 км зайд байх хөндөөгүй газрынхтай харьцуулсан харьцаа. 1-ээс бага бол ургамал нь жишиг газраас сийрэг.</p>
    </main>
  );
}
