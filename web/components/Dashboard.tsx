"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AreaCard from "./AreaCard";
import { Icon } from "./Globe";
import Intro from "./Intro";
import Timeline, { STOPS, type Mode } from "./Timeline";
import { byRank, inGroups, mainValue, measuredYear, rank, title, type AiPoints, type Area, type Photo } from "./types";

const Globe = dynamic(() => import("./Globe"), { ssr: false });

export default function Dashboard({ areas: input, photos, boxes }: { areas: Area[]; photos: Record<string, Photo>; boxes: Record<string, [number, number, number, number]> }) {
  const areas = useMemo(() => byRank(input), [input]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [intro, setIntro] = useState(false);
  const [mode, setMode] = useState<Mode>("photo");
  const [stop, setStop] = useState<number | null>(null);
  const [ai, setAi] = useState<{ id: string; data: AiPoints } | null>(null);
  const [loadedYear, setLoadedYear] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const wasSelected = useRef(false);
  const selected = areas.find((a) => a.id === selectedId) ?? null;
  const found = areas.filter((a) => title(a).toLowerCase().includes(query.trim().toLowerCase()));

  const most = Math.max(...areas.map((a) => (a.change_status === "growth" ? a.change_km2! : 0)));

  // The API sleeps when nobody uses it. This wakes it, so the first real request is fast.
  useEffect(() => { fetch("/api/health").catch(() => {}); }, []);
  // Each area has its own link, e.g. /#omn-02, so an inspector can share it.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (areas.some((x) => x.id === id)) setSelectedId(id);
    else if (!sessionStorage.getItem("intro-seen")) setIntro(true);
    if (window.innerWidth <= 800) setListOpen(false);
  }, [areas]);
  useEffect(() => {
    if (selectedId) window.history.replaceState(null, "", `#${selectedId}`);
    else if (wasSelected.current) window.history.replaceState(null, "", window.location.pathname);
    wasSelected.current = selectedId !== null;
    if (selectedId) listRef.current?.querySelector(`[data-id="${selectedId}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  // In the AI view the 2026 result is shown on the sharpest photo, because no yearly image exists for 2026.
  const year = mode !== "photo" && stop === 2026 ? null : stop;
  useEffect(() => {
    if (mode === "photo" || !selectedId || ai?.id === selectedId) return;
    let off = false;
    fetch(`/data/points/${selectedId}.json`).then((r) => r.json()).then((data) => { if (!off) setAi({ id: selectedId, data }); }).catch(() => { if (!off) setMode("photo"); });
    return () => { off = true; };
  }, [mode, selectedId, ai]);

  // Play moves on only after the year on screen has really loaded.
  useEffect(() => {
    if (!playing || loadedYear !== year) return;
    const next = STOPS[mode][STOPS[mode].indexOf(stop) + 1];
    const timer = setTimeout(() => (next ? setStop(next) : setPlaying(false)), mode === "ai" || (mode === "change" && stop === measuredYear(stop ?? 0)) ? 2000 : 1100);
    return () => clearTimeout(timer);
  }, [playing, mode, stop, year, loadedYear]);

  const pick = useCallback((s: number | null) => { setPlaying(false); setStop(s); }, []);
  const changeMode = useCallback((m: Mode) => { setPlaying(false); setMode(m); setStop(m === "photo" ? null : 2026); }, []);
  const yearFailed = useCallback(() => changeMode("photo"), [changeMode]);
  const play = () => {
    if (playing) return setPlaying(false);
    const numbers = STOPS[mode].filter((s) => s !== null);
    if (stop === null || stop === numbers.at(-1)) setStop(numbers[0]);
    setPlaying(true);
  };
  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    changeMode("photo"); // every area opens with the sharpest photo
    if (id && window.innerWidth <= 800) setListOpen(false);
  }, [changeMode]);
  // Moving the map onto another mine keeps the year and the view. Only the mine changes.
  const focusArea = (id: string) => {
    setPlaying(false); setSelectedId(id);
    if (mode === "change" && !areas.find((a) => a.id === id)?.point_change) changeMode("photo");
  };
  const closeIntro = () => { sessionStorage.setItem("intro-seen", "1"); setIntro(false); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && select(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [select]);

  return (
    <main className={`app${intro ? " with-intro" : ""}${listOpen ? " list-open" : ""}${selected ? " card-open" : ""}`}>
      <Globe areas={areas} selectedId={selectedId} onSelect={select} onFocusArea={focusArea} year={year} ai={mode !== "photo" && ai?.id === selectedId ? ai!.data : null} aiYear={measuredYear(stop ?? 2026)} change={mode === "change"} boxes={boxes} onYearLoaded={setLoadedYear} onYearFailed={yearFailed} />

      {listOpen ? (
        <section className="glass sidebar left" aria-label="Уурхайн бүсийн жагсаалт">
          <header className="side-head">
            <h1>Хаана түрүүлж шалгах вэ?</h1>
            <button className="icon-button" onClick={() => setListOpen(false)} aria-label="Жагсаалтыг хаах" title="Жагсаалтыг хаах"><Icon d="M11 4L6 9l5 5" /></button>
          </header>
          <input className="search" type="search" placeholder="Бүс хайх" aria-label="Бүс хайх" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="list" ref={listRef}>
            {inGroups(found).map((g) => (
              <section key={g.status} aria-label={g.name}>
                <p className="list-label" title={g.why}><span><b>{g.name}</b> {g.areas.length}</span><span>{g.column}</span></p>
                <ol>
                  {g.areas.map((a) => (
                    <li key={a.id}>
                      <button data-id={a.id} className={`row ${g.status}`} title={g.why} aria-pressed={a.id === selectedId} onClick={() => select(a.id === selectedId ? null : a.id)}>
                        <span className="rank">{rank(a)}</span>
                        <span className="row-title">{title(a)}</span>
                        <span className="row-value">{mainValue(a)}</span>
                        {g.status === "growth" && <span className="bar" aria-hidden><i style={{ width: `${(100 * a.change_km2!) / most}%` }} /></span>}
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            {!found.length && <p className="empty">Ийм нэртэй бүс алга.</p>}
          </div>
          <button className="about" onClick={() => setIntro(true)}>ReLand гэж юу вэ?</button>
        </section>
      ) : (
        <button className="glass open-list" onClick={() => setListOpen(true)}><Icon d="M3 5h12M3 9h12M3 13h8" />Жагсаалт</button>
      )}

      {selected && <AreaCard area={selected} onClose={() => select(null)} comparing={mode === "change"} onCompare={() => { changeMode("change"); setStop(2019); setPlaying(true); }} playing={playing} onPlay={play} />}
      {selected && boxes[selected.id] && <Timeline mode={mode} stop={stop} loading={loadedYear !== year} playing={playing} photo={photos[selected.id]} area={selected} onMode={changeMode} onStop={pick} onPlay={play} />}
      {intro && <Intro areas={areas} onClose={closeIntro} />}
    </main>
  );
}
