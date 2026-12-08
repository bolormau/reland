import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Explain from "@/components/Explain";
import Logo from "@/components/Logo";
import PrintButton from "@/components/PrintButton";
import SheetDate from "@/components/SheetDate";
import SiteImage from "@/components/SiteImage";
import { getAreas, readData } from "@/components/data";
import { changeText, coords, groupOf, km2, LAST, rank, title, YEAR } from "@/components/types";

type Props = { params: Promise<{ id: string }> };
type Geo = { features: { properties: { id: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] };
const find = (id: string) => getAreas().find((a) => a.id === id);

export const dynamicParams = false;
export const generateStaticParams = () => getAreas().map((a) => ({ id: a.id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = find((await params).id);
  return { title: a ? `Шалгалтын хуудас, ${title(a)}` : "Бүс" };
}

const CHECKS = [
  "Уурхайн хил 2019 оны хилээс хэтэрсэн",
  "Хилээс гадна шинээр хөндсөн газар байгаа",
  "Техникийн нөхөн сэргээлт хийсэн (тэгшилсэн, шимт хөрс хучсан)",
  "Биологийн нөхөн сэргээлт хийсэн (тарьсан, ургасан ургамалтай)",
  "Овоолго, тоосжилт, усны цөөрөм хэвийн байдалтай",
];

export default async function AreaPage({ params }: Props) {
  const a = find((await params).id);
  if (!a) notFound();
  const box = readData<Record<string, [number, number, number, number]>>("year_boxes.json")?.[a.id];
  const rings = (readData<Geo>("mines.geojson")?.features ?? []).filter((f) => f.properties.id === a.id)
    .flatMap((f) => (f.geometry.type === "Polygon" ? (f.geometry.coordinates as number[][][]) : (f.geometry.coordinates as number[][][][]).flat()));
  const c = a.point_change;
  const rows: [string, string][] = [
    [`${YEAR} онд зурагласан талбай`, `${km2(a.area_km2[YEAR])} км²`],
    [`${YEAR}–${LAST} оны өөрчлөлт`, changeText(a)],
    ...(a.change_range_km2 ? [["Өөрчлөлтийн 90%-ийн хязгаар", `${a.change_range_km2[0].toFixed(2)}-аас ${a.change_range_km2[1].toFixed(2)} км²`] as [string, string]] : []),
    ...(c ? [
      ["Хил доторх газар: хөндөгдсөн хэвээр", `${c.in_stay_pct}%`], ["Хил доторх газар: сэргэсэн байж болзошгүй", `${c.in_back_pct}%`],
      ["Хилээс гадна 1 км дотор: шинээр хөндөгдсөн", `${c.out_new_pct}%`], ["Харьцуулах нь: хөндөөгүй газрыг AI шинэ гэж андуурсан", `${c.ref_new_pct}%`],
    ] as [string, string][] : []),
    ...(a.found_2019 !== undefined ? [[`${YEAR} оны уурхайгаас AI таньсан хувь`, `${Math.round(100 * a.found_2019)}%`] as [string, string]] : []),
  ];
  return (
    <main className="page sheet-page">
      <div className="sheet-tools no-print">
        <Link className="secondary" href={`/#${a.id}`}>Газрын зураг</Link>
        <a className="secondary" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lon}`}>Очих чиглэл</a>
        <PrintButton />
      </div>

      <article className="sheet">
        <header>
          <p className="sheet-brand"><Logo size={30} /><span><b>ReLand</b>Уурхайн газрын өөрчлөлтийн хяналт</span></p>
          <dl><div><dt>Дугаар</dt><dd>RL-{a.id.toUpperCase()}</dd></div><div><dt>Огноо</dt><dd><SheetDate /></dd></div></dl>
        </header>
        <h1>Газар дээрх шалгалтын хуудас</h1>
        <table className="sheet-info">
          <tbody>
            <tr><th>Бүс</th><td>{title(a)}</td><th>Аймаг</th><td>{a.aimag}</td></tr>
            <tr><th>Солбицол</th><td>{coords(a)}</td><th>Шалгах дараалал</th><td>{rank(a)} ({groupOf(a).name})</td></tr>
          </tbody>
        </table>

        {box && (
          <section>
            <h2>1. Хиймэл дагуулын зураг</h2>
            <div className="pair">{[2019, 2025].map((y) => <SiteImage key={y} id={a.id} year={y} box={box} rings={rings} bbox={a.bbox} />)}</div>
            <p className="small">Цагаан шугам: 2019 оны хил (Maus et al., 2022). Зураг: Sentinel-2, EOxCloudless by EOX (modified Copernicus Sentinel data 2019, 2025).</p>
          </section>
        )}
        <section>
          <h2>2. Хэмжилтийн дүн (газар дээр нь батлаагүй)</h2>
          <table><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td className="num">{v}</td></tr>)}</tbody></table>
        </section>
        <section>
          <h2>3. Газар дээр нь шалгах</h2>
          <table className="sheet-checks">
            <thead><tr><th>№</th><th>Шалгах зүйл</th><th>Тийм</th><th>Үгүй</th><th>Тайлбар</th></tr></thead>
            <tbody>{CHECKS.map((q, i) => <tr key={q}><td>{i + 1}</td><td>{q}</td><td><i /></td><td><i /></td><td /></tr>)}</tbody>
          </table>
        </section>
        <section>
          <h2>4. Дүгнэлт</h2>
          <div className="write"><i /><i /><i /></div>
          <div className="signs">
            {["Шалгалт хийсэн", "Уурхайн төлөөлөгч"].map((who) => <div key={who}><b>{who}</b><p><span>Нэр, албан тушаал</span></p><p><span>Гарын үсэг, огноо</span></p></div>)}
          </div>
        </section>
        <footer>Туслах баримт. Төрийн байгууллагын албан ёсны маягт биш. Хэмжилтийг хиймэл дагуулын зургаас AI загвараар тооцсон тул зөрчлийн нотолгоо болохгүй, газар дээр нь баталгаажуулна.</footer>
      </article>

      {a.change_status && <section className="panel no-print"><h2>AI тайлбар</h2><Explain id={a.id} /></section>}
    </main>
  );
}
