import type { Metadata } from "next";
import Link from "next/link";
import { Both, T } from "@/components/T";
import { getAreas } from "@/components/data";
import { t } from "@/lib/i18n";
import { inGroups, km2, LAST, mainValue, rank, title, YEAR } from "@/components/types";

export const metadata: Metadata = { title: "Бүсүүд" };

export default function Areas() {
  const groups = inGroups(getAreas());
  const total = groups.reduce((n, g) => n + g.areas.length, 0);
  return (
    <main className="page">
      <h1><T k="areasTitle" a={[total]} /></h1>
      <p className="lead"><T k="areasLead" /></p>
      <div className="split" role="img" aria-label={groups.map((g) => `${t("mn", g.name)} / ${t("en", g.name)}: ${g.areas.length}`).join(", ")}>
        {groups.map((g) => <div key={g.status} className={g.status} style={{ flexGrow: g.areas.length }}><b>{g.areas.length}</b><span><T k={g.name} /></span></div>)}
      </div>
      {groups.map((g) => (
        <section className="panel" key={g.status}>
          <h2><T k={g.name} /></h2>
          <p className="muted"><T k={g.why} /></p>
          <div className="table-wrap">
            <table>
              <thead><tr>
                <th className="narrow-col"><T k="thNo" /></th><th><T k="thArea" /></th><th className="num"><T k="thArea2019" a={[YEAR]} /></th>
                {g.status === "growth" && <><th className="num"><T k="thGrowth" a={[LAST]} /></th><th className="num"><T k="thRange" /></th></>}
                {g.areas[0].point_change && <><th className="num"><T k="kStay" /></th><th className="num"><T k="kBack" /></th></>}
                {g.status === "unreliable" && <th className="num"><T k="thFound" /></th>}
              </tr></thead>
              <tbody>
                {g.areas.map((a) => (
                  <tr key={a.id}>
                    <td className="muted">{rank(a)}</td>
                    <td><Link href={`/areas/${a.id}`}><Both f={(l) => title(a, l)} /></Link></td>
                    <td className="num">{km2(a.area_km2[YEAR])}</td>
                    {g.status === "growth" && <><td className="num"><b>{mainValue(a)}</b>{a.size_check && <sup className="size-flag" title={t("mn", "sizeTag")}><Both f={(l) => t(l, "sizeTag")} /></sup>}</td><td className="num muted">{km2(a.change_range_km2![0])} – {km2(a.change_range_km2![1])}</td></>}
                    {a.point_change && <><td className="num">{Math.round(a.point_change.in_stay_pct)}%</td><td className="num">{a.point_change.in_back_pct}%</td></>}
                    {g.status === "unreliable" && <td className="num">{Math.round(100 * a.found_2019!)}%</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <p className="source"><T k="areasNote" /> <Link href="/method"><T k="methodLink" /></Link></p>
    </main>
  );
}
