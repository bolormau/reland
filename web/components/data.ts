import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Area } from "./types";

/** Reads a file from public/data on the server. Returns null if it has not been made yet. */
export function readData<T>(file: string): T | null {
  const path = join(process.cwd(), "public", "data", file);
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf-8")) as T) : null;
}
export const getAreas = () => readData<Area[]>("mines.json") ?? [];

export type ModelRow = {
  setup: string; features: string; model: string; usable: boolean;
  precision: number; recall: number; f1: number; pr_auc: number; site_f1: number; worst_site_f1: number; far_false_alarm: number;
};
export type ModelData = {
  info: { model: string; setup: string; features: string[]; cutoff: number; train_rows: number; train_sites: number; test_sites: number; scores: Record<string, number> };
  results: ModelRow[];
};
export type Example = { label: number; source: "near" | "far"; lat: number; lon: number; values: Record<string, number> };
