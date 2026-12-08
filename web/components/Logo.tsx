/** The terraces of an open pit: three thin circles that meet at the lowest point. */
export default function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={size < 28 ? 1.5 : 1.1} aria-hidden>
      <circle cx="16" cy="16" r="14.5" /><circle cx="16" cy="20.5" r="10" /><circle cx="16" cy="25" r="5.5" />
    </svg>
  );
}
