/**
 * Small line-art illustrations for empty states. Strokes use the brand blue,
 * fills use the theme's pale and surface tints, so they adapt to dark mode.
 */
import type { ReactNode } from "react";

export type ArtName = "library" | "search" | "folder" | "archive" | "reading" | "star" | "inbox";

/** Outline for filled shapes. */
const O = { stroke: "var(--brand)", strokeWidth: 1.6, strokeLinejoin: "round" as const };
/** Stroke-only lines. */
const L = { ...O, strokeLinecap: "round" as const, fill: "none" };
const SKY = { ...L, stroke: "var(--sky)", strokeWidth: 1.4 };
const PALE = "var(--pale)";
const SURFACE = "var(--surface)";

function Card({ x, y, w = 56, h = 40 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={SURFACE} {...O} />
      <rect x={x + 8} y={y + 9} width={10} height={10} rx={3} fill={PALE} />
      <path d={`M${x + 23} ${y + 12}h${w - 34}M${x + 23} ${y + 17}h${w - 44}`} {...SKY} />
      <path d={`M${x + 8} ${y + 29}h${w - 22}`} {...SKY} />
    </g>
  );
}

const ART: Record<ArtName, ReactNode> = {
  library: (
    <>
      <Card x={38} y={14} />
      <Card x={26} y={26} />
      <path d="M78 22v14l-5-3-5 3V22z" fill={PALE} {...O} />
    </>
  ),
  search: (
    <>
      <Card x={22} y={20} />
      <circle cx={82} cy={50} r={14} fill={SURFACE} {...O} />
      <path d="M92 60l10 10" {...L} strokeWidth={2.2} />
      <path d="M76 50h12" {...SKY} />
    </>
  ),
  folder: (
    <>
      <path d="M26 30a6 6 0 0 1 6-6h16l6 7h34a6 6 0 0 1 6 6v29a6 6 0 0 1-6 6H32a6 6 0 0 1-6-6z" fill={PALE} {...O} />
      <path d="M26 40h68" {...SKY} />
      <path d="M54 54h12M60 48v12" {...L} />
    </>
  ),
  archive: (
    <>
      <rect x={26} y={22} width={68} height={14} rx={4} fill={PALE} {...O} />
      <path d="M30 36v28a6 6 0 0 0 6 6h48a6 6 0 0 0 6-6V36" fill={SURFACE} {...O} />
      <path d="M52 47h16" {...L} />
      <path d="M40 58h40" {...SKY} />
    </>
  ),
  reading: (
    <>
      <path d="M60 30c-8-6-20-7-32-5v40c12-2 24-1 32 5 8-6 20-7 32-5V25c-12-2-24-1-32 5z" fill={SURFACE} {...O} />
      <path d="M60 30v40" {...L} />
      <path d="M35 37c6-1 12-.5 17 2M35 45c6-1 12-.5 17 2M68 39c5-2.5 11-3 17-2M68 47c5-2.5 11-3 17-2" {...SKY} />
    </>
  ),
  star: (
    <>
      <Card x={22} y={30} />
      <path d="M86 18l4.3 8.8 9.7 1.4-7 6.8 1.7 9.6-8.7-4.6-8.7 4.6 1.7-9.6-7-6.8 9.7-1.4z" fill={PALE} {...O} />
    </>
  ),
  inbox: (
    <>
      <path d="M28 46l10-22h44l10 22v18a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6z" fill={SURFACE} {...O} />
      <path d="M28 46h18l4 7h20l4-7h18" fill={PALE} {...O} />
      <path d="M48 34h24M52 40h16" {...SKY} />
    </>
  ),
};

export function Illustration({ name, className }: { name: ArtName; className?: string }) {
  return (
    <svg viewBox="0 0 120 88" aria-hidden className={className} width={120} height={88}>
      <ellipse cx={60} cy={80} rx={40} ry={4} fill="var(--line)" opacity={0.6} />
      {ART[name]}
    </svg>
  );
}
