import { cn } from "@/lib/utils";

/** LinkVault mark: a bookmark ribbon with a vault keyhole, on Fortiv blue. */
export function LogoMark({ className, inverse }: { className?: string; inverse?: boolean }) {
  const bg = inverse ? "#FFFFFF" : "#044FAC";
  const fg = inverse ? "#044FAC" : "#FFFFFF";
  return (
    <svg viewBox="0 0 28 28" aria-hidden className={cn("size-7 shrink-0", className)}>
      <rect width="28" height="28" rx="8" fill={bg} />
      <path d="M9.5 6.75h9c.69 0 1.25.56 1.25 1.25v13.1l-5.75-3.45-5.75 3.45V8c0-.69.56-1.25 1.25-1.25Z" fill={fg} />
      <circle cx="14" cy="11.6" r="1.9" fill={bg} />
      <path d="M13.3 12.6h1.4l.35 3.1h-2.1l.35-3.1Z" fill={bg} />
      <path d="M20.5 3.5a4 4 0 0 1 4 4" stroke="#89C7FE" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && <span className="text-[15px] font-semibold tracking-[-0.015em] text-ink">LinkVault</span>}
    </span>
  );
}
