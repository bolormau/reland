import Link from "next/link";
import CountUp from "@/components/CountUp";
import Logo from "@/components/Logo";
import SiteImage from "@/components/SiteImage";
import Compare from "@/components/Compare";
import { Both, T } from "@/components/T";
import { getAreas, newLand, readData, type ModelData } from "@/components/data";
import { byRank, km2, title } from "@/components/types";
import { CONFIRMED, POLYGONS } from "@/lib/expert";
import { t, type Key } from "@/lib/i18n";

type Geo = { features: { properties: { id: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] };
const STEPS: [Key, Key][] = [["step1Title", "step1Text"], ["step2Title", "step2Text"], ["step3Title", "step3Text"]];

/** Old shared links were /#omn-02. They now open the map. */
const OLD_LINKS = `if(/^#omn-\\d+$/.test(location.hash))location.replace("/map"+location.hash)`;

export default function Landing() {
  const areas = getAreas();
  const growing = byRank(areas.filter((a) => a.change_status === "growth"));
  const top = [...growing].sort((a, b) => b.change_km2! - a.change_km2!)[0];
  const unreliable = areas.filter((a) => a.change_status === "unreliable").length;
  const model = readData<ModelData>("model.json");
  const box = top && readData<Record<string, [number, number, number, number]>>("year_boxes.json")?.[top.id];
  const rings = top ? (readData<Geo>("mines.geojson")?.features ?? []).filter((f) => f.properties.id === top.id)
    .flatMap((f) => (f.geometry.type === "Polygon" ? (f.geometry.coordinates as number[][][]) : (f.geometry.coordinates as number[][][][]).flat())) : [];
  const names = Object.keys(CONFIRMED).length;
  const marks = top ? newLand(top.id) : [];

  return (
    <main className="landing">
      <script dangerouslySetInnerHTML={{ __html: OLD_LINKS }} />
      <section className="hero-block">
        <div className="hero-text">
          <p className="brand"><Logo size={30} />ReLand<span className="brand-line"><T k="brandLine" /></span></p>
          <h1><T k="heroTitle" /></h1>
          <p className="lead"><T k="heroLead" /></p>
          <div className="actions">
            <Link className="primary" href="/map"><T k="openMap" /></Link>
            <Link className="secondary" href="/ask"><T k="navAsk" /></Link>
          </div>
        </div>
        {top && box && (
          <figure className="hero-pair">
            <Compare
              before={<SiteImage id={top.id} year={2019} box={box} rings={rings} bbox={top.bbox} caption={false} />}
              after={<SiteImage id={top.id} year={2025} box={box} rings={rings} bbox={top.bbox} marks={marks} caption={false} badge={<Both f={(l) => `+${km2(top.change_km2!)} ${t(l, "km2")}`} />} />}
            />
            <figcaption className="source"><Both f={(l) => t(l, "pairCaption", title(top, l), marks.length)} /></figcaption>
          </figure>
        )}
      </section>

      <section className="landing-grid">
        <div>
          <h2><T k="problemTitle" /></h2>
          <p><T k="problemText" /></p>
        </div>
        <div>
          <h2><T k="doesTitle" /></h2>
          <ol className="landing-steps">{STEPS.map(([h, d], i) => <li key={h}><span className="step-no">{i + 1}</span><b><T k={h} /></b><span><T k={d} /></span></li>)}</ol>
        </div>
      </section>

      <section>
        <div className="title-row"><h2><T k="resultsTitle" /></h2><Link className="secondary" href="/method"><T k="methodLink" /></Link></div>
        <div className="results">
          <article className="panel result">
            <p className="result-big"><CountUp value={growing.length} digits={0} /><small> / {areas.length}</small></p>
            <h3><T k="resultGrowth" /></h3>
            {top && top.change_range_km2 && <p><Both f={(l) => t(l, "resultGrowthTop", title(top, l), km2(top.change_km2!), km2(top.change_range_km2![0]), km2(top.change_range_km2![1]))} /></p>}
            <p className="caveat"><T k="resultGrowthCaveat" /></p>
          </article>
          {model && (
            <article className="panel result">
              <p className="result-big"><CountUp value={model.info.scores.site_f1} digits={2} /></p>
              <h3><T k="resultModel" /></h3>
              <p><T k="resultModelText" a={[model.info.test_sites]} /></p>
              <p className="caveat"><T k="resultModelCaveat" a={[model.info.scores.worst_site_f1.toFixed(2), unreliable]} /></p>
            </article>
          )}
          <article className="panel result">
            <p className="result-big"><CountUp value={names} digits={0} /></p>
            <h3><T k="resultExpert" /></h3>
            <p><T k="resultExpertText" a={[POLYGONS.mines, POLYGONS.all]} /></p>
            <p className="caveat"><T k="resultExpertCaveat" /></p>
          </article>
        </div>
      </section>

      <section className="landing-cta">
        <p className="source"><T k="landingFoot" /></p>
      </section>
    </main>
  );
}
