"use client";
import { useEffect, useState } from "react";

/** The day the sheet is opened or printed. Pages are built in advance, so the server cannot know it. */
export default function SheetDate() {
  const [day, setDay] = useState("");
  useEffect(() => { setDay(new Intl.DateTimeFormat("sv-SE").format(new Date())); }, []);
  return <>{day || "…"}</>;
}
