import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { kindOf, LAST, type AiPoints, type Area } from "./types";

/** Reads a file from public/data on the server. Returns null if it has not been made yet. */
export function readData<T>(file: string): T | null {
  const path = join(process.cwd(), "public", "data", file);
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf-8")) as T) : null;
}
export const getAreas = () => readData<Area[]>("mines.json") ?? [];

/** Up to n places to visit: the new-land points with the most new-land neighbours within 300 m, at least 500 m apart. */
export function newSpots(marks: [number, number][], n = 3): [number, number][] {
  const m = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110540);
  const ranked = marks.map((p) => ({ p, near: marks.filter((q) => m(p, q) < 300).length })).sort((a, b) => b.near - a.near);
  const out: [number, number][] = [];
  for (const { p } of ranked) if (out.length < n && out.every((q) => m(p, q) >= 500)) out.push(p);
  return out;
}

/** Sample points outside the 2019 border that the model calls new mine land in both 2023 and 2025, as [lon, lat]. */
export function newLand(id: string): [number, number][] {
  const ai = readData<AiPoints>(`points/${id}.json`);
  return ai ? ai.points.flatMap((p, i) => (kindOf(ai, i, Number(LAST)) === "new" ? [[p.lon, p.lat] as [number, number]] : [])) : [];
}

export type ModelRow = {
  setup: string; features: string; model: string; usable: boolean;
  precision: number; recall: number; f1: number; pr_auc: number; site_f1: number; worst_site_f1: number; far_false_alarm: number;
};
export type ModelData = {
  info: { model: string; setup: string; features: string[]; cutoff: number; train_rows: number; train_sites: number; test_sites: number; scores: Record<string, number> };
  results: ModelRow[];
};
/** The result of the 300 points of 2025 that people checked by eye. Written by ml/score_check_points.py. */
type Share = { found_pct: number; found_range: [number, number]; right_when_mine_pct: number; right_when_mine_range: [number, number] };
export type Checked = Share & {
  year: number; points: number; sure: number; agree_pct: number; agree_of: number; false_alarm_pct: number; tavan_found_pct: number;
  largest3: Share; others: Share; before: { found_pct: number; false_alarm_pct: number; tavan_found_pct: number };
};
export type Example = { label: number; source: "near" | "far"; lat: number; lon: number; values: Record<string, number> };
