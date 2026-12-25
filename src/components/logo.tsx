export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-[22px] font-extrabold tracking-tight ${className}`}>
      <svg viewBox="0 0 48 36" className="h-6 w-8" fill="none" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M24 15v-3a4.4 4.4 0 1 0-4.4-4.4M24 15 4 28q-2 4 3 4h34q5 0 3-4z" />
      </svg>
      WearWise
    </span>
  );
}
