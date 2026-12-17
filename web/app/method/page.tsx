import type { Metadata } from "next";
import { T } from "@/components/T";
import { getAreas, readData, type Checked, type ModelData } from "@/components/data";
import { CONFIRMED, POLYGONS } from "@/lib/expert";
import type { Key } from "@/lib/i18n";

export const metadata: Metadata = { title: "Арга зүй" };

const STEPS: [Key, Key][] = [["mStep1", "mStep1Text"], ["mStep2", "mStep2Text"], ["mStep3", "mStep3Text"], ["mStep4", "mStep4Text"]];
const LIMITS: Key[] = ["lim1", "lim2", "lim3", "lim4", "lim5", "lim6", "lim7", "lim9", "lim8"];
const FEATURES: Record<string, Key> = { A: "fA", B: "fB", C: "fC", D: "fD", E: "fE", F: "fF", G: "fG" };
const pct = (v: number) => `${(100 * v).toFixed(1)}%`;

export default function Method() {
  const areas = getAreas();
  const count = (s: string) => areas.filter((a) => a.change_status === s).length;
  const m = readData<ModelData>("model.json");
  const c = readData<Checked>("checked_points.json");
  // One row per feature set: the model with the best mean site F1.
  const best = m && Object.values(Object.groupBy(m.results, (r) => r.setup)).map((g) => g!.reduce((a, b) => (b.site_f1 > a.site_f1 ? b : a)));
  const base = m?.results.filter((r) => r.model === "One-feature threshold" && r.usable).reduce((a, b) => (b.site_f1 > a.site_f1 ? b : a));
  return (
    <main className="page">
      <h1><T k="methodTitle" /></h1>
      <p className="lead"><T k="methodLead" /></p>

      <section className="steps">
        {STEPS.map(([t, d], i) => <div className="panel" key={t}><p className="muted">{i + 1}</p><h2><T k={t} /></h2><p><T k={d} /></p></div>)}
      </section>

      <section className="panel">
        <h2><T k="scoresTitle" /></h2>
        {m && best && base ? (
          <>
            <p><T k="scoresText" a={[m.info.test_sites, m.info.model, m.info.scores.site_f1.toFixed(2), base.site_f1.toFixed(2), m.info.scores.worst_site_f1.toFixed(2)]} /></p>
            <div className="table-wrap">
              <table>
                <thead><tr><th><T k="thFeatures" /></th><th><T k="thBestModel" /></th><th className="num"><T k="thSiteF1" /></th><th className="num"><T k="thPrecision" /></th><th className="num"><T k="thRecall" /></th><th className="num"><T k="thFalse" /></th></tr></thead>
                <tbody>
                  {best.map((r) => {
                    const chosen = r.setup === m.info.setup && r.model === m.info.model;
                    return (
                      <tr key={r.setup} className={chosen ? "chosen" : ""}>
                        <td><T k={FEATURES[r.setup]} />{chosen && <span className="tag"><T k="usedInApp" /></span>}</td><td>{r.model}</td>
                        <td className="num">{r.site_f1.toFixed(2)}</td><td className="num">{pct(r.precision)}</td><td className="num">{pct(r.recall)}</td><td className="num">{pct(r.far_false_alarm)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="source"><T k="falseNote" /></p>
          </>
        ) : <p><T k="scoresPending" /></p>}
      </section>

      {c && (
        <section className="panel">
          <h2><T k="checkedTitle" /></h2>
          <p><T k="checkedText" a={[c.year, c.points, c.sure, c.agree_pct, c.agree_of]} /></p>
          <div className="table-wrap">
            <table>
              <thead><tr><th><T k="thWhere" /></th><th className="num"><T k="thFoundMine" /></th><th className="num"><T k="thRightMine" /></th></tr></thead>
              <tbody>
                {([["ckLargest", c.largest3], ["ckOthers", c.others], ["ckAll", c]] as const).map(([k, s]) => (
                  <tr key={k}><td><T k={k} /></td><td className="num">{s.found_pct}% ({s.found_range.join("–")})</td><td className="num">{s.right_when_mine_pct}% ({s.right_when_mine_range.join("–")})</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="source"><T k="checkedNote" a={[c.before.found_pct, c.found_pct, c.before.tavan_found_pct, c.tavan_found_pct]} /></p>
        </section>
      )}

      {areas.some((a) => a.change_status) && (
        <section className="panel">
          <h2><T k="measuredTitle" /></h2>
          <dl className="facts">
            <div><dt><T k="cGrowth" /></dt><dd>{count("growth")}</dd></div>
            <div><dt><T k="cDecline" /></dt><dd>{count("decline")}</dd></div>
            <div><dt><T k="cUnclear" /></dt><dd>{count("unclear")}</dd></div>
            <div><dt><T k="cUnreliable" /></dt><dd>{count("unreliable")}</dd></div>
            <div><dt><T k="cTooSmall" /></dt><dd>{count("too_small")}</dd></div>
          </dl>
        </section>
      )}

      <section className="panel">
        <h2><T k="expertTitle" /></h2>
        <p><T k="expertText" a={[Object.values(CONFIRMED).join(", "), POLYGONS.mines, POLYGONS.all]} /></p>
        <p className="source"><T k="expertLimit" /></p>
      </section>
      <section className="panel"><h2><T k="limitsTitle" /></h2><ul className="plain">{LIMITS.map((l) => <li key={l}><T k={l} /></li>)}</ul></section>
      <section className="panel">
        <h2><T k="sourcesTitle" /></h2>
        <ul className="plain">
          <li>Sentinel-2 (Copernicus), Cloud Score+ — Google Earth Engine</li>
          <li>The AlphaEarth Foundations Satellite Embedding dataset is produced by Google and Google DeepMind (CC BY 4.0)</li>
          <li><T k="srcBorders" />: Maus et al. (2022), PANGAEA, CC BY-SA 4.0</li>
          <li><T k="srcDem" />: Copernicus DEM GLO-30</li>
          <li><T k="srcYearly" />: <a href="https://cloudless.eox.at">EOxCloudless</a> by EOX IT Services GmbH (modified Copernicus Sentinel data 2019–2025), CC BY-NC-SA 4.0</li>
          <li><T k="srcSharp" />: Esri World Imagery, Esri World Elevation</li>
        </ul>
      </section>
    </main>
  );
}
