import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import PrintButton from "@/components/PrintButton";
import { Both } from "@/components/T";
import { getAreas, readData } from "@/components/data";
import { aimagName, title } from "@/components/types";
import { ANSWER, CHECKS, findings, ground, LAW, limits, name, pct, plants, question, reason, why, X, type Plot, type Report } from "@/lib/report-text";

type Props = { params: Promise<{ id: string }> };
const report = (id: string) => readData<Report>(`reports/${id}.json`);

/** Only areas with a report file get this page. `ml/plot_report.py` writes the file and its pictures. */
export const dynamicParams = false;
export const generateStaticParams = () => getAreas().filter((a) => report(a.id)).map((a) => ({ id: a.id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params, a = getAreas().find((x) => x.id === id);
  return { title: a ? `${X.open.mn}: ${title(a)}` : "ReLand" };
}

const S = ({ k }: { k: keyof typeof X }) => <Both f={(l) => X[k][l]} />;
const Badge = ({ p }: { p: Plot }) => (p.answer ? <b className={`rep-answer ${p.answer}`}><Both f={(l) => ANSWER[p.answer!][l]} /></b> : <>–</>);
const points = (o: [number, number][], w: number, h: number) => o.map(([x, y]) => `${(x * w).toFixed(1)},${(y * h).toFixed(1)}`).join(" ");

function Picture({ src, alt, plots, label, w, h }: { src: string; alt: string; plots: { o: [number, number][]; id?: string }[]; label?: string; w: number; h: number }) {
  return (
    <figure className="rep-pic">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={w} height={h} />
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden>
        {plots.map(({ o, id }) => <g key={id ?? "plot"}>
          <polygon points={points(o, w, h)} className="halo" /><polygon points={points(o, w, h)} />
          {id && <text x={Math.min(...o.map((p) => p[0])) * w} y={Math.min(...o.map((p) => p[1])) * h - 8}>{id}</text>}
        </g>)}
      </svg>
      {label && <figcaption>{label}</figcaption>}
    </figure>
  );
}

function PlotBlock({ p, r }: { p: Plot; r: Report }) {
  return (
    <section className="rep-plot">
      <h3><span>{p.id}. <Both f={(l) => name(p, l)} /></span><small>{p.ha} <S k="ha" /> · <S k="centre" /> {p.lat.toFixed(4)}° N, {p.lon.toFixed(4)}° E</small></h3>
      <p className="small"><Both f={(l) => why(p, l)} /></p>
      <div className="rep-pics">{r.shown.map((y) => <Picture key={y} src={`/data/reports/${r.id}-${p.id}-${y}.webp`} alt={`${p.name_mn}, ${y}`} label={`${y}`} plots={[{ o: p.outline }]} w={480} h={360} />)}</div>
      <div className="rep-scroll"><table className="rep-years">
        <thead><tr><th><S k="summer" /></th>{p.years.map((y) => <th key={y.year}>{y.year}</th>)}</tr></thead>
        <tbody>
          <tr><th><S k="changedRow" /></th>{p.years.map((y, i) => (
            <td key={y.year} className={y.changed !== null && y.changed >= r.rules.worked ? "worked" : undefined}>
              {y.changed === null ? <span className="none">{i === 0 ? <S k="start" /> : <S k="cloud" />}</span> : <><i className="bar" style={{ height: `${Math.max(1, Math.min(1, y.changed / 0.5) * 22)}px` }} />{pct(y.changed)}</>}
            </td>))}</tr>
          <tr><th><S k="plantsRow" /></th>{p.years.map((y) => <td key={y.year}>{y.plants ?? <span className="none">{y.dry ? <S k="dry" /> : "–"}</span>}</td>)}</tr>
        </tbody>
      </table></div>
      <ul className="rep-finds">{findings(p, r, "mn").map((_, i) => <li key={i}><Both f={(l) => findings(p, r, l)[i]} /></li>)}</ul>
      {p.claim && <p className="rep-result"><span><S k="tested" />: <Both f={(l) => question(p, l)} />.</span> <Badge p={p} /><span className="why"><Both f={(l) => reason(p, r, l)} /></span></p>}
    </section>
  );
}

export default async function ReportPage({ params }: Props) {
  const { id } = await params;
  const a = getAreas().find((x) => x.id === id), r = report(id);
  if (!a || !r) notFound();
  return (
    <main className="page sheet-page">
      <div className="sheet-tools no-print">
        <Link className="secondary" href={`/areas/${a.id}`}><S k="back" /></Link>
        <PrintButton />
      </div>
      <article className="sheet report">
        <header>
          <p className="sheet-brand"><Logo size={30} /><span><b>ReLand</b><S k="brand" /></span></p>
          <dl><div><dt><S k="no" /></dt><dd>RL-R-{a.id.toUpperCase()}</dd></div><div><dt><S k="made" /></dt><dd>{r.made}</dd></div></dl>
        </header>
        <h1><S k="h1" /></h1>
        <p className="rep-place"><Both f={(l) => `${title(a, l)}, ${aimagName(a, l)}`} /></p>
        {r.sample && <p className="rep-sample"><b><S k="sampleTitle" /></b><S k="sampleText" /></p>}

        <section>
          <h2><S k="s1" /></h2>
          <div className="rep-scroll"><table className="rep-sum">
            <thead><tr>{(["plot", "size", "groundH", "plantsH", "tested", "result"] as const).map((k) => <th key={k}><S k={k} /></th>)}</tr></thead>
            <tbody>{r.plots.map((p) => <tr key={p.id}>
              <td><b>{p.id}</b> <Both f={(l) => name(p, l)} /></td><td className="num">{p.ha} <S k="ha" /></td>
              <td><Both f={(l) => ground(p, l)} /></td><td><Both f={(l) => plants(p, l)} /></td><td><Both f={(l) => question(p, l)} /></td><td><Badge p={p} /></td>
            </tr>)}</tbody>
          </table></div>
          <Picture src={`/data/reports/${r.id}-map.webp`} alt={X.mapNote.mn} plots={r.plots.map((p) => ({ o: p.on_map, id: p.id }))} w={1200} h={900} />
          <p className="small"><S k="mapNote" /></p>
        </section>

        <section className="rep-plots">
          <h2><S k="s2" /></h2>
          <p className="small"><S k="tableNote" /></p>
          {r.plots.map((p) => <PlotBlock key={p.id} p={p} r={r} />)}
        </section>

        <section className="rep-keep">
          <h2><S k="s3" /></h2>
          <p className="small"><S k="s3Note" /></p>
          <div className="rep-scroll"><table className="rep-checks">
            <thead><tr><th><S k="item" /></th><th><S k="clause" /></th>{r.plots.map((p) => <th key={p.id}>{p.id}</th>)}</tr></thead>
            <tbody>{CHECKS.map((c) => <tr key={c.what.en}><td><Both f={(l) => c.what[l]} /></td><td>{l10n(c.clause)}</td>{r.plots.map((p) => <td key={p.id} />)}</tr>)}</tbody>
          </table></div>
        </section>

        <section className="rep-keep">
          <h2><S k="s4" /></h2>
          <dl className="rep-law">{LAW.map((x) => <div key={x.ref.en}><dt><Both f={(l) => x.ref[l]} /></dt><dd><Both f={(l) => x.text[l]} /></dd></div>)}</dl>
          <p className="small"><S k="s4Note" /></p>
        </section>

        {/* The last page: the signatures stand at its bottom edge, like on an official paper. */}
        <div className="rep-last">
          <section className="rep-keep">
            <h2><S k="s5" /></h2>
            <ul className="rep-finds">{limits(r, "mn").map((_, i) => <li key={i}><Both f={(l) => limits(r, l)[i]} /></li>)}</ul>
          </section>

          <section className="rep-keep">
            <h2><S k="s6" /></h2>
            <table className="rep-dates"><tbody>{Object.entries(r.dates).map(([y, d]) => <tr key={y}><th>{y}</th><td>{d.map((x) => x.slice(5).replace("-", "/")).join(", ")}</td></tr>)}</tbody></table>
            <p className="small"><S k="source" /></p>
          </section>

          <div className="rep-sign"><b><S k="signs" /></b><p><span><S k="who" /></span></p><p><span><S k="sign" /></span></p></div>
          <footer><S k="foot" /></footer>
        </div>
      </article>
    </main>
  );
}

/** A clause number; the word for "table" is the only part that needs a translation. */
function l10n(clause: string) {
  return <Both f={(l) => (l === "mn" ? clause : clause.replace("хүснэгт", "table"))} />;
}
