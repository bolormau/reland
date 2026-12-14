"use client";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import { T } from "./T";
import type { Area } from "./types";

const pct = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)}%`;

/** What happened to the sampled points. Shares of points, not km², because the model also makes mistakes. */
export default function LandChange({ change: c }: { change: NonNullable<Area["point_change"]> }) {
  const lang = useLang();
  const other = Math.max(0, 100 - c.in_stay_pct - c.in_back_pct);
  return (
    <figure className="land">
      <figcaption><T k="landBackQ" /><small><T k="landIn" /></small></figcaption>
      <div className="stack" role="img" aria-label={`${t(lang, "kStay")} ${pct(c.in_stay_pct)}, ${t(lang, "kBack")} ${pct(c.in_back_pct)}, ${t(lang, "kUnclear")} ${pct(other)}`}>
        <i className="stay" style={{ flexGrow: c.in_stay_pct }} /><i className="back" style={{ flexGrow: c.in_back_pct }} /><i className="other" style={{ flexGrow: other }} />
      </div>
      <dl>
        <div><dt><i className="key-dot stay" /><T k="kStay" /></dt><dd>{pct(c.in_stay_pct)}</dd></div>
        <div><dt><i className="key-dot back" /><T k="kBack" /></dt><dd>{pct(c.in_back_pct)}</dd></div>
        <div className="dim"><dt><i className="key-dot none" /><T k="kUnclear" /></dt><dd>{pct(other)}</dd></div>
      </dl>
      <figcaption><T k="landNewQ" /><small><T k="landOut" /></small></figcaption>
      <dl>
        <div><dt><i className="key-dot new" /><T k="kNew" /></dt><dd>{pct(c.out_new_pct)}</dd></div>
      </dl>
      <p className="land-note">{c.out_new_pct === 0 ? <T k="landNone" /> : <T k="landRef" a={[pct(c.ref_new_pct), c.out_new_pct >= 2 * c.ref_new_pct]} />}</p>
    </figure>
  );
}
