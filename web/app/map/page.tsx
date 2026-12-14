import type { Metadata } from "next";
import Dashboard from "@/components/Dashboard";
import { getAreas, readData } from "@/components/data";
import type { Photo } from "@/components/types";

export const metadata: Metadata = { title: "Газрын зураг" };

export default function Page() {
  return <Dashboard areas={getAreas()} photos={readData<Record<string, Photo>>("photo_dates.json") ?? {}} boxes={readData("year_boxes.json") ?? {}} />;
}
