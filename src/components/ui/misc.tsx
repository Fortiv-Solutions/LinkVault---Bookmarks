"use client";

import { Checkbox as CB, Switch as SW, Tooltip as TT } from "radix-ui";
import { Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Illustration, type ArtName } from "./illustrations";

/* Tooltip ------------------------------------------------------------------ */

export const TooltipProvider = TT.Provider;

export function Tooltip({
  label,
  children,
  side = "top",
  shortcut,
}: {
  label: ReactNode;
  children: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  shortcut?: string;
}) {
  return (
    <TT.Root>
      <TT.Trigger asChild>{children}</TT.Trigger>
      <TT.Portal>
        <TT.Content
          side={side}
          sideOffset={6}
          className="z-[60] flex items-center gap-2 rounded-md bg-ink px-2 py-1 text-xs font-medium text-canvas shadow-pop data-[state=delayed-open]:animate-fade"
        >
          {label}
          {shortcut && <span className="opacity-60">{shortcut}</span>}
        </TT.Content>
      </TT.Portal>
    </TT.Root>
  );
}

/* Checkbox ----------------------------------------------------------------- */

export function Checkbox({
  checked,
  onCheckedChange,
  label,
  className,
  disabled,
  onClick,
}: {
  checked: boolean | "indeterminate";
  onCheckedChange: (v: boolean) => void;
  label: string;
  className?: string;
  disabled?: boolean;
  onClick?: (e: React.MouseEvent) => void;
}) {
  return (
    <CB.Root
      checked={checked}
      disabled={disabled}
      onClick={onClick}
      onCheckedChange={(v) => onCheckedChange(v === true)}
      aria-label={label}
      className={cn(
        "grid size-4 shrink-0 place-items-center rounded-[5px] border border-line-strong bg-surface transition-colors duration-150",
        "hover:border-accent data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=indeterminate]:border-brand data-[state=indeterminate]:bg-brand",
        "disabled:opacity-40",
        className,
      )}
    >
      <CB.Indicator className="text-white">
        {checked === "indeterminate" ? <Minus className="size-3" strokeWidth={3} /> : <Check className="size-3" strokeWidth={3} />}
      </CB.Indicator>
    </CB.Root>
  );
}

/* Switch ------------------------------------------------------------------- */

export function Switch({
  checked,
  onCheckedChange,
  id,
  label,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  id?: string;
  label?: string;
}) {
  return (
    <SW.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={label}
      className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-line-strong transition-colors duration-150 data-[state=checked]:bg-brand"
    >
      <SW.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-150 data-[state=checked]:translate-x-[18px]" />
    </SW.Root>
  );
}

/* Kbd ---------------------------------------------------------------------- */

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-line bg-surface-2 px-1 font-sans text-2xs font-medium text-ink-3",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/* Segmented control -------------------------------------------------------- */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; icon?: ReactNode; title?: string }[];
  label: string;
  size?: "sm" | "md";
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex shrink-0 rounded-lg border border-line bg-surface-2 p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            aria-label={o.title}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-[background-color,color,box-shadow] duration-150 [&_svg]:size-4",
              size === "sm" ? "h-7 px-2 text-xs" : "h-8 px-2.5 text-sm",
              active ? "bg-surface text-ink shadow-[0_1px_2px_rgb(14_27_51/0.08),0_0_0_1px_var(--line)]" : "text-ink-3 hover:text-ink",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* Empty state -------------------------------------------------------------- */

export function EmptyState({
  icon,
  art,
  title,
  description,
  actions,
  className,
}: {
  icon: ReactNode;
  art?: ArtName;
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-16 text-center", className)}>
      {art ? (
        <Illustration name={art} className="mb-4 h-[88px] w-[120px]" />
      ) : (
        <div className="relative mb-5 grid size-14 place-items-center rounded-2xl border border-line bg-surface text-brand shadow-card [&_svg]:size-6">
          <span aria-hidden className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-canvas bg-sky" />
          {icon}
        </div>
      )}
      <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm text-ink-2">{description}</p>
      {actions && <div className="mt-6 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}
