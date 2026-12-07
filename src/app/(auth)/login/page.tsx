import type { Metadata } from "next";
import { BookOpen, ChartLine, Code, Palette, Rocket, Sparkles } from "lucide-react";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { OWNER, ownerInitials } from "@/config/owner";
import { LoginForm } from "@/components/auth/login-form";
import { LogoMark } from "@/components/shell/logo";

export const metadata: Metadata = { title: "Sign in" };

/** Staggered entrance; disabled automatically under prefers-reduced-motion. */
const rise = (i: number): CSSProperties => ({ animationDelay: `${80 + i * 70}ms` });

function DockTile({ children, tone }: { children: ReactNode; tone: string }) {
  return (
    <span className={`grid size-11 place-items-center rounded-[13px] shadow-[0_6px_16px_-8px_rgb(0_0_0/0.5)] [&_svg]:size-5 ${tone}`}>
      {children}
    </span>
  );
}

function MiniCard({ letter, letterTone, title, domain, tags, style }: { letter: string; letterTone: string; title: string; domain: string; tags: string[]; style?: CSSProperties }) {
  return (
    <div style={style} className="lv-rise flex items-center gap-3 rounded-xl bg-white p-3 pr-4 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.55)]">
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg text-sm font-semibold ${letterTone}`}>{letter}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-[#0e1b33]">{title}</span>
        <span className="block truncate text-xs text-[#66758c]">{domain}</span>
      </span>
      <span className="hidden gap-1 xl:flex">
        {tags.map((t) => (
          <span key={t} className="rounded-[5px] bg-[#f2f5fa] px-1.5 py-px text-[11px] font-medium text-[#4b5a71]">
            {t}
          </span>
        ))}
      </span>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand panel */}
      <section
        aria-hidden
        className="relative hidden overflow-hidden bg-[#07336d] text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-14"
      >
        {/* Quiet structure: a faint dot grid, no gradients. */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />

        <div className="lv-rise relative flex items-center gap-2.5" style={rise(0)}>
          <LogoMark inverse className="size-8" />
          <span className="text-[17px] font-semibold tracking-[-0.015em]">LinkVault</span>
        </div>

        <div className="relative max-w-[520px]">
          <h2 className="lv-rise text-[44px] font-semibold leading-[1.08] tracking-[-0.035em] xl:text-[52px]" style={rise(1)}>
            Everything worth saving. One place.
          </h2>
          <p className="lv-rise mt-5 max-w-[420px] text-[16px] leading-7 text-white/70" style={rise(2)}>
            A private library of the tools, research and reading that shape the work. Organized, searchable and always a click away.
          </p>

          <div className="mt-12 flex flex-col gap-4">
            <div
              className="lv-rise inline-flex w-fit items-center gap-2.5 rounded-[20px] border border-white/10 bg-white/[0.06] p-2.5"
              style={rise(3)}
            >
              <DockTile tone="bg-white text-[#044fac]"><Sparkles /></DockTile>
              <DockTile tone="bg-[#0088f8] text-white"><Code /></DockTile>
              <DockTile tone="bg-[#89c7fe] text-[#07336d]"><Palette /></DockTile>
              <DockTile tone="bg-white text-[#0b6e6a]"><ChartLine /></DockTile>
              <DockTile tone="bg-[#d6e9ff] text-[#044fac]"><BookOpen /></DockTile>
              <DockTile tone="bg-white text-[#07336d]"><Rocket /></DockTile>
            </div>
            <div className="flex max-w-[440px] flex-col gap-2.5">
              <MiniCard
                style={rise(4)}
                letter="J"
                letterTone="bg-[#eaf3ff] text-[#044fac]"
                title="The Illustrated Transformer"
                domain="jalammar.github.io"
                tags={["AI", "Learning"]}
              />
              <MiniCard
                style={{ ...rise(5), marginLeft: 28 }}
                letter="Y"
                letterTone="bg-[#d6e9ff] text-[#07336d]"
                title="Y Combinator Startup Library"
                domain="ycombinator.com"
                tags={["Startups"]}
              />
            </div>
          </div>
        </div>

        <div className="lv-rise relative flex items-center gap-3" style={rise(6)}>
          <span className="grid size-10 place-items-center rounded-full bg-white text-sm font-semibold text-[#07336d]">
            {ownerInitials()}
          </span>
          <span className="text-sm font-medium">{OWNER.name}</span>
        </div>
      </section>

      {/* Sign-in */}
      <section className="flex flex-col px-5 py-10 sm:px-10">
        <div className="flex items-center gap-2.5 lg:hidden">
          <LogoMark />
          <span className="text-[15px] font-semibold tracking-[-0.015em] text-ink">LinkVault</span>
        </div>

        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-12">
          <h1 className="text-[30px] font-semibold leading-9 tracking-[-0.03em] text-ink">Welcome back</h1>
          <p className="mt-2 text-[15px] text-ink-2">Sign in to open {OWNER.name.split(" ")[0]}&rsquo;s library.</p>
          <div className="mt-9">
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>
        </div>

        <p className="text-center text-xs leading-5 text-ink-3 lg:text-left">
          Bookmarks are stored in this browser. Signing out doesn&rsquo;t delete them.
        </p>
      </section>
    </main>
  );
}
