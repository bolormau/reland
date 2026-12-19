import { CONFIRMED } from "@/lib/expert";
import { t, type Key, type Lang } from "@/lib/i18n";

export type ChangeStatus = "growth" | "decline" | "unclear" | "too_small" | "unreliable";
export type Area = {
  id: string;
  name: string | null;
  aimag: string;
  lat: number;
  lon: number;
  bbox: [number, number, number, number];
  polygons: number;
  area_km2: Record<string, number>;
  rank_2019_area: number;
  // Written by ml/build_changes.py. Missing until the yearly values are calculated.
  model_area_km2?: Record<string, number> | null;
  change_km2?: number | null;
  change_range_km2?: [number, number] | null;
  change_status?: ChangeStatus;
  found_2019?: number;
  /** From the yearly measurement (one AI run per summer). Absent until that data is merged. */
  trend?: { km2_per_year: number; range: [number, number]; years: number[] } | null;
  cloudy_years?: number[];
  /** Share of points by what happened to them. A change counts only if 2023 and 2025 agree. */
  point_change?: { in_points: number; out_points: number; in_stay_pct: number; in_back_pct: number; out_new_pct: number; ref_new_pct: number } | null;
  priority_rank?: number;
  /** The growth is visible, but the checked points do not support its size. The app shows the km² with a mark and asks a person to check it. */
  size_check?: { by_eye_km2: number; by_eye_range_km2: [number, number]; points: number } | null;
};

export const YEAR = "2019";
export const LAST = "2025";
export const km2 = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: v < 10 ? 2 : 1, maximumFractionDigits: v < 10 ? 2 : 1 });
/** Unnamed areas get a neutral label. We never guess a name. English names come from the expert review. */
export const title = (a: Area, lang: Lang = "mn") =>
  lang === "en" ? CONFIRMED[a.id] ?? t("en", "areaName", a.id.slice(-2)) : a.name ?? t("mn", "areaName", a.id.slice(-2));
/** Province names come from the data in Mongolian. */
const AIMAG_EN: Record<string, string> = { "Өмнөговь": "Ömnögovi" };
export const aimagName = (a: Area, lang: Lang) => (lang === "en" ? AIMAG_EN[a.aimag] ?? a.aimag : a.aimag);
/** One line on the yearly trend, or null when the area has none. */
export const trendText = (a: Area, l: Lang) => {
  const tr = a.trend;
  if (!tr) return null;
  const f = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2);
  return t(l, "trendLine", tr.years.length, f(tr.km2_per_year), tr.range[0].toFixed(2), tr.range[1].toFixed(2), tr.range[0] > 0 ? "up" : tr.range[1] < 0 ? "down" : "none");
};
export const coords = (a: Area) => `${a.lat.toFixed(3)}° N, ${a.lon.toFixed(3)}° E`;
export const rank = (a: Area) => a.priority_rank ?? a.rank_2019_area;
export const byRank = (areas: Area[]) => [...areas].sort((a, b) => rank(a) - rank(b));

export function changeText(a: Area, lang: Lang) {
  switch (a.change_status) {
    case "growth": return t(lang, "chGrowth", km2(a.change_km2!));
    case "decline": return t(lang, "chDecline", km2(Math.abs(a.change_km2!)));
    case "unclear": return t(lang, "chUnclear");
    case "too_small": return t(lang, "chTooSmall");
    case "unreliable": return t(lang, "chUnreliable");
    default: return t(lang, "pending");
  }
}

/** The list, the table and the ranking all use these groups, in this order. */
export const GROUPS: { status: ChangeStatus; name: Key; why: Key; column: Key }[] = (["growth", "decline", "unreliable", "unclear", "too_small"] as const).map(
  (status) => ({ status, name: `g_${status}`, why: `g_${status}_why`, column: `g_${status}_col` }),
);
export const inGroups = (areas: Area[]) => GROUPS.map((g) => ({ ...g, areas: byRank(areas).filter((a) => a.change_status === g.status) })).filter((g) => g.areas.length);
export const groupOf = (a: Area) => GROUPS.find((g) => g.status === a.change_status)!;
const changed = (a: Area) => a.change_status === "growth" || a.change_status === "decline";
export const mainValue = (a: Area) => (changed(a) ? `${a.change_km2! > 0 ? "+" : "−"}${km2(Math.abs(a.change_km2!))}` : km2(a.area_km2[YEAR]));
/** One sentence on why the km² needs a check, or null. */
export const sizeNote = (a: Area, l: Lang) => {
  const s = a.size_check;
  if (!s || !a.model_area_km2) return null;
  const f = (v: number) => v.toFixed(1);
  return t(l, "sizeNote", s.points, f(s.by_eye_km2), f(s.by_eye_range_km2[0]), f(s.by_eye_range_km2[1]), f(a.model_area_km2[LAST]));
};
export type Photo = { date: string; res_m: number };
export type AiPoints = {
  years: number[]; inputs: string[]; cutoff: number;
  points: { lon: number; lat: number; part: "in" | "out" | "ref"; p: number[]; v: number[][] }[];
};
/** What happened to one point since 2019, as known in the given year.
 *  Works with 3 measured years (2019, 2023, 2025) or one per summer; only those three are compared.
 *  "new" and "back" need the same answer in 2023 and 2025. "once" was seen for the first time in 2025, so nothing confirms it yet.
 *  Points that jump back and forth are left out, because they are probably model mistakes. */
export type Kind = "new" | "stay" | "back" | "once" | null;
export function kindOf(ai: AiPoints, i: number, year: number): Kind {
  const { p, part } = ai.points[i];
  if (part === "ref") return null;
  const [a, b, c] = [FIRST, MID, LATEST].map((y) => p[ai.years.indexOf(y)] >= ai.cutoff);
  if (a && b && c) return "stay";
  if (a && !b && !c && part === "in") return year >= MID ? "back" : "stay"; // in 2019 it was still mine
  if (a || part !== "out" || !c) return null;
  return b ? (year >= MID ? "new" : null) : year >= LATEST ? "once" : null;
}
const FIRST = 2019, MID = 2023, LATEST = 2025;
/** The years the model was run for, until a points file says otherwise. */
export const MEASURED = [FIRST, MID, LATEST];
/** The given year if the model was run for it, else the latest measured year before it. That result stays on the map. */
export const measuredYear = (year: number, years: number[] = MEASURED) =>
  [...years].sort((x, y) => x - y).filter((y) => y <= year).at(-1) ?? years[0];
