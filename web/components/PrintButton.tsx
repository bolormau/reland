"use client";
export default function PrintButton() {
  return <button className="primary no-print" onClick={() => window.print()}>Хэвлэх</button>;
}
