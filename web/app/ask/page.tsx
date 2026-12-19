import type { Metadata } from "next";
import Ask from "@/components/Ask";
import { T } from "@/components/T";
import { readData } from "@/components/data";

export const metadata: Metadata = { title: "AI-аас асуух" };

export default function Page() {
  return (
    <main className="page narrow">
      <h1><T k="askTitle" /></h1>
      <p className="lead"><T k="askLead" /></p>
      <Ask prepared={readData<string[]>("questions.json") ?? []} />
    </main>
  );
}
