"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { t } from "@/lib/i18n";
import { useLang } from "@/lib/prefs";
import AreaCard from "./AreaCard";
import { T } from "./T";
import { Icon, type MapHandle } from "./Globe";
import Timeline, { stopsFor, type Mode } from "./Timeline";
import { byRank, inGroups, mainValue, MEASURED, measuredYear, rank, title, type AiPoints, type Area, type Photo } from "./types";

const Globe = dynamic(() => import("./Globe"), { ssr: false });
const HandControl = dynamic(() => import("./HandControl"), { ssr: false });

export default function Dashboard({ areas: input, photos, boxes }: { areas: Area[]; photos: Record<string, Photo>; boxes: Record<string, [number, number, number, number]> }) {
  const areas = useMemo(() => byRank(input), [input]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [full, setFull] = useState(false); // phones: the area card is a bottom sheet, folded (map and timeline visible) or full
  const lang = useLang();
  const [mode, setMode] = useState<Mode>("photo");
  const [stop, setStop] = useState<number | null>(null);
  const [ai, setAi] = useState<{ id: string; data: AiPoints } | null>(null);
  const [loadedYear, setLoadedYear] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [split, setSplit] = useState(false); // the 2019/2025 swipe on the map
  const map = useRef<MapHandle>(null); // hand control moves the map through this
  const listRef = useRef<HTMLDivElement>(null);
  const wasSelected = useRef(false);
  const selected = areas.find((a) => a.id === selectedId) ?? null;
  const q = query.trim().toLowerCase();
  const found = areas.filter((a) => title(a, "mn").toLowerCase().includes(q) || title(a, "en").toLowerCase().includes(q));

  const most = Math.max(...areas.map((a) => (a.change_status === "growth" ? a.change_km2! : 0)));

  // The API sleeps when nobody uses it. This wakes it, so the first real request is fast.
  useEffect(() => { fetch("/api/health").catch(() => {}); }, []);
  // Each area has its own link, e.g. /#omn-02, so an inspector can share it.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (areas.some((x) => x.id === id)) setSelectedId(id);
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

  // The years the model was run for: 3 today, one per summer once the yearly files arrive.
  const aiYears = ai?.id === selectedId ? ai.data.years : MEASURED;
  const stops = stopsFor(mode, aiYears);

  // Play moves on only after the year on screen has really loaded.
  useEffect(() => {
    if (!playing || loadedYear !== year) return;
    const next = stops[stops.indexOf(stop) + 1];
    const timer = setTimeout(() => (next ? setStop(next) : setPlaying(false)), mode === "ai" || (mode === "change" && stop !== null && aiYears.includes(stop)) ? 2000 : 1100);
    return () => clearTimeout(timer);
  }, [playing, mode, stop, year, loadedYear, stops, aiYears]);

  const pick = useCallback((s: number | null) => { setPlaying(false); setSplit(false); setStop(s); }, []);
  const changeMode = useCallback((m: Mode) => { setPlaying(false); setSplit(false); setMode(m); setStop(m === "photo" ? null : 2026); }, []);
  const compare = useCallback((on: boolean) => { setPlaying(false); if (on) { setMode("photo"); setStop(null); } setSplit(on); }, []);
  const yearFailed = useCallback(() => changeMode("photo"), [changeMode]);
  /** Hand control: one year forward or back. */
  const stepYear = (by: 1 | -1) => {
    if (!selected || !boxes[selected.id]) return false;
    const next = stops[(split ? stops.length : stops.indexOf(stop)) + by];
    if (next !== undefined) pick(next);
    return true;
  };
  const play = () => {
    if (playing) return setPlaying(false);
    setSplit(false);
    const numbers = stops.filter((s) => s !== null);
    if (stop === null || stop === numbers.at(-1)) setStop(numbers[0]);
    setPlaying(true);
  };
  const select = useCallback((id: string | null) => {
    setSplit(false);
    setSelectedId(id);
    changeMode("photo"); // every area opens with the sharpest photo
    setFull(false);
    if (id && window.innerWidth <= 800) setListOpen(false);
  }, [changeMode]);
  // Moving the map onto another mine keeps the year and the view. Only the mine changes.
  const focusArea = (id: string) => {
    setPlaying(false); setSelectedId(id);
    if (mode === "change" && !areas.find((a) => a.id === id)?.point_change) changeMode("photo");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && select(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [select]);

  return (
    <main className={`app${listOpen ? " list-open" : ""}${selected ? " card-open" : ""}${full ? " sheet-full" : ""}`}>
      <Globe handle={map} areas={areas} selectedId={selectedId} onSelect={select} onFocusArea={focusArea} year={split ? null : year} ai={!split && mode !== "photo" && ai?.id === selectedId ? ai!.data : null} aiYear={measuredYear(stop ?? 2026, aiYears)} change={mode === "change"} boxes={boxes} onYearLoaded={setLoadedYear} onYearFailed={yearFailed} compare={split} onCompare={compare} />
      <HandControl map={map} onYear={stepYear} onCompare={() => { if (!selected || !boxes[selected.id]) return false; compare(true); return true; }} />

      {listOpen ? (
        <section className="glass sidebar left" aria-label={t(lang, "listLabel")}>
          <header className="side-head">
            <h1><T k="listTitle" /></h1>
            <button className="icon-button" onClick={() => setListOpen(false)} aria-label={t(lang, "closeList")} title={t(lang, "closeList")}><Icon d="M11 4L6 9l5 5" /></button>
          </header>
          <input className="search" type="search" placeholder={t(lang, "search")} aria-label={t(lang, "search")} value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="list" ref={listRef}>
            {inGroups(found).map((g) => (
              <section key={g.status} aria-label={t(lang, g.name)}>
                <p className="list-label" title={t(lang, g.why)}><span><b><T k={g.name} /></b> {g.areas.length}</span><span><T k={g.column} /></span></p>
                <ol>
                  {g.areas.map((a) => (
                    <li key={a.id}>
                      <button data-id={a.id} className={`row ${g.status}`} title={t(lang, g.why)} aria-pressed={a.id === selectedId} onClick={() => select(a.id === selectedId ? null : a.id)}>
                        <span className="rank">{rank(a)}</span>
                        <span className="row-title">{title(a, lang)}</span>
                        <span className="row-value">{mainValue(a)}</span>
                        {g.status === "growth" && <span className="bar" aria-hidden><i style={{ width: `${(100 * a.change_km2!) / most}%` }} /></span>}
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            {!found.length && <p className="empty"><T k="empty" /></p>}
          </div>
          <Link className="about" href="/"><T k="about" /></Link>
        </section>
      ) : (
        <button className="glass open-list" onClick={() => setListOpen(true)}><Icon d="M3 5h12M3 9h12M3 13h8" /><T k="openList" /></button>
      )}

      {selected && <AreaCard key={selected.id} area={selected} onClose={() => select(null)} comparing={mode === "change"} onCompare={() => { changeMode("change"); setStop(2019); setPlaying(true); setFull(false); }} playing={playing} onPlay={() => { play(); setFull(false); }} full={full} onFull={setFull} />}
      {selected && boxes[selected.id] && <Timeline mode={mode} stop={stop} loading={loadedYear !== year} playing={playing} photo={photos[selected.id]} area={selected} aiYears={aiYears} onMode={changeMode} onStop={pick} onPlay={play} split={split} onSplit={() => compare(!split)} />}
    </main>
  );
}
