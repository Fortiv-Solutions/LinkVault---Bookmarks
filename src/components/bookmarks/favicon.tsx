"use client";

import { memo, useState } from "react";
import { usePrefs } from "@/state/prefs";
import { cn, hashString } from "@/lib/utils";
import { faviconUrl } from "@/lib/url";

const FALLBACK_TONES = [
  "bg-[#eaf3ff] text-[#044fac] dark:bg-[#0088f8]/18 dark:text-[#89c7fe]",
  "bg-[#d6e9ff] text-[#07336d] dark:bg-[#89c7fe]/18 dark:text-[#cfe7ff]",
  "bg-[#e6ebf4] text-[#07336d] dark:bg-[#5b7fb8]/22 dark:text-[#b4c8ea]",
  "bg-[#e5f3ff] text-[#0072d1] dark:bg-[#38a9ff]/18 dark:text-[#8fd0ff]",
];

/**
 * Icon sources tried in order. Google is sharpest; DuckDuckGo often has icons
 * Google lacks. Per-domain progress is remembered so every card for a site
 * skips straight to what works.
 */
const SOURCES = [
  (d: string) => faviconUrl(d, 64),
  (d: string) => `https://icons.duckduckgo.com/ip3/${encodeURIComponent(d)}.ico`,
];
const stageByDomain = new Map<string, number>();

const SIZES = {
  sm: { box: "size-5 rounded-[5px]", img: "size-4", text: "text-[10px]" },
  md: { box: "size-8 rounded-lg", img: "size-[18px]", text: "text-xs" },
  lg: { box: "size-10 rounded-[10px]", img: "size-6", text: "text-sm" },
} as const;

/**
 * Website icon in a quiet well. Falls back to a lettered tile when no source
 * has a real icon, or when icons are turned off in Settings.
 */
export const Favicon = memo(function Favicon({
  domain,
  size = "md",
  className,
}: {
  domain: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const showFavicons = usePrefs((s) => s.showFavicons);
  const [, force] = useState(0);
  const stage = stageByDomain.get(domain) ?? 0;
  const s = SIZES[size];
  const letter = (domain.replace(/^www\./, "")[0] ?? "?").toUpperCase();

  const next = () => {
    stageByDomain.set(domain, Math.max(stageByDomain.get(domain) ?? 0, stage + 1));
    force((n) => n + 1);
  };

  if (!showFavicons || stage >= SOURCES.length || !domain) {
    return (
      <span
        aria-hidden
        className={cn(
          "grid shrink-0 place-items-center font-semibold",
          s.box,
          s.text,
          FALLBACK_TONES[hashString(domain) % FALLBACK_TONES.length],
          className,
        )}
      >
        {letter}
      </span>
    );
  }

  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center border border-line bg-surface dark:bg-white/[0.06]",
        s.box,
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- external, tiny, cache-friendly */}
      <img
        key={stage}
        src={SOURCES[stage](domain)}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={cn(s.img, "rounded-[3px]")}
        onError={next}
        onLoad={(e) => {
          const w = e.currentTarget.naturalWidth;
          // Google's "no icon" globe is 16px even when 64px was requested.
          if (w === 0 || (stage === 0 && w <= 16)) next();
        }}
      />
    </span>
  );
});
