// The expert review lives in data/expert at the repo root. Vercel builds from web/ only,
// so we keep a copy in lib/expert and refresh it whenever the source is there.
import { copyFileSync, existsSync } from "node:fs";
for (const file of ["mine_names.json", "polygon_check.json", "area_notes.json"]) {
  const from = `../data/expert/${file}`;
  if (existsSync(from)) copyFileSync(from, `lib/expert/${file}`);
}
console.log("Expert review copied to lib/expert");
