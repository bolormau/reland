import type { Metadata } from "next";
import Ask from "@/components/Ask";
import { readData } from "@/components/data";

export const metadata: Metadata = { title: "Асуух" };

export default function Page() {
  return (
    <main className="page narrow">
      <h1>ReLand-аас асуух</h1>
      <p className="lead">AI зөвхөн манай хэмжилт, арга зүйд үндэслэж хариулна. Хариулт нь байхгүй бол байхгүй гэж хэлнэ.</p>
      <Ask prepared={readData<string[]>("questions.json") ?? []} />
    </main>
  );
}
