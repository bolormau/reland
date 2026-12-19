import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Explain from "@/components/Explain";
import { ExpertNote } from "@/components/Expert";
import { Both, T } from "@/components/T";
import { t, type Lang } from "@/lib/i18n";
import Logo from "@/components/Logo";
import PrintButton from "@/components/PrintButton";
import SheetDate from "@/components/SheetDate";
import SiteImage from "@/components/SiteImage";
import { getAreas, newLand, newSpots, readData } from "@/components/data";
import { X } from "@/lib/report-text";
import { NOTE_CHECKS } from "@/lib/expert";
import { aimagName, changeText, trendText, coords, groupOf, km2, LAST, rank, sizeNote, title, YEAR } from "@/components/types";

type Props = { params: Promise<{ id: string }> };
type Geo = { features: { properties: { id: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] };
const find = (id: string) => getAreas().find((a) => a.id === id);

export const dynamicParams = false;
export const generateStaticParams = () => getAreas().map((a) => ({ id: a.id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = find((await params).id);
  return { title: a ? t("mn", "sheetTitleMeta", title(a)) : "ReLand" };
}


export default async function AreaPage({ params }: Props) {
  const a = find((await params).id);
  if (!a) notFound();
  const hasReport = readData(`reports/${a.id}.json`) !== null;
  const box = readData<Record<string, [number, number, number, number]>>("year_boxes.json")?.[a.id];
  const rings = (readData<Geo>("mines.geojson")?.features ?? []).filter((f) => f.properties.id === a.id)
    .flatMap((f) => (f.geometry.type === "Polygon" ? (f.geometry.coordinates as number[][][]) : (f.geometry.coordinates as number[][][][]).flat()));
  const c = a.point_change;
  const marks = newLand(a.id), spots = newSpots(marks);
  const ll = ([lon, lat]: [number, number]) => `${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E`;
  // The checks name this area's own numbers and places, so the inspector knows what to look at.
  const checks: ((l: Lang) => string)[] = [
    a.change_status === "growth" && a.change_range_km2
      ? (l) => t(l, "chkGrowth", km2(a.change_km2!), km2(a.change_range_km2![0]), km2(a.change_range_km2![1]))
      : (l) => t(l, "chkBorder"),
    ...(a.size_check && a.model_area_km2 ? [(l: Lang) => t(l, "chkSize", a.model_area_km2![LAST].toFixed(1), a.size_check!.by_eye_km2.toFixed(1))] : []),
    ...spots.map((p, i) => (l: Lang) => t(l, "chkSpot", i + 1, ll(p))),
    ...(NOTE_CHECKS[a.id] ? [(l: Lang) => t(l, NOTE_CHECKS[a.id])] : []),
    c && c.in_back_pct > 0 ? (l) => t(l, "chkBack", c.in_back_pct) : (l) => t(l, "chkRestore"),
    (l) => t(l, "chkDumps"),
  ];
  type Row = [(l: Lang) => string, (l: Lang) => string];
  const rows: Row[] = [
    [(l) => t(l, "rArea2019", YEAR), (l) => `${km2(a.area_km2[YEAR])} ${t(l, "km2")}`],
    [(l) => t(l, "rChange", YEAR, LAST), (l) => changeText(a, l)],
    ...(a.change_range_km2 ? [[(l) => t(l, "rRange"), (l) => t(l, "rRangeV", a.change_range_km2![0].toFixed(2), a.change_range_km2![1].toFixed(2))] as Row] : []),
    ...(sizeNote(a, "mn") ? [[(l) => t(l, "rSize"), (l) => sizeNote(a, l)!] as Row] : []),
    ...(c ? ([
      [(l) => t(l, "rStay"), () => `${c.in_stay_pct}%`], [(l) => t(l, "rBack"), () => `${c.in_back_pct}%`],
      [(l) => t(l, "rNew"), () => `${c.out_new_pct}%`], [(l) => t(l, "rRef"), () => `${c.ref_new_pct}%`],
    ] as Row[]) : []),
    ...(a.trend ? [[(l) => t(l, "trendTitleShort"), (l) => trendText(a, l)!] as Row] : []),
    ...(a.found_2019 !== undefined ? [[(l) => t(l, "rFound", YEAR), () => `${Math.round(100 * a.found_2019!)}%`] as Row] : []),
  ];
  return (
    <main className="page sheet-page">
      <div className="sheet-tools no-print">
        <Link className="secondary" href={`/map#${a.id}`}><T k="navMap" /></Link>
        <a className="secondary" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lon}`}><T k="directions" /></a>
        {hasReport && <Link className="secondary" href={`/areas/${a.id}/report`}><Both f={(l) => X.open[l]} /></Link>}
        <PrintButton />
      </div>

      <article className="sheet">
        <header>
          <p className="sheet-brand"><Logo size={30} /><span><b>ReLand</b><T k="sheetBrand" /></span></p>
          <dl><div><dt><T k="sheetNo" /></dt><dd>RL-{a.id.toUpperCase()}</dd></div><div><dt><T k="sheetDate" /></dt><dd><SheetDate /></dd></div></dl>
        </header>
        <h1><T k="sheetH1" /></h1>
        <table className="sheet-info">
          <tbody>
            <tr><th><T k="thArea" /></th><td><Both f={(l) => title(a, l)} /></td><th><T k="sheetAimag" /></th><td><Both f={(l) => aimagName(a, l)} /></td></tr>
            <tr><th><T k="sheetCoords" /></th><td>{coords(a)}</td><th><T k="sheetOrder" /></th><td>{rank(a)} (<T k={groupOf(a).name} />)</td></tr>
          </tbody>
        </table>

        {box && (
          <section>
            <h2><T k="sheetS1" /></h2>
            <div className="pair">{[2019, 2025].map((y) => <SiteImage key={y} id={a.id} year={y} box={box} rings={rings} bbox={a.bbox} marks={y === 2025 ? marks : []} />)}</div>
            {marks.length > 0 && <p className="new-key"><T k="newLandKey" a={[marks.length]} /></p>}
            <p className="small"><T k="sheetS1Note" /></p>
          </section>
        )}
        <section>
          <h2><T k="sheetS2" /></h2>
          <table className="measures"><tbody>{rows.map(([k, v]) => <tr key={k("mn")}><th><Both f={k} /></th><td className="num"><Both f={v} /></td></tr>)}</tbody></table>
          <ExpertNote id={a.id} />
        </section>
        <section>
          <h2><T k="sheetS3" /></h2>
          <table className="sheet-checks">
            <thead><tr><th><T k="thNo" /></th><th><T k="sheetItem" /></th><th><T k="sheetYes" /></th><th><T k="sheetNoAns" /></th><th><T k="sheetNote" /></th></tr></thead>
            <tbody>{checks.map((q, i) => <tr key={q("en")}><td>{i + 1}</td><td><Both f={q} /></td><td><i /></td><td><i /></td><td /></tr>)}</tbody>
          </table>
          {spots.length > 0 && <p className="small"><T k="spotsNote" /></p>}
        </section>
        <section>
          <h2><T k="sheetS4" /></h2>
          <ul className="conclude">{(["concYes", "concNo", "concMore"] as const).map((k) => <li key={k}><i /><T k={k} /></li>)}</ul>
          <div className="fill">{(["concArea", "concPhotos", "concNote"] as const).map((k) => <p key={k} className={k === "concNote" ? "wide" : undefined}><b><T k={k} /></b><i /></p>)}</div>
          <div className="signs">
            {(["signInspector", "signMine"] as const).map((who) => <div key={who}><b><T k={who} /></b><p><span><T k="signName" /></span></p><p><span><T k="signSign" /></span></p></div>)}
          </div>
        </section>
        <footer><T k="sheetFoot" /></footer>
      </article>

      {a.change_status && <section className="panel no-print"><h2><T k="aiExplain" /></h2><Explain id={a.id} area={a} /></section>}
    </main>
  );
}
