export type Area = {
  id: string;
  name: string | null;
  aimag: string;
  lat: number;
  lon: number;
  bbox: [number, number, number, number];
  polygons: number;
  area_km2: Record<string, number>;
  change_pct: number | null;
  ndvi_recovery: number | null;
  rank_2019_area: number;
};

export const YEAR = "2019";
export const km2 = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: v < 10 ? 2 : 1, maximumFractionDigits: v < 10 ? 2 : 1 });
/** Unnamed areas get a neutral label. We never guess a name. */
export const title = (a: Area) => a.name ?? `${a.rank_2019_area}-р бүс`;
export const coords = (a: Area) => `${a.lat.toFixed(3)}° N, ${a.lon.toFixed(3)}° E`;
