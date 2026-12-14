"use client";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";

/** Line chart for one measure over time. Values stand under the axis, so no label covers a line. */
type Props = { title: string; note: string; data: Record<string, number>; digits: number; range?: [number, number]; line?: number };

export default function Trend({ title, note, data, digits, range, line }: Props) {
  const lang = useLang();
  const years = Object.keys(data).map(Number).sort();
  const first = years[0], last = years[years.length - 1];
  const max = Math.max(...Object.values(data), line ?? 0, range?.[1] ?? 0) * 1.06;
  const x = (y: number) => 16 + ((y - first) / (last - first)) * 248;
  const y = (v: number) => 96 - (v / max) * 88;
  const path = years.map((yr, i) => `${i ? "L" : "M"}${x(yr)} ${y(data[yr])}`).join("");
  return (
    <figure className="trend">
      <figcaption>{title}<small>{note}</small></figcaption>
      <svg viewBox="0 0 280 136" role="img" aria-label={`${title}: ${years.map((yr) => t(lang, "trendAria", yr, data[yr].toFixed(digits))).join(", ")}`}>
        <path d="M0 96H280" className="axis" />
        {line !== undefined && <path d={`M0 ${y(line)}H280`} className="ref" />}
        <path d={`${path}L${x(last)} 96L${x(first)} 96Z`} className="under" />
        {range && <path d={`M${x(last)} ${y(range[0])}V${y(range[1])}M${x(last) - 5} ${y(range[0])}h10M${x(last) - 5} ${y(range[1])}h10`} className="range" />}
        <path d={path} pathLength={1} className="line" />
        {years.map((yr) => {
          // With a value every year (8 points) the labels would touch, so only the ends get the value and the full year.
          const end = yr === first || yr === last || years.length <= 5;
          return (
            <g key={yr}>
              <circle cx={x(yr)} cy={y(data[yr])} r={years.length > 5 ? 3 : 4} className={yr === last ? "now" : ""}><title>{`${yr}: ${data[yr].toFixed(digits)}`}</title></circle>
              {end && <text x={x(yr)} y={114} className="value">{data[yr].toFixed(digits)}</text>}
              <text x={x(yr)} y={130}>{end ? yr : `’${String(yr).slice(2)}`}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
