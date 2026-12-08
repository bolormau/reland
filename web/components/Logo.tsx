/** The terraces of an open pit, seen from the air. The lowest one is filled: the land that has to come back. */
export default function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <ellipse cx="16" cy="16" rx="14" ry="11" />
      <ellipse cx="16" cy="17.8" rx="9.4" ry="6.9" />
      <ellipse cx="16" cy="19.4" rx="4.6" ry="2.9" fill="currentColor" stroke="none" />
    </svg>
  );
}
