import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  icon,
  title,
  description,
  actions,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="flex min-w-0 items-start gap-3.5">
        {icon}
        <div className="min-w-0">
          <h1 className="truncate text-[22px] font-semibold leading-8 tracking-[-0.02em] text-ink sm:text-2xl">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-ink-2">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function PageIcon({ children }: { children: ReactNode }) {
  return (
    <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-[10px] border border-line bg-surface text-brand shadow-[0_1px_2px_rgb(14_27_51/0.04)] dark:text-accent [&_svg]:size-5">
      {children}
    </span>
  );
}
