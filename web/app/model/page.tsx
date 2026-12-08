import type { Metadata } from "next";
import TryModel from "@/components/TryModel";
import { readData, type Example, type ModelData } from "@/components/data";

export const metadata: Metadata = { title: "Загвар турших" };

export default function Model() {
  const examples = readData<Example[]>("examples.json");
  const model = readData<ModelData>("model.json");
  return (
    <main className="page narrow">
      <h1>Загварыг туршиж үзэх</h1>
      <p className="lead">Өмнөговийн бодит цэгээс нэгийг сонгоно уу. Загвар хиймэл дагуулын утгуудаас нь уурхай эсэхийг тухайн агшинд тооцно.</p>
      {examples && model
        ? <TryModel examples={examples} used={model.info.features} />
        : <section className="panel"><p>Загвар бэлтгэгдэж байна.</p></section>}
    </main>
  );
}
