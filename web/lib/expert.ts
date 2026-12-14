import names from "./expert/mine_names.json";
import polygons from "./expert/polygon_check.json";
import type { Key } from "./i18n";

/** From the expert review in data/expert (copied by scripts/copy-expert.mjs). Preliminary: checked on 10 m images, not on site. */
type NameRow = { name: string | null; sure: boolean };
const areas = names.areas as Record<string, NameRow>;

/** Areas whose names the expert confirmed, with the English name. */
export const CONFIRMED: Record<string, string> = Object.fromEntries(
  Object.entries(areas).filter(([, a]) => a.sure && a.name).map(([id, a]) => [id, a.name!]),
);
export const isConfirmed = (id: string) => id in CONFIRMED;

/** Short expert caveats shown on an area's card and sheet. */
export const NOTES: Record<string, Key> = { "omn-03": "noteBorderGap", "omn-06": "noteExploration", "omn-07": "noteExploration" };

const checked = Object.values(polygons.polygons as Record<string, { is_mine: string }>);
export const POLYGONS = { all: checked.length, mines: checked.filter((p) => p.is_mine === "yes").length };
