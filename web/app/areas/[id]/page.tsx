import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Explain from "@/components/Explain";
import PrintButton from "@/components/PrintButton";
import { getAreas } from "@/components/data";
import { changeText, coords, km2, lastYear, PENDING, rank, title, YEAR } from "@/components/types";

type Props = { params: Promise<{ id: string }> };
const find = (id: string) => getAreas().find((a) => a.id === id);

export const dynamicParams = false;
export const generateStaticParams = () => getAreas().map((a) => ({ id: a.id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = find((await params).id);
  return { title: a ? title(a) : "Бүс" };
}

const CHECKS = [
  "Уурхайн хил 2019 оны хилээс хэтэрсэн эсэх",
  "Шинээр хөндсөн газрын байршил, хэмжээ",
  "Техникийн нөхөн сэргээлт хийсэн эсэх (тэгшилсэн, шимт хөрс хучсан)",
  "Биологийн нөхөн сэргээлт хийсэн эсэх (тарьсан, ургасан ургамал)",
  "Овоолго, тоосжилт, усны цөөрмийн байдал",
];

export default async function AreaPage({ params }: Props) {
  const a = find((await params).id);
  if (!a) notFound();
  const last = lastYear(a);
  return (
    <main className="page narrow">
      <p className="muted no-print"><Link href={`/#${a.id}`}>← Газрын зураг дээр харах</Link></p>
      <div className="title-row">
        <div><h1>{title(a)}</h1><p className="lead">{a.aimag}, {coords(a)}</p></div>
        <PrintButton />
      </div>

      <section className="panel">
        <h2>Хэмжилт</h2>
        <dl className="facts">
          <div><dt>{a.priority_rank ? "Шалгах дараалал" : `${YEAR} оны талбайгаар эзлэх байр`}</dt><dd>{rank(a)}</dd></div>
          <div><dt>{YEAR} онд зурагласан талбай</dt><dd>{km2(a.area_km2[YEAR])} км²</dd></div>
          {a.model_area_km2 && Object.entries(a.model_area_km2).map(([y, v]) => (
            <div key={y}><dt>Загварын тооцсон талбай, {y}</dt><dd>{km2(v)} км²</dd></div>
          ))}
          <div><dt>{last ? `${YEAR}–${last} оны өөрчлөлт` : "Талбайн өөрчлөлт"}</dt><dd>{changeText(a)}</dd></div>
          {a.found_2019 !== undefined && <div><dt>Зурагласан талбайгаас загварын таньсан хувь ({YEAR})</dt><dd>{Math.round(100 * a.found_2019)}%</dd></div>}
          {a.change_range_km2 && <div><dt>Өөрчлөлтийн магадлалт хязгаар (90%)</dt><dd>{a.change_range_km2[0]}-аас {a.change_range_km2[1]} км²</dd></div>}
          <div><dt>Ургамлын түвшин (жишиг газар = 1)</dt><dd>{last ? `${YEAR}: ${a.veg_ratio![YEAR].toFixed(2)}, ${last}: ${a.veg_ratio![last].toFixed(2)}` : PENDING}</dd></div>
        </dl>
        <p className="source">Өөрчлөлтийн тооцоо урьдчилсан. 2019 оноос хойших бодит хилийн өгөгдөл байхгүй тул газар дээр нь шалгаж баталгаажуулна.</p>
      </section>

      {a.change_status && <section className="panel no-print"><h2>Тайлбар</h2><Explain id={a.id} /></section>}

      <section className="panel">
        <h2>Газар дээр нь шалгах</h2>
        <ul className="checks">{CHECKS.map((c) => <li key={c}><label><input type="checkbox" /> {c}</label></li>)}</ul>
        <div className="print-only lines"><p>Тэмдэглэл:</p><i /><i /><i /><p>Огноо, гарын үсэг:</p><i /></div>
        <a className="secondary no-print" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lon}`}>Очих чиглэл харах</a>
      </section>
    </main>
  );
}
