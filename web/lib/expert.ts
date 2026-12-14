import names from "./expert/mine_names.json";
import polygons from "./expert/polygon_check.json";
import areaNotes from "./expert/area_notes.json";
import type { Key, Lang } from "./i18n";

/** From the expert review in data/expert (copied by scripts/copy-expert.mjs). Preliminary: checked on 10 m images, not on site. */
type NameRow = { name: string | null; sure: boolean };
const areas = names.areas as Record<string, NameRow>;

/** Areas whose names the expert confirmed, with the English name. */
export const CONFIRMED: Record<string, string> = Object.fromEntries(
  Object.entries(areas).filter(([, a]) => a.sure && a.name).map(([id, a]) => [id, a.name!]),
);
export const isConfirmed = (id: string) => id in CONFIRMED;

/** Short expert caveats shown on an area's card and sheet. One source for the API and the web: data/expert/area_notes.json. */
export const NOTES = areaNotes.notes as Record<string, Record<Lang, string>>;
/** The extra field check each note calls for on the inspection sheet. */
export const NOTE_CHECKS: Record<string, Key> = { "omn-03": "chkGap", "omn-06": "chkExplore", "omn-07": "chkExplore" };

const checked = Object.values(polygons.polygons as Record<string, { is_mine: string }>);
export const POLYGONS = { all: checked.length, mines: checked.filter((p) => p.is_mine === "yes").length };
