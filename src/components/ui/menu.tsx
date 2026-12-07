"use client";

import { ContextMenu as CM, DropdownMenu as DM } from "radix-ui";
import { Check, ChevronRight } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const MENU_SURFACE =
  "z-50 min-w-[200px] overflow-hidden rounded-xl border border-line bg-surface p-1 text-sm text-ink shadow-pop outline-none data-[state=open]:animate-pop";
export const MENU_ITEM =
  "relative flex h-8 cursor-default select-none items-center gap-2.5 rounded-md px-2 outline-none transition-colors " +
  "data-[highlighted]:bg-hover data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-3 data-[highlighted]:[&_svg]:text-ink-2";

/* Dropdown ---------------------------------------------------------------- */

export const DropdownMenu = DM.Root;
export const DropdownMenuTrigger = DM.Trigger;

export function DropdownMenuContent({
  className,
  align = "end",
  sideOffset = 6,
  ...props
}: ComponentPropsWithoutRef<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content align={align} sideOffset={sideOffset} className={cn(MENU_SURFACE, className)} {...props} />
    </DM.Portal>
  );
}

/* Shared item set: rendered by both the dropdown and the right-click menu. */

export type MenuKind = "dropdown" | "context";

const P = {
  dropdown: DM,
  context: CM,
} as const;

export function MenuItem({
  kind,
  icon,
  children,
  shortcut,
  tone,
  onSelect,
  disabled,
}: {
  kind: MenuKind;
  icon?: ReactNode;
  children: ReactNode;
  shortcut?: string;
  tone?: "danger";
  onSelect?: () => void;
  disabled?: boolean;
}) {
  const Item = P[kind].Item;
  return (
    <Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(MENU_ITEM, tone === "danger" && "text-danger data-[highlighted]:bg-danger-soft [&_svg]:!text-danger")}
    >
      {icon}
      <span className="flex-1 truncate">{children}</span>
      {shortcut && <span className="text-xs text-ink-3">{shortcut}</span>}
    </Item>
  );
}

export function MenuSeparator({ kind }: { kind: MenuKind }) {
  const Sep = P[kind].Separator;
  return <Sep className="-mx-1 my-1 h-px bg-line" />;
}

export function MenuLabel({ kind, children }: { kind: MenuKind; children: ReactNode }) {
  const Label = P[kind].Label;
  return <Label className="px-2 pb-1 pt-1.5 text-xs font-medium text-ink-3">{children}</Label>;
}

export function MenuSub({
  kind,
  icon,
  label,
  children,
}: {
  kind: MenuKind;
  icon?: ReactNode;
  label: ReactNode;
  children: ReactNode;
}) {
  const p = P[kind];
  return (
    <p.Sub>
      <p.SubTrigger className={cn(MENU_ITEM, "data-[state=open]:bg-hover")}>
        {icon}
        <span className="flex-1 truncate">{label}</span>
        <ChevronRight className="!size-3.5" />
      </p.SubTrigger>
      <p.Portal>
        <p.SubContent sideOffset={4} className={cn(MENU_SURFACE, "max-h-[min(360px,var(--radix-popper-available-height))] overflow-y-auto")}>
          {children}
        </p.SubContent>
      </p.Portal>
    </p.Sub>
  );
}

export function MenuCheckItem({
  kind,
  checked,
  onSelect,
  children,
  icon,
  indent = 0,
}: {
  kind: MenuKind;
  checked: boolean;
  onSelect: () => void;
  children: ReactNode;
  icon?: ReactNode;
  indent?: number;
}) {
  const Item = P[kind].Item;
  return (
    <Item onSelect={onSelect} className={MENU_ITEM} style={indent ? { paddingLeft: 8 + indent * 14 } : undefined}>
      {icon}
      <span className="flex-1 truncate">{children}</span>
      {checked && <Check className="!text-accent" />}
    </Item>
  );
}

/* Context menu ------------------------------------------------------------ */

export const ContextMenu = CM.Root;
export const ContextMenuTrigger = CM.Trigger;

export function ContextMenuContent({ className, ...props }: ComponentPropsWithoutRef<typeof CM.Content>) {
  return (
    <CM.Portal>
      <CM.Content className={cn(MENU_SURFACE, className)} {...props} />
    </CM.Portal>
  );
}
