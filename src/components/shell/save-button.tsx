"use client";

import { Copy, GripVertical } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { LogoMark } from "./logo";
import { bookmarkletFor } from "./capture";

/**
 * A draggable "Save to LinkVault" bookmarklet. React blocks javascript: URLs
 * in JSX, so the href is set directly on the element after mount.
 */
export function SaveToLinkVaultButton() {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    ref.current?.setAttribute("href", bookmarkletFor(window.location.origin));
  }, []);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <a
        ref={ref}
        onClick={(e) => {
          e.preventDefault();
          toast.message("Drag this button to your bookmarks bar", {
            description: "Then click it on any website to save that page.",
          });
        }}
        className="inline-flex h-10 w-fit cursor-grab items-center gap-2 rounded-xl border border-soft bg-pale pl-2 pr-3.5 text-sm font-semibold text-deep shadow-[0_1px_2px_rgb(4_79_172/0.12)] transition-transform active:cursor-grabbing active:scale-[0.98]"
      >
        <GripVertical className="size-4 text-deep/50" aria-hidden />
        <LogoMark className="size-5" />
        Save to LinkVault
      </a>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(bookmarkletFor(window.location.origin));
            toast.success("Button code copied", { description: "Create a new bookmark and paste it as the URL." });
          } catch {
            toast.error("Couldn't access the clipboard.");
          }
        }}
        className="inline-flex h-8 w-fit items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ink-2 hover:bg-hover hover:text-ink"
      >
        <Copy className="size-4" />
        Copy code instead
      </button>
    </div>
  );
}
