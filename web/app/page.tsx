import Dashboard from "@/components/Dashboard";
import type { Area } from "@/components/types";
import mines from "@/public/data/mines.json";

export default function Page() {
  return <Dashboard areas={mines as unknown as Area[]} />;
}
