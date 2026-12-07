"use client";

import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

/**
 * Centered modal on desktop, bottom sheet on small screens.
 * Escape, overlay click and focus trapping come from Radix.
 */
export function DialogContent({
  title,
  description,
  children,
  footer,
  className,
  bodyClassName,
  size = "md",
  hideClose,
  onOpenAutoFocus,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  size?: "sm" | "md" | "lg";
  hideClose?: boolean;
  onOpenAutoFocus?: (e: Event) => void;
}) {
  const width = { sm: "sm:max-w-[420px]", md: "sm:max-w-[540px]", lg: "sm:max-w-[720px]" }[size];
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-[var(--overlay)] data-[state=open]:animate-fade" />
      <D.Content
        onOpenAutoFocus={onOpenAutoFocus}
        className={cn(
          "fixed z-50 flex max-h-[92dvh] w-full flex-col border border-line bg-surface shadow-pop outline-none",
          "inset-x-0 bottom-0 rounded-t-2xl data-[state=open]:animate-sheet",
          "sm:inset-auto sm:left-1/2 sm:top-[max(1.5rem,7vh)] sm:max-h-[calc(100dvh-max(3rem,14vh))] sm:-translate-x-1/2 sm:rounded-2xl sm:data-[state=open]:animate-pop",
          width,
          className,
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden />
        <div className="flex items-start justify-between gap-4 px-5 pb-1 pt-4 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <D.Title className="text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink">{title}</D.Title>
            {description ? (
              <D.Description className="mt-1 text-sm text-ink-2">{description}</D.Description>
            ) : (
              <D.Description className="sr-only">{typeof title === "string" ? title : "Dialog"}</D.Description>
            )}
          </div>
          {!hideClose && (
            <D.Close
              className="-mr-2 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-hover hover:text-ink"
              aria-label="Close"
            >
              <X className="size-4" />
            </D.Close>
          )}
        </div>
        {children ? (
          <div className={cn("scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6", bodyClassName)}>{children}</div>
        ) : (
          <div className="h-3" />
        )}
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-2xl border-t border-line bg-surface px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">
            {footer}
          </div>
        )}
      </D.Content>
    </D.Portal>
  );
}
