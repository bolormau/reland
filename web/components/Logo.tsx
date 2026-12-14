/** The terraces of an open pit, seen from above: three rings that meet at the lowest point.
 *  The rings get stronger towards the floor, so the mark reads as depth; the floor is solid. */
export default function Logo({ size = 24 }: { size?: number }) {
  const w = size < 28 ? 1.6 : 1.25;
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={w} aria-hidden>
      <circle cx="16" cy="16" r="14.4" strokeOpacity="0.45" />
      <circle cx="16" cy="20.4" r="10" strokeOpacity="0.75" />
      <circle cx="16" cy="24.6" r="5.8" />
      <circle cx="16" cy="27.2" r="3.2" fill="currentColor" stroke="none" />
    </svg>
  );
}
