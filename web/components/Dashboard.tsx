"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AreaCard from "./AreaCard";
import { byRank, changeText, coords, hasPriority, km2, rank, title, YEAR, type Area } from "./types";

const Globe = dynamic(() => import("./Globe"), { ssr: false });
const TOP = 10;

export default function Dashboard({ areas: input }: { areas: Area[] }) {
  const areas = useMemo(() => byRank(input), [input]);
  const prioritised = hasPriority(areas);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const wasSelected = useRef(false);
  const selected = areas.find((a) => a.id === selectedId) ?? null;
  const total = areas.reduce((sum, a) => sum + a.area_km2[YEAR], 0);
  const weight = (a: Area) => (prioritised ? a.priority_score! : a.area_km2[YEAR]);
  const largest = weight(areas[0]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    // A map click can select an area below the top 10, so open the full list for it.
    const area = areas.find((a) => a.id === id);
    if (area && rank(area) > TOP) setShowAll(true);
  }, [areas]);

  // Each area has its own link, e.g. /#omn-02, so an inspector can share it.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (areas.some((x) => x.id === id)) select(id);
  }, [areas, select]);
  useEffect(() => {
    if (selectedId) window.history.replaceState(null, "", `#${selectedId}`);
    else if (wasSelected.current) window.history.replaceState(null, "", window.location.pathname);
    wasSelected.current = selectedId !== null;
  }, [selectedId]);

  useEffect(() => {
    if (selectedId) listRef.current?.querySelector(`[data-id="${selectedId}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId, showAll]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelectedId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="app">
      <Globe areas={areas} selectedId={selectedId} onSelect={select} />

      <section className="glass list-panel" aria-label="Уурхайн бүсийн жагсаалт">
        <header className="list-head">
          <p className="brand">ReLand</p>
          <h1>{prioritised ? "Хаана түрүүлж шалгах вэ?" : "Өмнөговийн уурхайн бүсүүд"}</h1>
          <p className="muted">
            Өмнөговийн {areas.length} бүс, нийт {km2(total)} км².{" "}
            {prioritised ? "Тэлэлт, ургамал, хэмжээгээр эрэмбэлсэн." : `${YEAR} оны зурагласан талбайгаар эрэмбэлсэн.`}
          </p>
        </header>
        <ol className="list" ref={listRef}>
          {(showAll ? areas : areas.slice(0, TOP)).map((a) => (
            <li key={a.id}>
              <button data-id={a.id} className="row" aria-pressed={a.id === selectedId} onClick={() => select(a.id === selectedId ? null : a.id)}>
                <span className="rank">{rank(a)}</span>
                <span className="row-main">
                  <span className="row-title">{title(a)}</span>
                  <span className="row-sub">{prioritised ? changeText(a) : coords(a)}</span>
                </span>
                <span className="row-value">{km2(a.area_km2[YEAR])}<small> км²</small></span>
                <span className="bar" aria-hidden><i style={{ width: `${Math.max(1, (100 * weight(a)) / largest)}%` }} /></span>
              </button>
            </li>
          ))}
        </ol>
        <button className="text-button" onClick={() => setShowAll((v) => !v)}>
          {showAll ? `Эхний ${TOP}-ыг харах` : `Бүх ${areas.length} бүсийг харах`}
        </button>
      </section>

      {selected && <AreaCard area={selected} onClose={() => setSelectedId(null)} />}
    </main>
  );
}
