import type { Metadata } from "next";
import { getAreas, readData, type ModelData } from "@/components/data";

export const metadata: Metadata = { title: "Арга зүй" };

const STEPS = [
  ["Зураг", "Sentinel-2 хиймэл дагуулын 6–9-р сарын үүлгүй зургуудыг нэгтгэнэ. Нэг цэг нь 10 × 10 м."],
  ["Сургалт", "Говийн 54 бүсийн цэгээр загварт уурхай, уурхай биш газрыг ялгахыг заана. Хилийн эх сурвалж нь Maus et al. (2022)."],
  ["Хэмжилт", "Ижил цэгүүдийг 2019, 2023, 2026 онд харьцуулна. Бүс бүрийг тухайн бүсийг огт үзээгүй загвараар хэмждэг."],
  ["Эрэмбэ", "Эхэнд тэлсэн бүс, дараа нь AI хэмжиж чадаагүй бүс. Бүлэг дотроо тэлэлт эсвэл талбайгаар эрэмбэлнэ."],
];
const LIMITS = [
  "2019 оноос хойших бодит хилийн өгөгдөл байхгүй. Тиймээс бүх өөрчлөлт урьдчилсан.",
  "Загвар 2019 оны уурхайн талаас багыг таньсан бүсэд бид өөрчлөлт харуулдаггүй. Таван толгой ч үүнд багтсан.",
  "Өөрчлөлт хэмжигдээгүй бүс шалгах шаардлагагүй гэсэн үг биш.",
  "0.5 км²-ээс жижиг бүсийн өөрчлөлтийг найдвартай хэмжих боломжгүй.",
  "Бид нөхөн сэргээлтийг шууд баталж чаддаггүй. «Сэргэсэн байж болзошгүй» гэдэг нь 2019 онд уурхай, 2023 ба 2026 онд уурхай биш гэж гарсан цэг. Тэгшилсэн нүцгэн газар ч ийм харагдаж болно.",
  "Ургамлаар нөхөн сэргээлтийг дүгнэдэггүй. Говийн хөндөөгүй газарт ч ургамал маш сийрэг.",
  "Нэг бүсэд хэд хэдэн компанийн уурхай багтаж болно.",
  "Жагсаалт нь хаанаас эхлэхийг санал болгоно. Зөрчил гарсан гэсэн дүгнэлт биш. Эцсийн шийдвэрийг байцаагч гаргана.",
];
const FEATURES: Record<string, string> = {
  A: "Өнгөний сувгууд, зөвхөн Өмнөговь", B: "Өнгөний сувгууд, говийн бүх бүс", C: "Өнгө + гадаргын жигд бус байдал",
  D: "Өнгө + гадарга + өндөр, налуу", E: "Google-ийн хиймэл дагуулын embedding", F: "Өнгө + гадарга + embedding",
};
const pct = (v: number) => `${(100 * v).toFixed(1)}%`;

export default function Method() {
  const areas = getAreas();
  const count = (s: string) => areas.filter((a) => a.change_status === s).length;
  const m = readData<ModelData>("model.json");
  // One row per feature set: the model with the best mean site F1.
  const best = m && Object.values(Object.groupBy(m.results, (r) => r.setup)).map((g) => g!.reduce((a, b) => (b.site_f1 > a.site_f1 ? b : a)));
  const base = m?.results.filter((r) => r.model === "One-feature threshold" && r.usable).reduce((a, b) => (b.site_f1 > a.site_f1 ? b : a));
  return (
    <main className="page">
      <h1>Арга зүй ба үр дүн</h1>
      <p className="lead">ReLand хэрхэн ажилладаг, хэр зөв хэмждэг, юуг хийж чаддаггүй вэ.</p>

      <section className="steps">
        {STEPS.map(([t, d], i) => <div className="panel" key={t}><p className="muted">{i + 1}</p><h2>{t}</h2><p>{d}</p></div>)}
      </section>

      <section className="panel">
        <h2>Загварын оноо</h2>
        {m && best && base ? (
          <>
            <p>
              Загварыг сургалтад огт ороогүй {m.info.test_sites} бүс дээр шалгасан. Сонгосон загвар: <b>{m.info.model}</b>. Бүс тус бүрийн F1 онооны дундаж{" "}
              <b>{m.info.scores.site_f1.toFixed(2)}</b>. Нэг үзүүлэлтийн энгийн босго {base.site_f1.toFixed(2)} авсан.
              Хамгийн муу бүсийн оноо {m.info.scores.worst_site_f1.toFixed(2)} тул загвар бүх газарт адил сайн ажиллахгүй.
            </p>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Ашигласан мэдээлэл</th><th>Шилдэг загвар</th><th className="num">Бүсийн дундаж F1</th><th className="num">Нарийвчлал</th><th className="num">Бүрэн илрүүлэлт</th><th className="num">Хуурамч дохио</th></tr></thead>
                <tbody>
                  {best.map((r) => {
                    const chosen = r.setup === m.info.setup && r.model === m.info.model;
                    return (
                      <tr key={r.setup} className={chosen ? "chosen" : ""}>
                        <td>{FEATURES[r.setup]}{chosen && <span className="tag">Апп-д ашигласан</span>}</td><td>{r.model}</td>
                        <td className="num">{r.site_f1.toFixed(2)}</td><td className="num">{pct(r.precision)}</td><td className="num">{pct(r.recall)}</td><td className="num">{pct(r.far_false_alarm)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="source">Хуурамч дохио: уурхайгаас 5 км-ээс хол байгаа энгийн говийг «уурхай» гэж андуурсан хувь. Embedding нь 2026 оныг хамрахгүй тул апп-д ашиглаагүй.</p>
          </>
        ) : <p>Загварын үр дүн бэлтгэгдэж байна.</p>}
      </section>

      {areas.some((a) => a.change_status) && (
        <section className="panel">
          <h2>Бид хэдэн бүсийг хэмжиж чадсан бэ?</h2>
          <dl className="facts">
            <div><dt>Тодорхой тэлсэн</dt><dd>{count("growth")}</dd></div>
            <div><dt>Тодорхой багассан</dt><dd>{count("decline")}</dd></div>
            <div><dt>Тодорхой өөрчлөлт илрээгүй</dt><dd>{count("unclear")}</dd></div>
            <div><dt>Загвар найдвартай ажиллаагүй</dt><dd>{count("unreliable")}</dd></div>
            <div><dt>Хэмжихэд хэт жижиг</dt><dd>{count("too_small")}</dd></div>
          </dl>
        </section>
      )}

      <section className="panel"><h2>Хязгаарлалт</h2><ul className="plain">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul></section>
      <section className="panel">
        <h2>Өгөгдлийн эх сурвалж</h2>
        <ul className="plain">
          <li>Sentinel-2 (Copernicus), Cloud Score+ — Google Earth Engine</li>
          <li>Уурхайн хил: Maus et al. (2022), PANGAEA, CC BY-SA 4.0</li>
          <li>Өндөр, налуу: Copernicus DEM GLO-30</li>
          <li>Жил бүрийн зураг: <a href="https://cloudless.eox.at">EOxCloudless</a> by EOX IT Services GmbH (modified Copernicus Sentinel data 2019–2025), CC BY-NC-SA 4.0</li>
          <li>Тод зураг, газрын гадарга: Esri World Imagery, Esri World Elevation</li>
        </ul>
      </section>
    </main>
  );
}
