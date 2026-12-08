import Dashboard from "@/components/Dashboard";
import { getAreas } from "@/components/data";

export default function Page() {
  return <Dashboard areas={getAreas()} />;
}
