import Link from "next/link";
import CountUp from "./CountUp";
import Logo from "./Logo";
import { YEAR, type Area } from "./types";

const STEPS = [["Хиймэл дагуул", "Sentinel-2 уурхай бүрийг жил бүр дээрээс нь харна."], ["AI", "Сургасан загвар уурхайн газрыг таньж, тэлэлтийг тооцно."], ["Байцаагч", "Жагсаалтын эхнээс газар дээр нь очиж шалгана."]];

export default function Intro({ areas, onClose }: { areas: Area[]; onClose: () => void }) {
  const total = areas.reduce((sum, a) => sum + a.area_km2[YEAR], 0);
  const growing = areas.filter((a) => a.change_status === "growth").length;
  return (
    <section className="intro" role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <div className="intro-in">
        <p className="brand"><Logo size={34} />ReLand</p>
        <h1 id="intro-title">Өмнөговийн уурхай хаана тэлж байна вэ?</h1>
        <p className="intro-lead">ReLand хиймэл дагуулын зураг, AI ашиглан уурхайн тэлэлтийг илрүүлж, байгаль орчны байцаагчид хаанаас эхэлж шалгахыг санал болгоно.</p>
        <dl className="stats">
          <div><dd><CountUp value={areas.length} digits={0} /></dd><dt>уурхайн бүс</dt></div>
          <div><dd><CountUp value={total} digits={1} /><small> км²</small></dd><dt>{YEAR} оны нийт талбай</dt></div>
          <div><dd><CountUp value={growing} digits={0} /></dd><dt>бүсэд тэлэлт илэрсэн<br />(газар дээр нь батлаагүй)</dt></div>
        </dl>
        <div className="intro-actions">
          <button className="primary" autoFocus onClick={onClose}>Газрын зураг үзэх</button>
          <Link className="secondary" href="/method">Арга зүй</Link>
        </div>
        <ol className="intro-steps">{STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
      </div>
    </section>
  );
}
