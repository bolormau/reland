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
  veg_ratio?: Record<string, number>;
  priority_score?: number | null;
  priority_parts?: { growth: number; vegetation: number; size: number };
  priority_rank?: number;
};

export const YEAR = "2019";
export const PENDING = "Тооцоолж байна";
export const km2 = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: v < 10 ? 2 : 1, maximumFractionDigits: v < 10 ? 2 : 1 });
/** Unnamed areas get a neutral label. We never guess a name. */
export const title = (a: Area) => a.name ?? `Бүс ${a.id.slice(-2)}`;
export const coords = (a: Area) => `${a.lat.toFixed(3)}° N, ${a.lon.toFixed(3)}° E`;
export const rank = (a: Area) => a.priority_rank ?? a.rank_2019_area;
export const byRank = (areas: Area[]) => [...areas].sort((a, b) => rank(a) - rank(b));
export const hasPriority = (areas: Area[]) => areas.every((a) => a.priority_rank !== undefined);
export const lastYear = (a: Area) => Object.keys(a.veg_ratio ?? {}).sort().at(-1);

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

/** The short value in the map list. A dash means we have no reliable measurement. */
export function changeShort(a: Area) {
  if (a.change_status === "growth") return `+${km2(a.change_km2!)}`;
  if (a.change_status === "decline") return `−${km2(Math.abs(a.change_km2!))}`;
  return "–";
}
export type Photo = { date: string; res_m: number };
export type AiPoints = {
  years: number[]; inputs: string[]; cutoff: number;
  points: { lon: number; lat: number; part: "in" | "out" | "ref"; p: number[]; v: number[][] }[];
};
