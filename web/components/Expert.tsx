"use client";
import { isConfirmed, NOTES } from "@/lib/expert";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import { T } from "./T";

/** The expert's confirmation of the name, as a small tag. */
export function ExpertTag({ id }: { id: string }) {
  const lang = useLang();
  return isConfirmed(id) ? <span className="tag expert" title={t(lang, "expertTip")}>✓ <T k="expertConfirmed" /></span> : null;
}

/** The expert's caveat for this area, if there is one. */
export function ExpertNote({ id }: { id: string }) {
  const note = NOTES[id];
  return note ? <p className="expert-note"><b><T k="expertNote" />:</b> <T k={note} /></p> : null;
}
