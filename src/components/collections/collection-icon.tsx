import {
  BookOpen,
  Bookmark,
  Box,
  Brain,
  Briefcase,
  Building2,
  Camera,
  ChartLine,
  Code,
  Coffee,
  Compass,
  Cpu,
  Database,
  FileText,
  Film,
  FlaskConical,
  Folder,
  Globe,
  GraduationCap,
  Heart,
  Layers,
  Leaf,
  Lightbulb,
  Map as MapIcon,
  Megaphone,
  Music,
  Newspaper,
  Palette,
  PenTool,
  Puzzle,
  Rocket,
  ShoppingBag,
  Sparkles,
  Star,
  Target,
  Terminal,
  TrendingUp,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CollectionColor } from "@/lib/types";
import { cn } from "@/lib/utils";

export const COLLECTION_ICONS: Record<string, LucideIcon> = {
  folder: Folder,
  briefcase: Briefcase,
  sparkles: Sparkles,
  "trending-up": TrendingUp,
  box: Box,
  palette: Palette,
  code: Code,
  "chart-line": ChartLine,
  "graduation-cap": GraduationCap,
  rocket: Rocket,
  lightbulb: Lightbulb,
  "book-open": BookOpen,
  bookmark: Bookmark,
  globe: Globe,
  cpu: Cpu,
  brain: Brain,
  database: Database,
  terminal: Terminal,
  "pen-tool": PenTool,
  layers: Layers,
  megaphone: Megaphone,
  target: Target,
  users: Users,
  building: Building2,
  wallet: Wallet,
  "shopping-bag": ShoppingBag,
  newspaper: Newspaper,
  "file-text": FileText,
  flask: FlaskConical,
  compass: Compass,
  map: MapIcon,
  camera: Camera,
  film: Film,
  music: Music,
  coffee: Coffee,
  leaf: Leaf,
  heart: Heart,
  star: Star,
  zap: Zap,
  puzzle: Puzzle,
};

export const COLLECTION_COLORS: { value: CollectionColor; label: string; well: string; swatch: string }[] = [
  { value: "blue", label: "Blue", well: "bg-[#eaf3ff] text-[#044fac] dark:bg-[#0088f8]/15 dark:text-[#89c7fe]", swatch: "bg-[#044fac]" },
  { value: "sky", label: "Sky", well: "bg-[#e5f3ff] text-[#0072d1] dark:bg-[#38a9ff]/15 dark:text-[#8fd0ff]", swatch: "bg-[#0088f8]" },
  { value: "navy", label: "Navy", well: "bg-[#e6ebf4] text-[#07336d] dark:bg-[#5b7fb8]/20 dark:text-[#b4c8ea]", swatch: "bg-[#07336d]" },
  { value: "teal", label: "Teal", well: "bg-[#e2f3f2] text-[#0b6e6a] dark:bg-[#2bb3a9]/15 dark:text-[#7fd8d0]", swatch: "bg-[#0e8a84]" },
  { value: "green", label: "Green", well: "bg-[#e5f4ea] text-[#1b6e40] dark:bg-[#4cc38a]/15 dark:text-[#8fdcb2]", swatch: "bg-[#24935a]" },
  { value: "amber", label: "Amber", well: "bg-[#fbf0dc] text-[#8a5206] dark:bg-[#f0b45a]/15 dark:text-[#f3c98a]", swatch: "bg-[#c47d12]" },
  { value: "slate", label: "Slate", well: "bg-[#edf0f4] text-[#4b5a71] dark:bg-[#8193ab]/18 dark:text-[#c2cedd]", swatch: "bg-[#66758c]" },
];

const WELL = new Map(COLLECTION_COLORS.map((c) => [c.value, c.well]));
const SWATCH = new Map(COLLECTION_COLORS.map((c) => [c.value, c.swatch]));

/** Tinted background + text for an active row in this collection's color. */
export const collectionTint = (color: CollectionColor) => WELL.get(color) ?? WELL.get("blue")!;
export const collectionSwatch = (color: CollectionColor) => SWATCH.get(color) ?? SWATCH.get("blue")!;

export function CollectionGlyph({ icon, className }: { icon: string; className?: string }) {
  const Icon = COLLECTION_ICONS[icon] ?? Folder;
  return <Icon aria-hidden className={className} />;
}

export function CollectionIcon({
  icon,
  color,
  size = "md",
  className,
}: {
  icon: string;
  color: CollectionColor;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const s = {
    xs: "size-5 rounded-[5px] [&_svg]:size-3",
    sm: "size-6 rounded-md [&_svg]:size-3.5",
    md: "size-8 rounded-lg [&_svg]:size-4",
    lg: "size-10 rounded-[10px] [&_svg]:size-5",
  }[size];
  return (
    <span className={cn("grid shrink-0 place-items-center", s, WELL.get(color) ?? WELL.get("blue"), className)}>
      <CollectionGlyph icon={icon} />
    </span>
  );
}
