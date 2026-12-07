import { cn } from "@/lib/utils";

function Bar({ className }: { className?: string }) {
  return <span className={cn("block animate-pulse rounded-md bg-line/70", className)} />;
}

/** Content placeholder that mirrors the real page layout. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your library" className="flex flex-col">
      <Bar className="h-3.5 w-28" />
      <Bar className="mt-3 h-8 w-56" />
      <Bar className="mt-3 h-4 w-72" />
      <Bar className="mt-8 h-[52px] w-full rounded-[14px]" />
      <div className="mt-10 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Bar key={i} className="h-[92px] rounded-2xl" />
        ))}
      </div>
      <div className="mt-10 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Bar key={i} className="h-[88px] rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/** Full-app placeholder rendered on the server before the browser takes over. */
export function AppSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true" aria-label="Loading LinkVault">
      <aside className="hidden w-[248px] shrink-0 flex-col gap-2 border-r border-line bg-surface p-5 xl:flex">
        <Bar className="mb-6 h-7 w-32" />
        {Array.from({ length: 6 }, (_, i) => (
          <Bar key={i} className="h-5 w-40" />
        ))}
        <Bar className="mb-1 mt-6 h-3 w-20" />
        {Array.from({ length: 8 }, (_, i) => (
          <Bar key={i} className="h-5 w-44" />
        ))}
      </aside>
      <aside className="hidden w-[60px] shrink-0 border-r border-line bg-surface md:block xl:hidden" />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="h-14 border-b border-line md:h-16" />
        <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 pt-6 sm:px-6 lg:px-10">
          <PageSkeleton />
        </main>
      </div>
    </div>
  );
}
