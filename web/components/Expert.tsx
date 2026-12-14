"use client";
import { NOTES } from "@/lib/expert";
import { T } from "./T";

/** The expert's caveat for this area, if there is one. */
export function ExpertNote({ id }: { id: string }) {
  const note = NOTES[id];
  return note ? <p className="expert-note"><b><T k="expertNote" />:</b> <T k={note} /></p> : null;
}
