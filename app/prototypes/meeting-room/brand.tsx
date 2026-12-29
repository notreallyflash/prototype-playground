/**
 * Atrium's Shared Table mark (option A, approved): a long table with two seats
 * on each side. Decorative: the name is beside it.
 */
function BrandMark({ size = 26, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
      className={`shrink-0 ${className}`}
    >
      <rect x="3" y="11" width="26" height="10" rx="3" />
      <rect x="7" y="3.5" width="6.5" height="4.5" rx="2.25" />
      <rect x="18.5" y="3.5" width="6.5" height="4.5" rx="2.25" />
      <rect x="7" y="24" width="6.5" height="4.5" rx="2.25" />
      <rect x="18.5" y="24" width="6.5" height="4.5" rx="2.25" />
    </svg>
  );
}

/** The lowercase "atrium" wordmark (DM Sans 600, tight tracking). */
function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`font-semibold tracking-[-0.035em] ${className}`}>atrium</span>;
}

/** The mark and the wordmark, which scales with it. */
export function Brand({ size = 26 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-[0.43em]" style={{ fontSize: `${Math.round(size * 0.81)}px` }}>
      <span className="text-primary">
        <BrandMark size={size} />
      </span>
      <Wordmark className="leading-none" />
    </span>
  );
}
