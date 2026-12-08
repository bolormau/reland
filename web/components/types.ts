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
  /** Share of points by what happened to them. A change counts only if 2023 and 2026 agree. */
  point_change?: { in_points: number; out_points: number; in_stay_pct: number; in_back_pct: number; out_new_pct: number; ref_new_pct: number } | null;
  priority_rank?: number;
};

export const YEAR = "2019";
export const LAST = "2026";
export const PENDING = "Тооцоолж байна";
export const km2 = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: v < 10 ? 2 : 1, maximumFractionDigits: v < 10 ? 2 : 1 });
/** Unnamed areas get a neutral label. We never guess a name. */
export const title = (a: Area) => a.name ?? `Бүс ${a.id.slice(-2)}`;
export const coords = (a: Area) => `${a.lat.toFixed(3)}° N, ${a.lon.toFixed(3)}° E`;
export const rank = (a: Area) => a.priority_rank ?? a.rank_2019_area;
export const byRank = (areas: Area[]) => [...areas].sort((a, b) => rank(a) - rank(b));

export function changeText(a: Area) {
  switch (a.change_status) {
    case "growth": return `${km2(a.change_km2!)} км² тэлсэн`;
    case "decline": return `${km2(Math.abs(a.change_km2!))} км² багассан`;
    case "unclear": return "Тодорхой өөрчлөлтгүй";
    case "too_small": return "Хэмжихэд хэт жижиг";
    case "unreliable": return "Автоматаар хэмжээгүй";
    default: return PENDING;
  }
}

/** The list, the table and the ranking all use these groups, in this order. */
export const GROUPS: { status: ChangeStatus; name: string; why: string; column: string }[] = [
  { status: "growth", name: "Тэлсэн", why: "Тэлэлт нь тодорхой хэмжигдсэн тул эхэлж шалгах шаардлагатай.", column: "тэлэлт, км²" },
  { status: "decline", name: "Багассан", why: "Талбай нь тодорхой багассан.", column: "өөрчлөлт, км²" },
  { status: "unreliable", name: "Нүдээр шалгах", why: "AI энд уурхайг сайн таниагүй тул хүн зургаар болон газар дээр нь шалгах шаардлагатай.", column: "2019 он, км²" },
  { status: "unclear", name: "Тодорхой өөрчлөлтгүй", why: "Хэмжсэн, гэхдээ алдааны хязгаараас давсан өөрчлөлт илрээгүй.", column: "2019 он, км²" },
  { status: "too_small", name: "Хэт жижиг", why: "0.5 км²-ээс жижиг тул өөрчлөлтийг найдвартай хэмжих боломжгүй.", column: "2019 он, км²" },
];
export const inGroups = (areas: Area[]) => GROUPS.map((g) => ({ ...g, areas: byRank(areas).filter((a) => a.change_status === g.status) })).filter((g) => g.areas.length);
export const groupOf = (a: Area) => GROUPS.find((g) => g.status === a.change_status)!;
const changed = (a: Area) => a.change_status === "growth" || a.change_status === "decline";
export const mainValue = (a: Area) => (changed(a) ? `${a.change_km2! > 0 ? "+" : "−"}${km2(Math.abs(a.change_km2!))}` : km2(a.area_km2[YEAR]));
export type Photo = { date: string; res_m: number };
export type AiPoints = {
  years: number[]; inputs: string[]; cutoff: number;
  points: { lon: number; lat: number; part: "in" | "out" | "ref"; p: number[]; v: number[][] }[];
};
/** What happened to one point since 2019, as known in the given year.
 *  "new" and "back" need the same answer in 2023 and 2026. "once" was seen for the first time in 2026, so nothing confirms it yet.
 *  Points that jump back and forth are left out, because they are probably model mistakes. */
export type Kind = "new" | "stay" | "back" | "once" | null;
export function kindOf(ai: AiPoints, i: number, year: number): Kind {
  const { p, part } = ai.points[i];
  if (part === "ref") return null;
  const [a, b, c] = p.map((v) => v >= ai.cutoff);
  if (a && b && c) return "stay";
  if (a && !b && !c && part === "in") return year >= ai.years[1] ? "back" : "stay"; // in 2019 it was still mine
  if (a || part !== "out" || !c) return null;
  return b ? (year >= ai.years[1] ? "new" : null) : year >= ai.years[2] ? "once" : null;
}
/** The model was run for three years only. Between them, the last measured result stays on the map. */
export const measuredYear = (year: number) => (year >= 2026 ? 2026 : year >= 2023 ? 2023 : 2019);
