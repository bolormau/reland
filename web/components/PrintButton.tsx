"use client";
import { T } from "./T";
export default function PrintButton() {
  return <button className="primary no-print" onClick={() => window.print()}><T k="print" /></button>;
}
