export function SbtLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none shrink-0">
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1.5" y="1.5" width="33" height="33" rx="6" fill="#0B111E" stroke="#D4AF37" strokeWidth="1.5" />
        <path d="M9 24V16M15 24V11M21 24V14M27 24V9" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M8 21.5L14.5 15L19.5 18.5L28 10" stroke="#D4AF37" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="28" cy="10" r="2.2" fill="#10B981" />
      </svg>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-sm font-bold tracking-tight text-slate-100 whitespace-nowrap">
            SURYA BAFFET
          </span>
          <span className="font-mono text-[10px] tracking-[0.18em] text-amber-400/90 whitespace-nowrap mt-0.5">
            TERMINAL · SBT
          </span>
        </div>
      )}
    </div>
  );
}
